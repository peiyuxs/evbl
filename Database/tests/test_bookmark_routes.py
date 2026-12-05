from types import SimpleNamespace

import pytest
from bson import ObjectId
from clerk_backend_api.security.types import SessionAuthObjectV1, SessionAuthObjectV2
from fastapi import FastAPI
from fastapi.testclient import TestClient

from api import bookmark_routes


@pytest.fixture
def client(monkeypatch):
    async def request_to_httpx(request):
        return request

    async def get_user_session(_):
        return SessionAuthObjectV1(session_id="sess_123", user_id="user_123")

    monkeypatch.setattr(
        bookmark_routes.clerk_lib,
        "FastAPIRequestToHttpx",
        request_to_httpx,
    )
    monkeypatch.setattr(
        bookmark_routes.clerk_lib,
        "get_user_session",
        get_user_session,
    )

    app = FastAPI()
    app.include_router(bookmark_routes.bookmark_router)
    return TestClient(app)


def test_list_user_bookmarks_uses_authenticated_user(client, monkeypatch):
    calls = []

    async def get_user_bookmarks(user_id):
        calls.append(user_id)
        return ["policy_1", "policy_2"]

    monkeypatch.setattr(
        bookmark_routes.clerk_lib,
        "get_user_bookmarks",
        get_user_bookmarks,
    )

    response = client.get("/bookmarks?user_id=attacker")

    assert response.status_code == 200
    assert response.json() == ["policy_1", "policy_2"]
    assert calls == ["user_123"]


def test_list_user_bookmark_policies_awaits_policy_lookup(client, monkeypatch):
    policy_id = str(ObjectId())

    async def get_user_bookmarks(user_id):
        assert user_id == "user_123"
        return [policy_id]

    async def get_policy(requested_policy_id):
        return {
            "_id": requested_policy_id,
            "policy_id": requested_policy_id,
            "doc_type": "Bill",
            "title": "Saved policy",
            "description": "",
            "status": "",
            "last_action_date": "",
            "effective_date": "",
            "enacted_date": "",
            "jurisdiction": {
                "level": "",
                "state": "",
                "county": "",
                "municipality": "",
            },
            "identifiers": {
                "official_num": "",
                "bill_num": "",
                "regulation_num": "",
            },
            "source": {
                "source_name": "",
                "source_type": "",
                "source_url": "",
            },
        }

    monkeypatch.setattr(
        bookmark_routes.clerk_lib,
        "get_user_bookmarks",
        get_user_bookmarks,
    )
    monkeypatch.setattr(bookmark_routes, "get_policy", get_policy)

    response = client.get("/bookmarks/policies")

    assert response.status_code == 200
    assert response.json()[0]["_id"] == policy_id
    assert response.json()[0]["policy_id"] == policy_id
    assert response.json()[0]["title"] == "Saved policy"


def test_list_user_bookmarks_rejects_unauthenticated_request(client, monkeypatch):
    async def get_user_session(_):
        return None

    monkeypatch.setattr(
        bookmark_routes.clerk_lib,
        "get_user_session",
        get_user_session,
    )

    response = client.get("/bookmarks")

    assert response.status_code == 401


def test_add_bookmark_stores_policy_id_for_authenticated_user(client, monkeypatch):
    policy_id = ObjectId()
    calls = []

    async def add_user_bookmark(user_id, bookmark):
        calls.append((user_id, bookmark))

    monkeypatch.setattr(
        bookmark_routes.clerk_lib,
        "add_user_bookmark",
        add_user_bookmark,
    )

    response = client.post("/bookmarks", json={"policy_id": str(policy_id)})

    assert response.status_code == 200
    assert response.json() == {"policy_id": str(policy_id)}
    assert calls == [("user_123", str(policy_id))]


def test_add_bookmark_rejects_invalid_policy_id(client):
    response = client.post("/bookmarks", json={"policy_id": "not-an-object-id"})

    assert response.status_code == 422


def test_add_bookmark_rejects_client_supplied_user_id(client):
    response = client.post(
        "/bookmarks",
        json={"policy_id": str(ObjectId()), "user_id": "another_user"},
    )

    assert response.status_code == 422


def test_remove_bookmark_removes_policy_for_authenticated_user(client, monkeypatch):
    policy_id = ObjectId()
    calls = []

    async def remove_user_bookmark(user_id, bookmark):
        calls.append((user_id, bookmark))

    monkeypatch.setattr(
        bookmark_routes.clerk_lib,
        "remove_user_bookmark",
        remove_user_bookmark,
    )

    response = client.delete(f"/bookmarks/{policy_id}")

    assert response.status_code == 204
    assert response.content == b""
    assert calls == [("user_123", str(policy_id))]


