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


async def is_user_admin(request: httpx.Request) -> bool:
    session = await get_user_session(request)
    if session is None:
        return False

    user_id = (
        session.user_id
        if isinstance(session, SessionAuthObjectV1)
        else session.sub
    )
    if user_id is None:
        return False

    user: User = _clerk_client().users.get(user_id=user_id)
    return (user.public_metadata or {}).get("admin") is True