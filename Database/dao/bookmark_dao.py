from bson.objectid import ObjectId
from dao.db import ConnectMongo, GetDB
from schema.database_models import Bookmark

class BookmarkDAO:
    def __init__(self, connection_uri):
        ConnectMongo(connection_uri)
        self.collection = GetDB('law')['bookmarks']

    def insert_bookmark(self, bookmark_data):
        """Insert a new bookmark into the collection."""
        bookmark = Bookmark.model_validate(bookmark_data)
        data = bookmark.model_dump(mode="python", exclude_none=True)
        bookmark_id = data.get("bookmark_id") or ObjectId()
        data["bookmark_id"] = bookmark_id
        data["_id"] = bookmark_id
        result = self.collection.insert_one(data)
        return result.inserted_id

    def get_bookmark_by_id(self, bookmark_id):
        """Retrieve a bookmark by its ID."""
        return self.collection.find_one({"_id": ObjectId(bookmark_id)})

    def update_bookmark(self, bookmark_id, update_data):
        """Update an existing bookmark."""
        existing = self.collection.find_one({"_id": ObjectId(bookmark_id)})
        if existing is None:
            return 0
        merged = dict(existing)
        merged.update(update_data)
        merged.pop("_id", None)
        bookmark = Bookmark.model_validate(merged)
        data = bookmark.model_dump(mode="python", exclude_none=True)
        data.pop("bookmark_id", None)
        result = self.collection.update_one(
            {"_id": ObjectId(bookmark_id)},
            {"$set": data},
        )
        return result.modified_count

    def delete_bookmark(self, bookmark_id):
        """Delete a bookmark by its ID."""
        result = self.collection.delete_one({"_id": ObjectId(bookmark_id)})
        return result.deleted_count

    def list_bookmarks(self, quantity=10, page=1):
        """List all bookmarks in the collection."""
        skip = (page - 1) * quantity
        return list(self.collection.find().skip(skip).limit(quantity))