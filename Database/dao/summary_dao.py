from bson.objectid import ObjectId

from dao.db import ConnectMongo, GetDB
from schema.database_models import Summary

class SummaryDAO:
    def __init__(self, connection_uri):
        ConnectMongo(connection_uri)
        self.collection = GetDB('law')['summaries']

    def insert_summary(self, summary_data):
        """Insert a new summary into the collection."""
        summary_data["policy_id"] = ObjectId(summary_data["policy_id"])
        summary = Summary.model_validate(summary_data)
        data = summary.model_dump(mode="python", exclude_none=True)
        summary_id = data.get("summary_id") or ObjectId()
        data["summary_id"] = summary_id
        data["_id"] = summary_id
        result = self.collection.insert_one(data)
        return result.inserted_id

    def get_summary_by_id(self, summary_id):
        """Retrieve a summary by its ID."""
        return self.collection.find_one({"_id": ObjectId(summary_id)})

    def update_summary(self, summary_id, update_data):
        """Update an existing summary."""
        existing = self.collection.find_one({"_id": ObjectId(summary_id)})
        if existing is None:
            return 0
        merged = dict(existing)
        merged.update(update_data)
        merged.pop("_id", None)
        summary = Summary.model_validate(merged)
        data = summary.model_dump(mode="python", exclude_none=True)
        data.pop("summary_id", None)
        result = self.collection.update_one(
            {"_id": ObjectId(summary_id)},
            {"$set": data},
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

    def find_usecases(self, quantity=10, page=1):
        """Retrieve all unique usecases in db"""
        skip = (page - 1) * quantity
        return list(self.collection.distinct("usecase"))

    def find_summaries_by_usecase(self, usecase, quantity=10, page=1):
        """Find all summaries to a specific usecase"""
        skip = (page - 1) * quantity
        criteria = {"usecase": usecase}
        return list(self.collection.find(criteria).skip(skip).limit(quantity))

    def find_usecase_in_db(self, usecase):
        criteria = {"usecase": usecase}
        return self.collection.find_one(criteria)

    def find_summaries_by_usecase_and_policy_id(self, usecase, policy_id):
        """Find all summaries to a specific usecase"""
        criteria = {"usecase": usecase, "policy_id": ObjectId(policy_id)}
        return self.collection.find_one(criteria)