from os import environ
from typing import Any

from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Query
from bson.errors import InvalidId
from bson.objectid import ObjectId
from dao.policy_dao import PolicyDAO
from pydantic import ValidationError
from schema import database_models

load_dotenv(".env")

policy_router = APIRouter()
policy_dao = PolicyDAO(environ.get("LAW_URI"))


def serialize_policy(policy: dict[str, Any] | None) -> dict[str, Any] | None:
    if policy is None:
        return None

    def serialize_value(value: Any) -> Any:
        if isinstance(value, ObjectId):
            return str(value)
        if isinstance(value, dict):
            return {key: serialize_value(item) for key, item in value.items()}
        if isinstance(value, list):
            return [serialize_value(item) for item in value]
        return value

    serialized = serialize_value(dict(policy))
    return serialized

@policy_router.get("/policies/approve/{policy_id}")
async def approve_policy(policy_id: str):
    """Approve a policy by its ID."""
    try:
        policy = policy_dao.get_policy_by_id(policy_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid policy ID")
    if policy is None:
        raise HTTPException(status_code=404, detail="Policy not found")
    policy_dao.update_policy(policy_id, {"approved": True})
    return {"message": f"Policy {policy_id} approved"}

@policy_router.get("/policies/sorted_by_last_action_date")
async def list_policies_sorted_by_last_action_date(
    quantity: int = Query(default=10, ge=1),
    page: int = Query(default=1, ge=1),
):
    """List all policies sorted by last_action_date in descending order."""
    policies = policy_dao.get_policy_sorted_by_last_action_date(quantity=quantity, page=page)
    return [serialize_policy(policy) for policy in policies]


@policy_router.get("/policies")
async def list_policies(
    quantity: int = Query(default=10, ge=1),
    page: int = Query(default=1, ge=1),
):
    """List all policies with an optional quantity limit."""
    policies = policy_dao.list_policies(quantity=quantity, page=page)
    return [serialize_policy(policy) for policy in policies]


@policy_router.post("/policies")
async def create_policy(policy: database_models.Policy):
    """Create a policy."""
    try:

        policy.approved = False  # Ensure new policies are not approved by default
        
        policy_data = policy.model_dump(mode="python", exclude_none=True)

        policy_id = policy_dao.insert_policy(policy_data)
    except (ValidationError, TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    created = policy_dao.get_policy_by_id(str(policy_id))
    if created is None:
        return {"_id": str(policy_id)}
    return serialize_policy(created)


@policy_router.post("/policies/search")
async def search_policies(
    search_criteria: dict[str, Any],
    quantity: int = Query(default=10, ge=1),
    page: int = Query(default=1, ge=1),
):
    """Search policies using Mongo-style criteria."""
    policies = policy_dao.search_policies(
        search_criteria,
        quantity=quantity,
        page=page,
    )
    return [serialize_policy(policy) for policy in policies]


@policy_router.get("/policies/policy_ids")
async def get_policy_ids():
    """List all policy IDs in database."""
    ids = policy_dao.get_policy_ids()
    if ids is None or len(ids) == 0:
        raise HTTPException(status_code=404, detail="No policy_ids found in database. Please ensure DB is populated.")
    return [str(id) for id in ids]


@policy_router.get("/policies/{policy_id}")
async def get_policy(policy_id: str):
    """Get a policy by its ID."""
    try:
        policy = policy_dao.get_policy_by_id(policy_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid policy ID")
    if policy is None:
        raise HTTPException(status_code=404, detail="Policy not found")
    return serialize_policy(policy)


@policy_router.put("/policies/{policy_id}")
async def update_policy(policy_id: str, update_data: dict[str, Any]):
    """Update a policy by its ID."""
    try:
        existing = policy_dao.get_policy_by_id(policy_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid policy ID")
    if existing is None:
        raise HTTPException(status_code=404, detail="Policy not found")
    update_data.pop("_id", None)
    try:
        policy_dao.update_policy(policy_id, update_data)
    except (ValidationError, TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    policy = policy_dao.get_policy_by_id(policy_id)
    return serialize_policy(policy)


@policy_router.delete("/policies/{policy_id}", status_code=204)
async def delete_policy(policy_id: str):
    """Delete a policy by its ID."""
    try:
        deleted = policy_dao.delete_policy(policy_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid policy ID")
    if deleted == 0:
        raise HTTPException(status_code=404, detail="Policy not found")
