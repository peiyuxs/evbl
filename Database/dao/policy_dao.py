from bson.objectid import ObjectId
try:
    from .db import ConnectMongo, GetDB
except ImportError:
    from dao.db import ConnectMongo, GetDB

class PolicyDAO:
    def __init__(self, connection_uri):
        ConnectMongo(connection_uri)
        self.collection = GetDB('law')['policies']

    def insert_policy(self, policy_data):
        """Insert a new policy into the collection."""
        result = self.collection.insert_one(policy_data)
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
        result = self.collection.update_one({"_id": ObjectId(policy_id)}, {"$set": update_data})
        return result.modified_count

    def delete_policy(self, policy_id):
        """Delete a policy by its ID."""
        result = self.collection.delete_one({"_id": ObjectId(policy_id)})
        return result.deleted_count

    def list_policies(self, quantity=10, page=1):
        """List all policies in the collection."""
        skip = (page - 1) * quantity
        return list(self.collection.find().skip(skip).limit(quantity))