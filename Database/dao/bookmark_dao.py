from bson.objectid import ObjectId

try:
    from .db import ConnectMongo, GetDB
except ImportError:
    from dao.db import ConnectMongo, GetDB

class BookmarkDAO:
    def __init__(self, connection_uri):
        ConnectMongo(connection_uri)
        self.collection = GetDB('law')['bookmarks']

    def insert_bookmark(self, bookmark_data):
        """Insert a new bookmark into the collection."""
        result = self.collection.insert_one(bookmark_data)
        return result.inserted_id

    def get_bookmark_by_id(self, bookmark_id):
        """Retrieve a bookmark by its ID."""
        return self.collection.find_one({"_id": ObjectId(bookmark_id)})

    def update_bookmark(self, bookmark_id, update_data):
        """Update an existing bookmark."""
        result = self.collection.update_one(
            {"_id": ObjectId(bookmark_id)},
            {"$set": update_data},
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