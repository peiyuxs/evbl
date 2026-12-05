from types import SimpleNamespace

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


def test_add_update_forwards_payload(client, monkeypatch):
    calls = []
    monkeypatch.setattr(
        admin_routes.requests,
        "post",
        lambda url, json: calls.append((url, json)) or _response(),
    )

    payload = {
        "user_id": "user_123",
        "update_title": "Title",
        "update_text": "Text",
    }
    response = client.post("/admin/add_update", json=payload)

    assert response.status_code == 200
    assert response.json() == {"message": "Update added by user user_123"}
    assert calls == [("https://api.example.com/updates", payload)]


def test_update_update_forwards_id_and_payload(client, monkeypatch):
    calls = []
    monkeypatch.setattr(
        admin_routes.requests,
        "put",
        lambda url, json: calls.append((url, json)) or _response(),
    )

    response = client.put(
        "/admin/update_update/update_123",
        json={"update_title": "Updated"},
    )

    assert response.status_code == 200
    assert response.json() == {"message": "Update update_123 updated by user user_123"}
    assert calls == [
        ("https://api.example.com/updates/update_123", {"update_title": "Updated"})
    ]


def test_delete_update_forwards_id(client, monkeypatch):
    calls = []
    monkeypatch.setattr(
        admin_routes.requests,
        "delete",
        lambda url: calls.append(url) or _response(),
    )

    response = client.delete("/admin/delete_update/update_123")

    assert response.status_code == 200
    assert response.json() == {"message": "Update update_123 deleted by user user_123"}
    assert calls == ["https://api.example.com/updates/update_123"]


@pytest.mark.parametrize(
    ("method", "path", "request_method"),
    [
        ("post", "/admin/add_update", "post"),
        ("put", "/admin/update_update/update_123", "put"),
        ("delete", "/admin/delete_update/update_123", "delete"),
    ],
)
def test_update_admin_routes_require_admin(
    client, monkeypatch, method, path, request_method
):
    async def reject_admin(request):
        raise admin_routes.HTTPException(status_code=401, detail="Unauthorized")

    monkeypatch.setattr(admin_routes, "VerifyAdmin", reject_admin)
    monkeypatch.setattr(
        admin_routes.requests,
        request_method,
        lambda *args, **kwargs: pytest.fail("upstream must not be called"),
    )

    if method == "delete":
        response = client.delete(path)
    else:
        response = getattr(client, method)(path, json={"update_title": "Updated"})

    assert response.status_code == 401


def test_add_summary_reports_upstream_error(client, monkeypatch):
    monkeypatch.setattr(
        admin_routes.requests,
        "post",
        lambda url, json: _response(422, "Invalid summary"),
    )

    response = client.post("/admin/add_summary", json={"summary": "Invalid"})

    assert response.status_code == 422
    assert response.json() == {"detail": "Invalid summary"}
