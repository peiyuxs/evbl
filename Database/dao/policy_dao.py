from bson.objectid import ObjectId
from dao.db import ConnectMongo, GetDB
from schema.database_models import Policy
from pymongo import ReturnDocument

class PolicyDAO:
    def __init__(self, connection_uri):
        ConnectMongo(connection_uri)
        self.collection = GetDB('law')['policies']

    def insert_policy(self, policy_data):
        """Insert a new policy into the collection."""

        if policy_data.get("source_key"):
            return self.upsert_policy(policy_data)

        policy = Policy.model_validate(policy_data)
        data = policy.model_dump(mode="python", exclude_none=True)
        policy_id = data.get("policy_id") or ObjectId()
        data["policy_id"] = policy_id
        data["_id"] = policy_id
        result = self.collection.insert_one(data)
        return result.inserted_id

    def get_policy_by_id(self, policy_id):
        """Retrieve a policy by its ID."""
        return self.collection.find_one({"_id": ObjectId(policy_id)})

    def search_policies(self, search_criteria, quantity=10, page=1):
        """Search for policies based on criteria."""
        skip = (page - 1) * quantity
        return list(self.collection.find(search_criteria).skip(skip).limit(quantity))

    def update_policy(self, policy_id, update_data):
        """Update an existing policy."""
        existing = self.collection.find_one({"_id": ObjectId(policy_id)})
        if existing is None:
            return 0
        merged = dict(existing)
        merged.update(update_data)
        merged.pop("_id", None)
        policy = Policy.model_validate(merged)
        data = policy.model_dump(mode="python", exclude_none=True)
        data.pop("policy_id", None)
        result = self.collection.update_one(
            {"_id": ObjectId(policy_id)},
            {"$set": data},
        )
        return result.modified_count

    def delete_policy(self, policy_id):
        """Delete a policy by its ID."""
        result = self.collection.delete_one({"_id": ObjectId(policy_id)})
        return result.deleted_count

    def list_policies(self, quantity=10, page=1):
        """List all policies in the collection."""
        skip = (page - 1) * quantity
        return list(self.collection.find().skip(skip).limit(quantity))

    def get_policy_ids(self):
        """List all policy IDs in database"""
        return list(self.collection.distinct("policy_id"))

    def get_policy_sorted_by_last_action_date(self, quantity=10, page=1):
        """List all policies sorted by last_action_date in descending order."""
        skip = (page - 1) * quantity
        return list(self.collection.find().sort("last_action_date", -1).skip(skip).limit(quantity))

    def upsert_policy(self, policy_data):
        """Insert a new policy or update an existing scraped policy. (Mainly for web-scraping)"""

        policy = Policy.model_validate(policy_data)

        data = policy.model_dump(
            mode = "python",
            exclude_none = True
        )

        source_key = data.get("source_key")

        if not source_key:
            raise ValueError("Policy is missing source key")

        policy_id = ObjectId()

        insert_data = {
            "_id": policy_id,
            "policy_id": policy_id,
            "review_status": data.get("review_status", "pending")
        }

        if "ai_review" in data:
            insert_data["ai_review"] = data["ai_review"]

        update_fields = [
            "doc_type",
            "title",
            "description",
            "status",
            "effective_date",
            "enacted_date",
            "jurisdiction",
            "identifiers",
            "source"
        ]

        update_data = {
            key: data[key]
            for key in update_fields
            if key in data
        }

        result = self.collection.find_one_and_update(
            {"source_key": source_key},
            {
                "$set": update_data,
                "$setOnInsert": insert_data
            },
            upsert = True,
            return_document = ReturnDocument.AFTER
        )

        return result["_id"]