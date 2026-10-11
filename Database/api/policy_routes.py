from fastapi import APIRouter
from dao.policy import PolicyDAO
from dao.db import ConnectMongo

from os import environ
from dotenv import load_dotenv
load_dotenv(".env")

policy_router = APIRouter()
policy_dao = PolicyDAO(ConnectMongo(environ.get("LAW_URI"))["law"])

@policy_router.get("/policies")
async def list_policies(quantity: int = 10, page: int = 1):
    """List all policies with an optional quantity limit."""
    policies = policy_dao.list_policies(quantity=quantity, page=page)
    return policies
