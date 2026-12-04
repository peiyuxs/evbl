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


def _make_fake_clerk(initial_metadata):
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
    return fake_clerk, state, update_calls


@pytest.mark.parametrize(
    ("initial_metadata", "expected_metadata"),
    [
        (None, {"bookmarks": []}),
        ({}, {"bookmarks": []}),
        ({"auth": 1}, {"auth": 1, "bookmarks": []}),
        ({"bookmarks": None}, {"bookmarks": []}),
        ({"bookmarks": "invalid"}, {"bookmarks": []}),
    ],
)
def test_get_user_bookmarks_initializes_missing_property(
    monkeypatch, initial_metadata, expected_metadata
):
    fake_clerk, state, update_calls = _make_fake_clerk(initial_metadata)
    monkeypatch.setattr(clerk_lib, "_clerk_client", lambda: fake_clerk)

    result = asyncio.run(clerk_lib.get_user_bookmarks("user_123"))

    assert result == []
    assert state["public_metadata"] == expected_metadata
    assert update_calls == [("user_123", expected_metadata)]


@pytest.mark.parametrize("existing_bookmarks", [[], ["policy_1", "policy_2"]])
def test_get_user_bookmarks_preserves_existing_property_without_update(
    monkeypatch, existing_bookmarks
):
    fake_clerk, state, update_calls = _make_fake_clerk(
        {"auth": 2, "bookmarks": existing_bookmarks}
    )
    monkeypatch.setattr(clerk_lib, "_clerk_client", lambda: fake_clerk)

    result = asyncio.run(clerk_lib.get_user_bookmarks("user_123"))

    assert result == existing_bookmarks
    assert update_calls == []
    assert state["public_metadata"] == {"auth": 2, "bookmarks": existing_bookmarks}


def test_add_user_bookmark_initializes_and_deduplicates(monkeypatch):
    fake_clerk, state, update_calls = _make_fake_clerk({"auth": 1})
    monkeypatch.setattr(clerk_lib, "_clerk_client", lambda: fake_clerk)

    asyncio.run(clerk_lib.add_user_bookmark("user_123", "policy_1"))
    asyncio.run(clerk_lib.add_user_bookmark("user_123", "policy_1"))
    asyncio.run(clerk_lib.add_user_bookmark("user_123", "policy_2"))

    assert state["public_metadata"] == {
        "auth": 1,
        "bookmarks": ["policy_1", "policy_2"],
    }
    assert update_calls == [
        ("user_123", {"auth": 1, "bookmarks": ["policy_1"]}),
        ("user_123", {"auth": 1, "bookmarks": ["policy_1", "policy_2"]}),
    ]


def test_remove_user_bookmark_initializes_missing_property(monkeypatch):
    fake_clerk, state, update_calls = _make_fake_clerk({"auth": 1})
    monkeypatch.setattr(clerk_lib, "_clerk_client", lambda: fake_clerk)

    asyncio.run(clerk_lib.remove_user_bookmark("user_123", "policy_1"))

    assert state["public_metadata"] == {"auth": 1, "bookmarks": []}
    assert update_calls == [("user_123", {"auth": 1, "bookmarks": []})]


def test_remove_user_bookmark_updates_only_when_present(monkeypatch):
    fake_clerk, state, update_calls = _make_fake_clerk(
        {"bookmarks": ["policy_1", "policy_2"]}
    )
    monkeypatch.setattr(clerk_lib, "_clerk_client", lambda: fake_clerk)

    asyncio.run(clerk_lib.remove_user_bookmark("user_123", "missing_policy"))
    asyncio.run(clerk_lib.remove_user_bookmark("user_123", "policy_1"))

    assert state["public_metadata"] == {"bookmarks": ["policy_2"]}
    assert update_calls == [("user_123", {"bookmarks": ["policy_2"]})]


