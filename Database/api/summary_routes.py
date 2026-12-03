from os import environ
from typing import Any

from bson.errors import InvalidId
from bson.objectid import ObjectId
from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Query
from dao.summary_dao import SummaryDAO
from pydantic import ValidationError
from schema import database_models

load_dotenv(".env")

summary_router = APIRouter()
summary_dao = SummaryDAO(environ.get("LAW_URI"))


def serialize_summary(summary: dict[str, Any] | None) -> dict[str, Any] | None:
    if summary is None:
        return None

    def serialize_value(value: Any) -> Any:
        if isinstance(value, ObjectId):
            return str(value)
        if isinstance(value, dict):
            return {key: serialize_value(item) for key, item in value.items()}
        if isinstance(value, list):
            return [serialize_value(item) for item in value]
        return value

    return serialize_value(dict(summary))


@summary_router.get("/summaries")
async def list_summaries(
    quantity: int = Query(default=10, ge=1),
    page: int = Query(default=1, ge=1),
):
    """List summaries with optional pagination."""
    summaries = summary_dao.list_summaries(quantity=quantity, page=page)
    return [serialize_summary(summary) for summary in summaries]


@summary_router.get("/summaries/usecase")
async def get_usecases():
    """Get all unique usecases found in summaries"""
    usecases = summary_dao.find_usecases()
    if usecases is None:
        raise HTTPException(status_code=404, detail="No usecases? Check if summaries exist")
    return usecases


@summary_router.get("/summaries/usecase/{usecase}/policy_id/{policy_id}")
async def find_summary_by_usecase_and_policy_id(usecase: str, policy_id: str):
    """Create a summary."""
    try:
        summary = summary_dao.find_summaries_by_usecase_and_policy_id(usecase, policy_id)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return serialize_summary(summary)

@summary_router.post("/summaries")
async def create_summary(summary: database_models.Summary):
    """Create a summary."""
    try:
        summary.approved = False  # Ensure new summaries are not approved by default
        summary_id = summary_dao.insert_summary(summary)
    except (ValidationError, TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    created = summary_dao.get_summary_by_id(str(summary_id))
    if created is None:
        return {"_id": str(summary_id)}
    return serialize_summary(created)


@summary_router.get("/summaries/approve/{summary_id}")
async def approve_summary(summary_id: str):
    """Approve a summary by its ID."""
    try:
        summary = summary_dao.get_summary_by_id(summary_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid summary ID")
    if summary is None:
        raise HTTPException(status_code=404, detail="Summary not found")
    summary_dao.update_summary(summary_id, {"approved": True})
    return {"message": f"Summary {summary_id} approved"}


@summary_router.get("/summaries/by-policy/{policy_id}")
async def get_summaries_by_policy(
    policy_id: str,
    quantity: int = Query(default=10, ge=1),
    page: int = Query(default=1, ge=1),
):
    """Get summaries related to a policy ID."""
    try:
        summaries = summary_dao.get_summaries_by_policy_id(
            policy_id,
            quantity=quantity,
            page=page,
        )
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid policy ID")
    return [serialize_summary(summary) for summary in summaries]


@summary_router.get("/summaries/{summary_id}")
async def get_summary(summary_id: str):
    """Get a summary by its ID."""
    try:
        summary = summary_dao.get_summary_by_id(summary_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid summary ID")
    if summary is None:
        raise HTTPException(status_code=404, detail="Summary not found")
    return serialize_summary(summary)


@summary_router.put("/summaries/{summary_id}")
async def update_summary(summary_id: str, update_data: dict[str, Any]):
    """Update a summary by its ID."""
    try:
        existing = summary_dao.get_summary_by_id(summary_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid summary ID")
    if existing is None:
        raise HTTPException(status_code=404, detail="Summary not found")
    update_data.pop("_id", None)
    try:
        summary_dao.update_summary(summary_id, update_data)
    except (ValidationError, TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    summary = summary_dao.get_summary_by_id(summary_id)
    return serialize_summary(summary)


@summary_router.delete("/summaries/{summary_id}", status_code=204)
async def delete_summary(summary_id: str):
    """Delete a summary by its ID."""
    try:
        deleted = summary_dao.delete_summary(summary_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid summary ID")
    if deleted == 0:
        raise HTTPException(status_code=404, detail="Summary not found")

@summary_router.get("/summary/valid_usecase/{usecase}")
async def get_verification_of_usecase(usecase: str):
    """Verify that a usecase exists in the database."""
    try:
        exists = summary_dao.find_usecase_in_db(usecase)
    except TypeError:
        raise HTTPException(status_code=400, detail="Please ensure parameters are correct.")
    if exists is None:
        raise HTTPException(status_code=404, detail="Usecase does not exist in db.")
    return {"usecase": usecase, "exists": True}


@summary_router.get("/summaries/by_usecase/{usecase}")
async def get_summary_by_usecase(usecase: str, quantity: int = Query(default=10, ge=1), page: int = Query(default=1, ge=1)):
    """Find all summaries of a specific usecase"""
    try:
        summaries = summary_dao.find_summaries_by_usecase(usecase, quantity, page)
    except (TypeError):
        raise HTTPException(status_code=400, detail="Please ensure parameters are correct.")
    if summaries == None:
        raise HTTPException(status_code=404, detail="No summaries were found to that usecase.")
    return summaries