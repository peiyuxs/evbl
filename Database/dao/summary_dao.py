from bson.objectid import ObjectId

try:
    from .db import ConnectMongo, GetDB
except ImportError:
    from dao.db import ConnectMongo, GetDB

class SummaryDAO:
    def __init__(self, connection_uri):
        ConnectMongo(connection_uri)
        self.collection = GetDB('law')['summaries']

    def insert_summary(self, summary_data):
        """Insert a new summary into the collection."""
        result = self.collection.insert_one(summary_data)
        return result.inserted_id

    def get_summary_by_id(self, summary_id):
        """Retrieve a summary by its ID."""
        return self.collection.find_one({"_id": ObjectId(summary_id)})

    def update_summary(self, summary_id, update_data):
        """Update an existing summary."""
        result = self.collection.update_one(
            {"_id": ObjectId(summary_id)},
            {"$set": update_data},
        )
        return result.modified_count

    def delete_summary(self, summary_id):
        """Delete a summary by its ID."""
        result = self.collection.delete_one({"_id": ObjectId(summary_id)})
        return result.deleted_count

    def list_summaries(self, quantity=10, page=1):
        """List all summaries in the collection."""
        skip = (page - 1) * quantity
        return list(self.collection.find().skip(skip).limit(quantity))

    def get_summaries_by_policy_id(self, policy_id, quantity=10, page=1):
        """Retrieve summaries related to a policy."""
        skip = (page - 1) * quantity
        policy_object_id = ObjectId(policy_id)
        criteria = {"policy_id": {"$in": [policy_object_id, policy_id]}}
        return list(
            self.collection.find(criteria).skip(skip).limit(quantity)
        )