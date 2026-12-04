import os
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


async def is_user_dev(user_id: str) -> bool:
    user: User = _clerk_client().users.get(user_id=user_id)
    return (user.public_metadata or {}).get("auth") >= 3

async def is_user_admin(user_id: str) -> bool:
    user: User = _clerk_client().users.get(user_id=user_id)
    return (user.public_metadata or {}).get("auth") >= 2

async def is_user_mod(user_id: str) -> bool:
    user: User = _clerk_client().users.get(user_id=user_id)
    return (user.public_metadata or {}).get("auth") >= 1

async def user_auth_level(user_id: str) -> int:
    user: User = _clerk_client().users.get(user_id=user_id)
    return (user.public_metadata or {}).get("auth") or 0

async def change_user_auth_level(user_id: str, new_level: int) -> None:
    user: User = _clerk_client().users.get(user_id=user_id)
    public_metadata = user.public_metadata or {}
    public_metadata["auth"] = new_level
    _clerk_client().users.update(user_id=user_id, public_metadata=public_metadata)

async def get_user_bookmarks(user_id: str) -> list[str]:
    user: User = _clerk_client().users.get(user_id=user_id)
    return (user.public_metadata or {}).get("bookmarks") or []

async def add_user_bookmark(user_id: str, bookmark: str) -> None:
    user: User = _clerk_client().users.get(user_id=user_id)
    public_metadata = user.public_metadata or {}
    bookmarks = public_metadata.get("bookmarks") or []
    if bookmark not in bookmarks:
        bookmarks.append(bookmark)
    public_metadata["bookmarks"] = bookmarks
    _clerk_client().users.update(user_id=user_id, public_metadata=public_metadata)

async def remove_user_bookmark(user_id: str, bookmark: str) -> None:
    user: User = _clerk_client().users.get(user_id=user_id)
    public_metadata = user.public_metadata or {}
    bookmarks = public_metadata.get("bookmarks") or []
    if bookmark in bookmarks:
        bookmarks.remove(bookmark)
    public_metadata["bookmarks"] = bookmarks
    _clerk_client().users.update(user_id=user_id, public_metadata=public_metadata)