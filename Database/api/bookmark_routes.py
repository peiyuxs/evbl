from os import environ
from typing import Any

from bson.errors import InvalidId
from bson.objectid import ObjectId
from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Query
from dao.bookmark_dao import BookmarkDAO
from pydantic import ValidationError
from schema import database_models

load_dotenv(".env")

bookmark_router = APIRouter()
bookmark_dao = BookmarkDAO(environ.get("LAW_URI"))


def serialize_bookmark(bookmark: dict[str, Any] | None) -> dict[str, Any] | None:
    if bookmark is None:
        return None

    def serialize_value(value: Any) -> Any:
        if isinstance(value, ObjectId):
            return str(value)
        if isinstance(value, dict):
            return {key: serialize_value(item) for key, item in value.items()}
        if isinstance(value, list):
            return [serialize_value(item) for item in value]
        return value

    return serialize_value(dict(bookmark))


@bookmark_router.get("/bookmarks")
async def list_bookmarks(
    quantity: int = Query(default=10, ge=1),
    page: int = Query(default=1, ge=1),
):
    """List bookmarks with optional pagination."""
    bookmarks = bookmark_dao.list_bookmarks(quantity=quantity, page=page)
    return [serialize_bookmark(bookmark) for bookmark in bookmarks]


@bookmark_router.post("/bookmarks")
async def create_bookmark(bookmark: database_models.Bookmark):
    """Create a bookmark."""
    try:
        bookmark_id = bookmark_dao.insert_bookmark(bookmark)
    except (ValidationError, TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    created = bookmark_dao.get_bookmark_by_id(str(bookmark_id))
    if created is None:
        return {"_id": str(bookmark_id)}
    return serialize_bookmark(created)


@bookmark_router.get("/bookmarks/{bookmark_id}")
async def get_bookmark(bookmark_id: str):
    """Get a bookmark by its ID."""
    try:
        bookmark = bookmark_dao.get_bookmark_by_id(bookmark_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid bookmark ID")
    if bookmark is None:
        raise HTTPException(status_code=404, detail="Bookmark not found")
    return serialize_bookmark(bookmark)


@bookmark_router.put("/bookmarks/{bookmark_id}")
async def update_bookmark(bookmark_id: str, update_data: dict[str, Any]):
    """Update a bookmark by its ID."""
    try:
        existing = bookmark_dao.get_bookmark_by_id(bookmark_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid bookmark ID")
    if existing is None:
        raise HTTPException(status_code=404, detail="Bookmark not found")
    update_data.pop("_id", None)
    try:
        bookmark_dao.update_bookmark(bookmark_id, update_data)
    except (ValidationError, TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    bookmark = bookmark_dao.get_bookmark_by_id(bookmark_id)
    return serialize_bookmark(bookmark)


@bookmark_router.delete("/bookmarks/{bookmark_id}", status_code=204)
async def delete_bookmark(bookmark_id: str):
    """Delete a bookmark by its ID."""
    try:
        deleted = bookmark_dao.delete_bookmark(bookmark_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="Invalid bookmark ID")
    if deleted == 0:
        raise HTTPException(status_code=404, detail="Bookmark not found")