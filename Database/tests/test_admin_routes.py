from types import SimpleNamespace

from clerk_backend_api.security.types import SessionAuthObjectV1, SessionAuthObjectV2
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from api import admin_routes


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("EVBL_URL", "https://api.example.com")

    async def verify_admin(request):
        return SimpleNamespace(user_id="user_123")

    monkeypatch.setattr(admin_routes, "VerifyAdmin", verify_admin)
    app = FastAPI()
    app.include_router(admin_routes.admin_router)
    return TestClient(app)


def _response(status_code=200, text=""):
    response = admin_routes.requests.Response()
    response.status_code = status_code
    response._content = text.encode()
    return response


def test_add_summary_forwards_payload(client, monkeypatch):
    calls = []
    monkeypatch.setattr(
        admin_routes.requests,
        "post",
        lambda url, json: calls.append((url, json)) or _response(),
    )

    response = client.post(
        "/admin/add_summary",
        json={"policy_id": "policy_123", "usecase": "recycling", "summary": "Details"},
    )

    assert response.status_code == 200
    assert response.json() == {"message": "Summary added by user user_123"}
    assert calls == [
        (
            "https://api.example.com/summaries",
            {"policy_id": "policy_123", "usecase": "recycling", "summary": "Details"},
        )
    ]


def test_update_summary_forwards_id_and_payload(client, monkeypatch):
    calls = []
    monkeypatch.setattr(
        admin_routes.requests,
        "put",
        lambda url, json: calls.append((url, json)) or _response(),
    )

    response = client.post(
        "/admin/update_summary/summary_123",
        json={"summary": "Updated"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "message": "Summary summary_123 updated by user user_123"
    }
    assert calls == [
        ("https://api.example.com/summaries/summary_123", {"summary": "Updated"})
    ]


def test_delete_summary_forwards_id(client, monkeypatch):
    calls = []
    monkeypatch.setattr(
        admin_routes.requests,
        "delete",
        lambda url: calls.append(url) or _response(),
    )

    response = client.delete("/admin/delete_summary/summary_123")

    assert response.status_code == 200
    assert response.json() == {
        "message": "Summary summary_123 deleted by user user_123"
    }
    assert calls == ["https://api.example.com/summaries/summary_123"]


def test_add_summary_reports_upstream_error(client, monkeypatch):
    monkeypatch.setattr(
        admin_routes.requests,
        "post",
        lambda url, json: _response(422, "Invalid summary"),
    )

    response = client.post("/admin/add_summary", json={"summary": "Invalid"})

    assert response.status_code == 422
    assert response.json() == {"detail": "Invalid summary"}


def _auth_test_client(monkeypatch, users_store, session=None):
    update_calls = []

    async def request_to_httpx(request):
        return request

    async def get_user_session(_):
        return (
            session
            if session is not None
            else SessionAuthObjectV1(session_id="sess_123", user_id="user_123")
        )

    def get_user(*, user_id):
        return users_store[user_id]

    def list_users(*, request):
        return list(users_store.values())

    def update_metadata(*, user_id, public_metadata):
        update_calls.append((user_id, dict(public_metadata)))
        users_store[user_id].public_metadata = dict(public_metadata)
        return users_store[user_id]

    fake_clerk = SimpleNamespace(
        users=SimpleNamespace(
            get=get_user, list=list_users, update_metadata=update_metadata
        )
    )
    monkeypatch.setattr(
        admin_routes.clerk_lib, "FastAPIRequestToHttpx", request_to_httpx
    )
    monkeypatch.setattr(admin_routes.clerk_lib, "get_user_session", get_user_session)
    monkeypatch.setattr(admin_routes.clerk_lib, "_clerk_client", lambda: fake_clerk)

    app = FastAPI()
    app.include_router(admin_routes.admin_router)
    return TestClient(app), update_calls


def test_admin_route_initializes_missing_auth_to_zero_and_forbids(monkeypatch):
    users_store = {
        "user_123": SimpleNamespace(id="user_123", public_metadata={"bookmarks": []})
    }
    test_client, update_calls = _auth_test_client(monkeypatch, users_store)

    response = test_client.get("/admin")

    assert response.status_code == 403
    assert users_store["user_123"].public_metadata == {"bookmarks": [], "auth": 0}
    assert update_calls == [("user_123", {"bookmarks": [], "auth": 0})]


def test_admin_route_allows_v2_admin_without_updating_existing_auth(monkeypatch):
    users_store = {"user_v2": SimpleNamespace(id="user_v2", public_metadata={"auth": 2})}
    test_client, update_calls = _auth_test_client(
        monkeypatch, users_store, session=SessionAuthObjectV2(sub="user_v2")
    )

    response = test_client.get("/admin")

    assert response.status_code == 200
    assert response.json() == {"message": "Welcome to the admin panel, user_v2!"}
    assert update_calls == []


def test_change_permissions_initializes_missing_caller_auth_and_forbids(
    monkeypatch,
):
    users_store = {
        "user_123": SimpleNamespace(id="user_123", public_metadata=None),
        "target_1": SimpleNamespace(id="target_1", public_metadata={}),
    }
    test_client, update_calls = _auth_test_client(monkeypatch, users_store)

    response = test_client.get("/admin/change_permissions/target_1/2")

    assert response.status_code == 403
    assert users_store["user_123"].public_metadata == {"auth": 0}
    assert users_store["target_1"].public_metadata == {}
    assert update_calls == [("user_123", {"auth": 0})]


@pytest.mark.parametrize("target_level", [0, 1, 2])
def test_change_permissions_allows_admin_up_to_own_level(monkeypatch, target_level):
    users_store = {
        "user_123": SimpleNamespace(id="user_123", public_metadata={"auth": 2}),
        "target_1": SimpleNamespace(id="target_1", public_metadata={"bookmarks": []}),
    }
    test_client, update_calls = _auth_test_client(monkeypatch, users_store)

    response = test_client.get(f"/admin/change_permissions/target_1/{target_level}")

    assert response.status_code == 200
    assert response.json() == {
        "message": f"Permissions for user target_1 changed to level {target_level} by admin user_123"
    }
    assert users_store["target_1"].public_metadata == {
        "bookmarks": [],
        "auth": target_level,
    }
    assert update_calls == [("target_1", {"bookmarks": [], "auth": target_level})]


def test_change_permissions_rejects_level_higher_than_caller(monkeypatch):
    users_store = {
        "user_123": SimpleNamespace(id="user_123", public_metadata={"auth": 2}),
        "target_1": SimpleNamespace(id="target_1", public_metadata={"auth": 1}),
    }
    test_client, update_calls = _auth_test_client(monkeypatch, users_store)

    response = test_client.get("/admin/change_permissions/target_1/3")

    assert response.status_code == 403
    assert (
        response.json()["detail"]
        == "Cannot change permissions to a level higher than your own"
    )
    assert users_store["target_1"].public_metadata == {"auth": 1}
    assert update_calls == []


def test_get_users_initializes_missing_auth_for_returned_users(monkeypatch):
    users_store = {
        "user_123": SimpleNamespace(
            id="user_123",
            email_addresses=[SimpleNamespace(email_address="admin@example.com")],
            public_metadata={"auth": 2},
        ),
        "user_new": SimpleNamespace(
            id="user_new",
            email_addresses=[SimpleNamespace(email_address="new@example.com")],
            public_metadata={"bookmarks": ["p1"]},
        ),
    }
    test_client, update_calls = _auth_test_client(monkeypatch, users_store)

    response = test_client.get("/admin/get_users")

    assert response.status_code == 200
    assert response.json() == {
        "users": [
            {"user_id": "user_123", "email": "admin@example.com", "auth_level": 2},
            {"user_id": "user_new", "email": "new@example.com", "auth_level": 0},
        ]
    }
    assert users_store["user_new"].public_metadata == {"bookmarks": ["p1"], "auth": 0}
    assert update_calls == [("user_new", {"bookmarks": ["p1"], "auth": 0})]