@pytest.mark.parametrize(
    ("initial_metadata", "expected_metadata"),
    [
        (None, {"auth": 0}),
        ({}, {"auth": 0}),
        ({"bookmarks": ["p1"]}, {"bookmarks": ["p1"], "auth": 0}),
        ({"auth": None}, {"auth": 0}),
        ({"auth": True}, {"auth": 0}),
        ({"auth": "2"}, {"auth": 0}),
    ],
)
@pytest.mark.parametrize(
    ("fn", "expected_return"),
    [
        (clerk_lib.user_auth_level, 0),
        (clerk_lib.is_user_mod, False),
        (clerk_lib.is_user_admin, False),
        (clerk_lib.is_user_dev, False),
    ],
)
def test_auth_checks_initialize_missing_auth_to_zero(
    monkeypatch, initial_metadata, expected_metadata, fn, expected_return
):
    fake_clerk, state, update_calls = _make_fake_clerk(initial_metadata)
    monkeypatch.setattr(clerk_lib, "_clerk_client", lambda: fake_clerk)

    result = asyncio.run(fn("user_123"))

    assert result is expected_return
    assert state["public_metadata"] == expected_metadata
    assert update_calls == [("user_123", expected_metadata)]


def test_user_auth_level_preserves_zero_without_update(monkeypatch):
    fake_clerk, state, update_calls = _make_fake_clerk({"auth": 0, "bookmarks": []})
    monkeypatch.setattr(clerk_lib, "_clerk_client", lambda: fake_clerk)

    assert asyncio.run(clerk_lib.user_auth_level("user_123")) == 0
    assert asyncio.run(clerk_lib.is_user_mod("user_123")) is False
    assert asyncio.run(clerk_lib.is_user_admin("user_123")) is False
    assert asyncio.run(clerk_lib.is_user_dev("user_123")) is False
    assert update_calls == []
    assert state["public_metadata"] == {"auth": 0, "bookmarks": []}


def test_change_user_auth_level_initializes_and_updates_metadata(monkeypatch):
    fake_clerk, state, update_calls = _make_fake_clerk({"bookmarks": ["p1"]})
    monkeypatch.setattr(clerk_lib, "_clerk_client", lambda: fake_clerk)

    asyncio.run(clerk_lib.change_user_auth_level("user_123", 0))
    asyncio.run(clerk_lib.change_user_auth_level("user_123", 0))
    asyncio.run(clerk_lib.change_user_auth_level("user_123", 2))

    assert state["public_metadata"] == {"bookmarks": ["p1"], "auth": 2}
    assert update_calls == [
        ("user_123", {"bookmarks": ["p1"], "auth": 0}),
        ("user_123", {"bookmarks": ["p1"], "auth": 2}),
    ]


def test_list_users_initializes_missing_auth_for_returned_users(monkeypatch):
    users_by_id = {
        "user_1": SimpleNamespace(
            id="user_1",
            email_addresses=[SimpleNamespace(email_address="one@example.com")],
            public_metadata={"bookmarks": []},
        ),
        "user_2": SimpleNamespace(
            id="user_2",
            email_addresses=[],
            public_metadata={"auth": 2},
        ),
    }
    update_calls = []

    def list_users(*, request):
        assert request == {"limit": 100, "offset": 0}
        return list(users_by_id.values())

    def update_metadata(*, user_id, public_metadata):
        update_calls.append((user_id, dict(public_metadata)))
        users_by_id[user_id].public_metadata = dict(public_metadata)
        return users_by_id[user_id]

    fake_clerk = SimpleNamespace(
        users=SimpleNamespace(list=list_users, update_metadata=update_metadata)
    )
    monkeypatch.setattr(clerk_lib, "_clerk_client", lambda: fake_clerk)

    result = asyncio.run(clerk_lib.list_users())

    assert [user.id for user in result] == ["user_1", "user_2"]
    assert result[0].public_metadata == {"bookmarks": [], "auth": 0}
    assert result[1].public_metadata == {"auth": 2}
    assert update_calls == [("user_1", {"bookmarks": [], "auth": 0})]
