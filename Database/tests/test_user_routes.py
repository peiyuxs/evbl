import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient


@pytest.fixture
def user_route_client(monkeypatch):
    monkeypatch.setenv("CLERK_ENDPOINT", "https://example.clerk.accounts.dev")

    from api import user_routes

    app = FastAPI()
    app.include_router(user_routes.user_router)
    return TestClient(app), user_routes


@pytest.mark.parametrize("is_signed_in", [True, False])
def test_auth_route_reports_clerk_auth_result(
    user_route_client, monkeypatch, is_signed_in
):
    client, user_routes = user_route_client
    received_authorization_headers = []

    async def fake_is_signed_in(request):
        received_authorization_headers.append(request.headers.get("authorization"))
        return is_signed_in

    monkeypatch.setattr(user_routes.clerk_lib, "is_signed_in", fake_is_signed_in)

    response = client.get("/users/auth", headers={"Authorization": "Bearer test-token"})

    assert response.status_code == 200
    assert response.json() == {"is_signed_in": is_signed_in}
    assert received_authorization_headers == ["Bearer test-token"]
