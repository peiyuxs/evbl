from os import environ
from typing import Any

from bson import ObjectId
from bson.errors import InvalidId
from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Request
from pydantic import ValidationError

from dao.update_dao import UpdateDAO

load_dotenv(".env")

update_router = APIRouter()


def serialize_update(update: dict[str, Any]) -> dict[str, Any]:
    """Convert an update record into a JSON-compatible dictionary."""

    def serialize_value(value: Any) -> Any:
        if isinstance(value, ObjectId):
            return str(value)
        if isinstance(value, dict):
            return {key: serialize_value(item) for key, item in value.items()}
        if isinstance(value, list):
            return [serialize_value(item) for item in value]
        return value

    return serialize_value(dict(update))


@update_router.get("/updates")
async def list_updates_endpoint(request: Request, quantity: int = 10, page: int = 1) -> list[dict]:
    """List all updates."""
    update_dao = UpdateDAO(environ.get("LAW_URI"))
    updates = update_dao.list_updates(quantity=quantity, page=page)
    return [serialize_update(update) for update in updates]

@update_router.post("/updates")
async def insert_update_endpoint(request: Request) -> dict:
    """Insert a new update."""
    update_data = await request.json()
    update_dao = UpdateDAO(environ.get("LAW_URI"))
    inserted_id = update_dao.insert_update(update_data)
    return {"inserted_id": str(inserted_id)}


@update_router.put("/updates/{update_id}")
async def update_update_endpoint(
    update_id: str, update_data: dict[str, Any]
) -> dict[str, Any]:
    """Update an update by its ID."""
    update_dao = UpdateDAO(environ.get("LAW_URI"))
    try:
        existing = update_dao.get_update_by_id(update_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid update ID")
    if existing is None:
        raise HTTPException(status_code=404, detail="Update not found")

    update_data.pop("_id", None)
    update_data.pop("update_id", None)
    try:
        update_dao.update_update(update_id, update_data)
    except (ValidationError, TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    updated = update_dao.get_update_by_id(update_id)
    return serialize_update(updated)


@update_router.delete("/updates/{update_id}", status_code=204)
async def delete_update_endpoint(update_id: str) -> None:
    """Delete an update by its ID."""
    update_dao = UpdateDAO(environ.get("LAW_URI"))
    try:
        deleted = update_dao.delete_update(update_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid update ID")
    if deleted == 0:
        raise HTTPException(status_code=404, detail="Update not found")