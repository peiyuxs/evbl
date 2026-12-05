from datetime import date
from types import SimpleNamespace

from bson import ObjectId

from dao import update_dao


class FixedDate(date):
    @classmethod
    def today(cls):
        return cls(2026, 12, 5)


class FakeCollection:
    def __init__(self, existing=None):
        self.existing = existing
        self.inserted = None
        self.updated = None

    def insert_one(self, data):
        self.inserted = data
        return SimpleNamespace(inserted_id=data["_id"])

    def find_one(self, criteria):
        return self.existing

    def update_one(self, criteria, update):
        self.updated = (criteria, update)
        return SimpleNamespace(modified_count=1)


def _dao(collection):
    dao = update_dao.UpdateDAO.__new__(update_dao.UpdateDAO)
    dao.collection = collection
    return dao


def test_insert_update_sets_current_date(monkeypatch):
    monkeypatch.setattr(update_dao, "date", FixedDate)
    collection = FakeCollection()
    user_id = ObjectId()

    _dao(collection).insert_update(
        {
            "user_id": str(user_id),
            "update_title": "Title",
            "update_text": "Text",
            "update_date": "2000-01-01",
        }
    )

    assert collection.inserted["update_date"] == "2026-12-05"


def test_update_update_sets_current_date(monkeypatch):
    monkeypatch.setattr(update_dao, "date", FixedDate)
    update_id = ObjectId()
    collection = FakeCollection(
        {
            "_id": update_id,
            "update_id": update_id,
            "user_id": ObjectId(),
            "update_title": "Old title",
            "update_text": "Old text",
            "update_date": "2000-01-01",
        }
    )

    _dao(collection).update_update(str(update_id), {"update_date": "2001-01-01"})

    assert collection.updated[1]["$set"]["update_date"] == "2026-12-05"
