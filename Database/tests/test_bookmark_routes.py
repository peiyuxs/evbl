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
