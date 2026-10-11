from fastapi import APIRouter
from dao.policy import PolicyDAO

policy_router = APIRouter()
policy_dao = PolicyDAO()

@policy_router.get("/policies")
async def list_policies(quantity: int = 10, page: int = 1):
    """List all policies with an optional quantity limit."""
    policies = policy_dao.list_policies(quantity=quantity, page=page)
    return policies
