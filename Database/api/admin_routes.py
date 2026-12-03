from fastapi import FastAPI, Depends, Request
from fastapi.responses import JSONResponse
from fastapi.encoders import jsonable_encoder
import requests
import clerk_lib


from os import environ
from typing import Any

from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Query
from dao.bookmark_dao import BookmarkDAO
from pydantic import ValidationError

load_dotenv(".env")

admin_router = APIRouter()

@admin_router.get("/admin")
async def read_root(request: Request):
    httpx_request = await clerk_lib.FastAPIRequestToHttpx(request)
    login = await clerk_lib.is_signed_in(httpx_request)
    print(request.headers)
    if (not login):
        raise HTTPException(status_code=401, detail="Unauthorized")

@admin_router.get("/admin/approve_policy/{policy_id}")
async def approve_policy(request: Request, policy_id: str):
    httpx_request = await clerk_lib.FastAPIRequestToHttpx(request)
    login = await clerk_lib.get_user_session(httpx_request)
    if login == None:
        raise HTTPException(status_code=401, detail="Unauthorized")
    request_url = f"{environ.get('EVBL_URL')}/policies/approve{policy_id}"
    response = requests.post(request_url)
    return {"message": f"Policy {policy_id} approved by user {login.user_id}"}