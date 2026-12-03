import asyncio
from types import SimpleNamespace

from clerk_backend_api.security.types import SessionAuthObjectV1
import httpx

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
