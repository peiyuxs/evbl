import clerk_lib

from os import environ

from dotenv import load_dotenv
from fastapi import APIRouter, Request

load_dotenv(".env")

user_router = APIRouter()

@user_router.get("/users/auth")
async def test_user_auth(request: Request) -> dict[str, bool]:
    httpx_request = await clerk_lib.FastAPIRequestToHttpx(request)
    return {"is_signed_in": await clerk_lib.is_signed_in(httpx_request)}