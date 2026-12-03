import asyncio
from types import SimpleNamespace

from clerk_backend_api.security.types import SessionAuthObjectV1
import httpx
import pytest

import clerk_lib


def test_get_user_session_returns_session_for_signed_in_user(monkeypatch):
    session = SessionAuthObjectV1(session_id="sess_123", user_id="user_123")
    request_state = SimpleNamespace(is_signed_in=True, to_auth=lambda: session)
    monkeypatch.setattr(
        clerk_lib, "_authenticate_request", lambda _: request_state
    )

    request = httpx.Request("GET", "https://example.com")
    result = asyncio.run(clerk_lib.get_user_session(request))

    assert result is session


def test_get_user_session_returns_none_when_signed_out(monkeypatch):
    def unexpected_to_auth():
        raise AssertionError("to_auth should not be called for signed-out requests")

    request_state = SimpleNamespace(
        is_signed_in=False,
        to_auth=unexpected_to_auth,
    )
    monkeypatch.setattr(
        clerk_lib, "_authenticate_request", lambda _: request_state
    )

    request = httpx.Request("GET", "https://example.com")
    result = asyncio.run(clerk_lib.get_user_session(request))

    assert result is None


@pytest.mark.parametrize(
    ("auth_level", "expected"),
    [(0, False), (1, False), (2, True), (3, True)],
)
def test_is_user_admin_checks_auth_level(monkeypatch, auth_level, expected):
    user_ids = []

    def get_user(*, user_id):
        user_ids.append(user_id)
        return SimpleNamespace(public_metadata={"auth": auth_level})

    fake_clerk = SimpleNamespace(users=SimpleNamespace(get=get_user))
    monkeypatch.setattr(clerk_lib, "_clerk_client", lambda: fake_clerk)

    result = asyncio.run(clerk_lib.is_user_admin("user_123"))

    assert result is expected
    assert user_ids == ["user_123"]
