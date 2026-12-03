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


def test_is_user_admin_returns_true_for_user_with_admin_metadata(monkeypatch):
    session = SessionAuthObjectV1(session_id="sess_123", user_id="user_123")
    monkeypatch.setattr(clerk_lib, "get_user_session", lambda _: _async_value(session))
    user_ids = []

    class FakeClerk:
        class users:
            @staticmethod
            def get(*, user_id):
                user_ids.append(user_id)
                return SimpleNamespace(public_metadata={"admin": True})

    monkeypatch.setattr(clerk_lib, "_clerk_client", FakeClerk)

    result = asyncio.run(
        clerk_lib.is_user_admin(httpx.Request("GET", "https://example.com"))
    )

    assert result is True
    assert user_ids == ["user_123"]


def test_is_user_admin_requires_admin_metadata_to_be_true(monkeypatch):
    session = SessionAuthObjectV1(session_id="sess_123", user_id="user_123")
    monkeypatch.setattr(clerk_lib, "get_user_session", lambda _: _async_value(session))

    class FakeClerk:
        class users:
            @staticmethod
            def get(*, user_id):
                return SimpleNamespace(public_metadata={"admin": "true"})

    monkeypatch.setattr(clerk_lib, "_clerk_client", FakeClerk)

    result = asyncio.run(
        clerk_lib.is_user_admin(httpx.Request("GET", "https://example.com"))
    )

    assert result is False


def test_is_user_admin_returns_false_without_a_user_session(monkeypatch):
    monkeypatch.setattr(clerk_lib, "get_user_session", lambda _: _async_value(None))

    class UnexpectedClerk:
        def __init__(self):
            raise AssertionError("Clerk should not be called without a session")

    monkeypatch.setattr(clerk_lib, "_clerk_client", UnexpectedClerk)

    result = asyncio.run(
        clerk_lib.is_user_admin(httpx.Request("GET", "https://example.com"))
    )

    assert result is False


async def _async_value(value):
    return value
