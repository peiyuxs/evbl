from typing import Any

import httpx
from bson import ObjectId
from bson.errors import InvalidId
from clerk_backend_api.security.types import SessionAuthObjectV1
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict
from schema import database_models
from api.policy_routes import get_policy, search_policies
from api.summary_routes import get_summaries_by_policy

import clerk_lib

bookmark_router = APIRouter()


class UserBookmarkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)

    policy_id: database_models.PyObjectId


async def _get_authenticated_user_id(request: Request) -> str:
    httpx_request: httpx.Request = await clerk_lib.FastAPIRequestToHttpx(request)
    session = await clerk_lib.get_user_session(httpx_request)
    if session is None:
        raise HTTPException(status_code=401, detail="Unauthorized")

    user_id = (
        session.user_id
        if isinstance(session, SessionAuthObjectV1)
        else session.sub
    )
    if user_id is None:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return user_id


@bookmark_router.get("/bookmarks")
async def list_user_bookmarks(request: Request) -> list[str]:
    user_id = await _get_authenticated_user_id(request)
    return await clerk_lib.get_user_bookmarks(user_id)


@bookmark_router.post("/bookmarks")
async def add_bookmark(
    bookmark: UserBookmarkRequest,
    request: Request,
) -> dict[str, str]:
    user_id = await _get_authenticated_user_id(request)
    policy_id = str(bookmark.policy_id)
    await clerk_lib.add_user_bookmark(user_id, policy_id)
    return {"policy_id": policy_id}


@bookmark_router.delete("/bookmarks/{policy_id}", status_code=204)
async def remove_bookmark(policy_id: str, request: Request) -> None:
    try:
        policy_id = str(ObjectId(policy_id))
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid policy ID")

    user_id = await _get_authenticated_user_id(request)
    await clerk_lib.remove_user_bookmark(user_id, policy_id)

@bookmark_router.get("/bookmarks/policies")
async def list_user_bookmarks_full(request: Request) -> list[dict[str, Any]]:
    user_id = await _get_authenticated_user_id(request)
    bookmarks = await clerk_lib.get_user_bookmarks(user_id)
    policies = []
    for bookmark in bookmarks:
        policies.append(await get_policy(bookmark))
    return policies

@bookmark_router.get("/bookmarks/summaries")
async def list_user_bookmarks_full(request: Request) -> list[database_models.Policy]:
    user_id = await _get_authenticated_user_id(request)
    bookmarks = await clerk_lib.get_user_bookmarks(user_id)
    summaries = []
    for bookmark in bookmarks:
        summaries.append(get_summaries_by_policy(bookmark))
    return summaries

@bookmark_router.get("/bookmarks/policies/search")
async def search_user_bookmarks_full(
    request: Request,
    search_criteria: dict,
) -> list[database_models.Policy]:
    user_id = await _get_authenticated_user_id(request)
    bookmarks = await clerk_lib.get_user_bookmarks(user_id)
    policies = []
    search_criteria["policy_id"] = {"$in": bookmarks}
    for bookmark in bookmarks:
        policies.extend(search_policies(search_criteria))
    return policies

@bookmark_router.get("/bookmarks/summaries/search")
async def search_user_bookmarks_full(
    request: Request,
    search_criteria: dict,
) -> list[database_models.Policy]:
    user_id = await _get_authenticated_user_id(request)
    bookmarks = await clerk_lib.get_user_bookmarks(user_id)
    policies = []
    search_criteria["policy_id"] = {"$in": bookmarks}
    for bookmark in bookmarks:
        policies.extend(search_policies(search_criteria))
    return [get_summaries_by_policy(policy) for policy in policies]