from fastapi import FastAPI, Depends, Request
from fastapi.responses import JSONResponse
from fastapi.encoders import jsonable_encoder
from api.legiscan_routes import generate_policies_endpoint
from api.gemini_routes import convert_policy_endpoint, generate_summaries_endpoint, update_summary_endpoint
import requests
import clerk_lib
from Scripts.gemini import ChatGPT


from os import environ
from typing import Any

from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Query
from pydantic import ValidationError

load_dotenv(".env")

def _get_session_user_id(login: Any) -> str:
    user_id = getattr(login, "user_id", None)
    if user_id is None:
        user_id = getattr(login, "sub", None)
    if user_id is None:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return user_id


async def GetUserSession(request: Request):
    httpx_request = await clerk_lib.FastAPIRequestToHttpx(request)
    login = await clerk_lib.get_user_session(httpx_request)
    if login == None:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return login

async def VerifyAdmin(request: Request):
    httpx_request = await clerk_lib.FastAPIRequestToHttpx(request)
    login = await clerk_lib.get_user_session(httpx_request)
    if login == None:
        raise HTTPException(status_code=401, detail="Unauthorized")
    is_admin = await clerk_lib.is_user_admin(_get_session_user_id(login))
    if (not is_admin):
        raise HTTPException(status_code=403, detail="Forbidden")
    return login

admin_router = APIRouter()


def _raise_for_upstream_error(response: requests.Response):
    if response.status_code >= 400:
        raise HTTPException(
            status_code=response.status_code,
            detail=response.text or "Summary API request failed",
        )


@admin_router.get("/admin", tags=["Admin"])
async def read_root(request: Request):
    login = await VerifyAdmin(request)
    print(request.headers)
    return {"message": f"Welcome to the admin panel, {_get_session_user_id(login)}!"}

@admin_router.get("/admin/approve_policy/{policy_id}", tags=["Policy Management"])
async def approve_policy(request: Request, policy_id: str):
    login = await VerifyAdmin(request)
    request_url = f"{environ.get('EVBL_URL')}/policies/approve{policy_id}"
    response = requests.post(request_url)
    return {"message": f"Policy {policy_id} approved by user {_get_session_user_id(login)}"}

@admin_router.post("/admin/update_policy/{policy_id}", tags=["Policy Management"])
async def update_policy(request: Request, policy_id: str):
    login = await VerifyAdmin(request)
    request_url = f"{environ.get('EVBL_URL')}/policies/update{policy_id}"
    response = requests.put(request_url, json=request.json())
    return {"message": f"Policy {policy_id} updated by user {_get_session_user_id(login)}"}

@admin_router.delete("/admin/delete_policy/{policy_id}", tags=["Policy Management"])
async def delete_policy(request: Request, policy_id: str):
    login = await VerifyAdmin(request)
    request_url = f"{environ.get('EVBL_URL')}/policies/delete{policy_id}"
    response = requests.delete(request_url)
    return {"message": f"Policy {policy_id} deleted by user {_get_session_user_id(login)}"}

@admin_router.post("/admin/add_policy", tags=["Policy Management"])
async def add_policy(request: Request):
    login = await VerifyAdmin(request)
    request_url = f"{environ.get('EVBL_URL')}/policies/add"
    response = requests.post(request_url, json=request.json())
    return {"message": f"Policy added by user {_get_session_user_id(login)}"}

@admin_router.get("/admin/approve_summary/{summary_id}", tags=["Summary Management"])
async def approve_summary(request: Request, summary_id: str):
    login = await VerifyAdmin(request)
    request_url = f"{environ.get('EVBL_URL')}/summaries/approve/{summary_id}"
    response = requests.get(request_url)
    return {"message": f"Summary {summary_id} approved by user {_get_session_user_id(login)}"}


