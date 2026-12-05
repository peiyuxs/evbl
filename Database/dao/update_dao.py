from datetime import date

from bson.objectid import ObjectId

import dao.db as db
from schema.database_models import Updates

class UpdateDAO:
    def __init__(self, connection_uri):
        db.ConnectMongo(connection_uri)
        self.collection = db.GetDB('law')['updates']

    def insert_update(self, update_data):
        """Insert a new update into the collection."""
        update_data = {**update_data, "update_date": date.today().isoformat()}
        update_data["user_id"] = ObjectId(update_data["user_id"])
        update = Updates.model_validate(update_data)
        data = update.model_dump(mode="python", exclude_none=True)
        update_id = data.get("update_id") or ObjectId()
        data["update_id"] = update_id
        data["_id"] = update_id
        result = self.collection.insert_one(data)
        return result.inserted_id

    def get_update_by_id(self, update_id):
        """Retrieve an update by its ID."""
        return self.collection.find_one({"_id": ObjectId(update_id)})

    def update_update(self, update_id, update_data):
        """Update an existing update."""
        existing = self.collection.find_one({"_id": ObjectId(update_id)})
        if existing is None:
            return 0
        merged = dict(existing)
        merged.update(update_data)
        merged["update_date"] = date.today().isoformat()
        merged.pop("_id", None)
        update = Updates.model_validate(merged)
        data = update.model_dump(mode="python", exclude_none=True)
        data.pop("update_id", None)
        result = self.collection.update_one(
            {"_id": ObjectId(update_id)},
            {"$set": data},
        )
        return result.modified_count

    def delete_update(self, update_id):
        """Delete an update by its ID."""
        result = self.collection.delete_one({"_id": ObjectId(update_id)})
        return result.deleted_count

    def list_updates(self, quantity=10, page=1):
        """List all updates in the collection."""
        skip = (page - 1) * quantity
        return list(self.collection.find().skip(skip).limit(quantity))

    def get_updates_by_user_id(self, user_id, quantity=10, page=1):
        """Retrieve updates related to a user."""
        skip = (page - 1) * quantity
        user_object_id = ObjectId(user_id)
        criteria = {"user_id": {"$in": [user_object_id, user_id]}}
        return list(
            self.collection.find(criteria).skip(skip).limit(quantity)
        )