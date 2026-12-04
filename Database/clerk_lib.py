from collections.abc import Callable
import os
from typing import Any
import httpx
import fastapi
from clerk_backend_api import Clerk
from clerk_backend_api.models import User
from clerk_backend_api.security.types import (
    AuthenticateRequestOptions,
    RequestState,
    SessionAuthObjectV1,
    SessionAuthObjectV2,
)
from dotenv import load_dotenv
load_dotenv(".env")


def _clerk_client() -> Clerk:
    return Clerk(bearer_auth=os.getenv("CLERK_SECRET_KEY"))


async def FastAPIRequestToHttpx(request: fastapi.Request) -> httpx.Request:
    # Convert FastAPI request to httpx request
    headers = dict(request.headers)
    method = request.method
    url = str(request.url)
    content = await request.body()
    
    return httpx.Request(method=method, url=url, headers=headers, content=content)

def _authenticate_request(request: httpx.Request) -> RequestState:
    return _clerk_client().authenticate_request(
        request,
        AuthenticateRequestOptions()
    )


async def is_signed_in(request: httpx.Request) -> bool:
    return _authenticate_request(request).is_signed_in


async def get_user_session(
    request: httpx.Request,
) -> SessionAuthObjectV1 | SessionAuthObjectV2 | None:
    request_state = _authenticate_request(request)
    if not request_state.is_signed_in:
        return None

    session = request_state.to_auth()
    if isinstance(session, (SessionAuthObjectV1, SessionAuthObjectV2)):
        return session
    return None


def _sync_user_auth_level(
    clerk: Clerk,
    user_id: str,
    user: User,
    new_level: int | None = None,
) -> int:
    """Read or update a user's auth level, initializing missing metadata to 0."""
    public_metadata = dict(user.public_metadata or {})
    raw_auth = public_metadata.get("auth")
    has_auth = (
        "auth" in public_metadata
        and isinstance(raw_auth, int)
        and not isinstance(raw_auth, bool)
    )
    auth_level = raw_auth if has_auth else 0
    target_level = auth_level if new_level is None else new_level
    if not has_auth or target_level != auth_level:
        public_metadata["auth"] = target_level
        # Clerk SDK v7+ only accepts metadata fields on users.update_metadata, not users.update.
        clerk.users.update_metadata(user_id=user_id, public_metadata=public_metadata)
        user.public_metadata = public_metadata
    return target_level


def _load_and_sync_user_auth_level(
    user_id: str,
    new_level: int | None = None,
) -> int:
    clerk = _clerk_client()
    user: User = clerk.users.get(user_id=user_id)
    return _sync_user_auth_level(clerk, user_id, user, new_level=new_level)


async def is_user_dev(user_id: str) -> bool:
    """Return True if the user's auth level is at least 3, initializing missing auth to 0."""
    return _load_and_sync_user_auth_level(user_id) >= 3


async def is_user_admin(user_id: str) -> bool:
    """Return True if the user's auth level is at least 2, initializing missing auth to 0."""
    return _load_and_sync_user_auth_level(user_id) >= 2


async def is_user_mod(user_id: str) -> bool:
    """Return True if the user's auth level is at least 1, initializing missing auth to 0."""
    return _load_and_sync_user_auth_level(user_id) >= 1


async def user_auth_level(user_id: str) -> int:
    """Return the user's auth level, initializing missing auth metadata to 0."""
    return _load_and_sync_user_auth_level(user_id)


async def change_user_auth_level(user_id: str, new_level: int) -> None:
    """Set the user's auth level in Clerk public_metadata."""
    _load_and_sync_user_auth_level(user_id, new_level=new_level)


async def list_users() -> list[User]:
    """Return all Clerk users, ensuring missing auth metadata defaults to 0."""
    clerk = _clerk_client()
    users: list[User] = []
    offset = 0
    limit = 100
    while True:
        page = clerk.users.list(request={"limit": limit, "offset": offset})
        batch = list(page.data) if hasattr(page, "data") else list(page or [])
        users.extend(batch)
        if len(batch) < limit:
            break
        offset += limit

    for user in users:
        _sync_user_auth_level(clerk, user.id, user)
    return users

def _load_and_sync_user_bookmarks(
    user_id: str,
    transform: Callable[[list[str]], bool] | None = None,
) -> list[str]:
    """Load a user's bookmarks, initializing public_metadata['bookmarks'] if absent."""
    clerk = _clerk_client()
    user: User = clerk.users.get(user_id=user_id)
    public_metadata = dict(user.public_metadata or {})
    raw_bookmarks = public_metadata.get("bookmarks")
    has_bookmarks = "bookmarks" in public_metadata and isinstance(raw_bookmarks, list)
    bookmarks = list(raw_bookmarks) if has_bookmarks else []
    changed = transform(bookmarks) if transform is not None else False
    if not has_bookmarks or changed:
        public_metadata["bookmarks"] = bookmarks
        # Clerk SDK v7+ only accepts metadata fields on users.update_metadata, not users.update.
        clerk.users.update_metadata(user_id=user_id, public_metadata=public_metadata)
    return bookmarks


async def get_user_bookmarks(user_id: str) -> list[str]:
    """Return the user's bookmarks, creating an empty list property if missing."""
    return _load_and_sync_user_bookmarks(user_id)


async def add_user_bookmark(user_id: str, bookmark: str) -> None:
    """Add a policy bookmark for the user, creating bookmarks metadata if missing."""
    def _add(bookmarks: list[str]) -> bool:
        if bookmark in bookmarks:
            return False
        bookmarks.append(bookmark)
        return True

    _load_and_sync_user_bookmarks(user_id, _add)


async def remove_user_bookmark(user_id: str, bookmark: str) -> None:
    """Remove a policy bookmark for the user, creating bookmarks metadata if missing."""
    def _remove(bookmarks: list[str]) -> bool:
        if bookmark not in bookmarks:
            return False
        bookmarks.remove(bookmark)
        return True

    _load_and_sync_user_bookmarks(user_id, _remove)