def test_remove_bookmark_rejects_invalid_policy_id(client):
    response = client.delete("/bookmarks/not-an-object-id")

    assert response.status_code == 400


def test_bookmarks_support_v2_session_subject(client, monkeypatch):
    async def get_user_session(_):
        return SessionAuthObjectV2(sub="user_v2")

    calls = []

    async def get_user_bookmarks(user_id):
        calls.append(user_id)
        return []

    monkeypatch.setattr(
        bookmark_routes.clerk_lib,
        "get_user_session",
        get_user_session,
    )
    monkeypatch.setattr(
        bookmark_routes.clerk_lib,
        "get_user_bookmarks",
        get_user_bookmarks,
    )

    response = client.get("/bookmarks")

    assert response.status_code == 200
    assert response.json() == []
    assert calls == ["user_v2"]


def test_bookmark_openapi_schema_is_available(client):
    response = client.get("/openapi.json")

    assert response.status_code == 200
    bookmark_schema = response.json()["components"]["schemas"]["UserBookmarkRequest"]
    assert bookmark_schema["properties"]["policy_id"]["type"] == "string"


def _patch_fake_clerk(monkeypatch, initial_metadata):
    state = {"public_metadata": initial_metadata}
    update_calls = []

    def get_user(*, user_id):
        return SimpleNamespace(id=user_id, public_metadata=state["public_metadata"])

    def update_metadata(*, user_id, public_metadata):
        update_calls.append((user_id, dict(public_metadata)))
        state["public_metadata"] = dict(public_metadata)
        return SimpleNamespace(id=user_id, public_metadata=state["public_metadata"])

    fake_clerk = SimpleNamespace(
        users=SimpleNamespace(get=get_user, update_metadata=update_metadata)
    )
    monkeypatch.setattr(bookmark_routes.clerk_lib, "_clerk_client", lambda: fake_clerk)
    return state, update_calls


def test_list_bookmarks_route_creates_missing_bookmarks_property(client, monkeypatch):
    state, update_calls = _patch_fake_clerk(monkeypatch, {"auth": 1})

    first_response = client.get("/bookmarks")
    second_response = client.get("/bookmarks")

    assert first_response.status_code == 200
    assert first_response.json() == []
    assert second_response.status_code == 200
    assert second_response.json() == []
    assert state["public_metadata"] == {"auth": 1, "bookmarks": []}
    assert update_calls == [("user_123", {"auth": 1, "bookmarks": []})]


def test_add_bookmark_route_creates_missing_bookmarks_property(client, monkeypatch):
    policy_id = ObjectId()
    state, update_calls = _patch_fake_clerk(monkeypatch, None)

    response = client.post("/bookmarks", json={"policy_id": str(policy_id)})

    assert response.status_code == 200
    assert response.json() == {"policy_id": str(policy_id)}
    assert state["public_metadata"] == {"bookmarks": [str(policy_id)]}
    assert update_calls == [("user_123", {"bookmarks": [str(policy_id)]})]


def test_remove_bookmark_route_creates_missing_bookmarks_property(client, monkeypatch):
    policy_id = ObjectId()
    state, update_calls = _patch_fake_clerk(monkeypatch, {"auth": 1})

    response = client.delete(f"/bookmarks/{policy_id}")

    assert response.status_code == 204
    assert state["public_metadata"] == {"auth": 1, "bookmarks": []}
    assert update_calls == [("user_123", {"auth": 1, "bookmarks": []})]


@pytest.mark.parametrize(
    ("path", "json_body"),
    [
        ("/bookmarks/policies", None),
        ("/bookmarks/summaries", None),
        ("/bookmarks/policies/search", {}),
        ("/bookmarks/summaries/search", {}),
    ],
)
def test_bookmark_collection_routes_create_missing_bookmarks_property(
    client, monkeypatch, path, json_body
):
    state, update_calls = _patch_fake_clerk(monkeypatch, {"auth": 1})

    if json_body is None:
        response = client.get(path)
    else:
        response = client.request("GET", path, json=json_body)

    assert response.status_code == 200
    assert response.json() == []
    assert state["public_metadata"] == {"auth": 1, "bookmarks": []}
    assert update_calls == [("user_123", {"auth": 1, "bookmarks": []})]