@admin_router.post("/admin/update_summary/{summary_id}", tags=["Summary Management"])
async def update_summary(request: Request, summary_id: str):
    login = await VerifyAdmin(request)
    request_url = f"{environ.get('EVBL_URL')}/summaries/{summary_id}"
    response = requests.put(request_url, json=await request.json())
    _raise_for_upstream_error(response)
    return {"message": f"Summary {summary_id} updated by user {_get_session_user_id(login)}"}


@admin_router.delete("/admin/delete_summary/{summary_id}", tags=["Summary Management"])
async def delete_summary(request: Request, summary_id: str):
    login = await VerifyAdmin(request)
    request_url = f"{environ.get('EVBL_URL')}/summaries/{summary_id}"
    response = requests.delete(request_url)
    _raise_for_upstream_error(response)
    return {"message": f"Summary {summary_id} deleted by user {_get_session_user_id(login)}"}


@admin_router.post("/admin/add_summary", tags=["Summary Management"])
async def add_summary(request: Request):
    login = await VerifyAdmin(request)
    request_url = f"{environ.get('EVBL_URL')}/summaries"
    response = requests.post(request_url, json=await request.json())
    _raise_for_upstream_error(response)
    return {"message": f"Summary added by user {_get_session_user_id(login)}"}

@admin_router.post("/admin/convert_policy", tags=["Policy Management"])
async def convert_policy_endpoint_admin(request: Request, policy_id: str, usecase: str):
    login = await VerifyAdmin(request)
    # Call the convert_policy_endpoint function from gemini_routes.py
    result = await convert_policy_endpoint(request)
    return result

@admin_router.post("/admin/generate_summaries", tags=["Summary Management"])
async def generate_summaries_endpoint_admin(request: Request, usecase: str):
    login = await VerifyAdmin(request)
    # Call the generate_summaries_endpoint function from gemini_routes.py
    result = await generate_summaries_endpoint(request)
    return result

@admin_router.put("/admin/update_summary", tags=["Summary Management"])
async def update_summary_endpoint_admin(request: Request, summary_id: str):
    login = await VerifyAdmin(request)
    # Call the update_summary_endpoint function from gemini_routes.py
    result = await update_summary_endpoint(request)
    return result

@admin_router.get("/admin/change_permissions/{user_id}/{new_permission_level}", tags=["User Management"])
async def change_permissions(request: Request, user_id: str, new_permission_level: int):
    login = await VerifyAdmin(request)
    caller_id = _get_session_user_id(login)
    if new_permission_level < 0:
        raise HTTPException(status_code=400, detail="Permission level must be non-negative")
    if new_permission_level > (await clerk_lib.user_auth_level(caller_id)):
        raise HTTPException(status_code=403, detail="Cannot change permissions to a level higher than your own")
    try:
        await clerk_lib.change_user_auth_level(user_id, new_permission_level)
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to change user permissions")
    return {"message": f"Permissions for user {user_id} changed to level {new_permission_level} by admin {caller_id}"}

@admin_router.get("/admin/get_users", tags=["User Management"])
async def get_users(request: Request):
    login = await VerifyAdmin(request)
    try:
        users = await clerk_lib.list_users()
        user_list = []
        for user in users:
            email_addresses = getattr(user, "email_addresses", None)
            user_info = {
                "user_id": user.id,
                "email": email_addresses[0].email_address if email_addresses else None,
                "auth_level": (user.public_metadata or {}).get("auth", 0),
            }
            user_list.append(user_info)
        return {"users": user_list}
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to retrieve users")

@admin_router.get("/admin/change_model", tags=["Model Management"])
async def change_model(request: Request, new_model: str):
    login = await VerifyAdmin(request)
    try:
        # Change the model in the ChatGPT class
        ChatGPT.model = new_model
        return {"message": f"Model changed to {new_model} by admin {_get_session_user_id(login)}"}
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to change model")

@admin_router.get("/admin/legiscan/generate_policies", tags=["Policy Management"])
async def generate_policies_endpoint_admin(request: Request):
    login = await VerifyAdmin(request)
    # Call the generate_policies_endpoint function from legiscan_routes.py
    result = await generate_policies_endpoint(request)
    return result