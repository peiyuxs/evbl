from bson import ObjectId
from bson.errors import InvalidId
from fastapi import FastAPI
from fastapi.testclient import TestClient

from api import update_routes


def _client(monkeypatch, dao):
    monkeypatch.setattr(update_routes, "UpdateDAO", lambda _: dao)
    app = FastAPI()
    app.include_router(update_routes.update_router)
    return TestClient(app)


def test_update_update_returns_serialized_record_and_ignores_ids(monkeypatch):
    update_id = ObjectId()
    stored = {
        "_id": update_id,
        "update_id": update_id,
        "user_id": ObjectId(),
        "update_title": "Updated",
        "update_text": "Text",
        "update_date": "2026-12-05",
    }
    calls = []

    class FakeDAO:
        def get_update_by_id(self, requested_id):
            return stored

        def update_update(self, requested_id, data):
            calls.append((requested_id, data))

    client = _client(monkeypatch, FakeDAO())

    response = client.put(
        f"/updates/{update_id}",
        json={"_id": "ignored", "update_id": "ignored", "update_title": "Updated"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "_id": str(update_id),
        "update_id": str(update_id),
        "user_id": str(stored["user_id"]),
        "update_title": "Updated",
        "update_text": "Text",
        "update_date": "2026-12-05",
    }
    assert calls == [(str(update_id), {"update_title": "Updated"})]


def test_update_update_returns_not_found(monkeypatch):
    class FakeDAO:
        def get_update_by_id(self, update_id):
            return None

    client = _client(monkeypatch, FakeDAO())

    response = client.put(f"/updates/{ObjectId()}", json={"update_title": "Updated"})

    assert response.status_code == 404


def test_update_update_returns_bad_request_for_invalid_id(monkeypatch):
    class FakeDAO:
        def get_update_by_id(self, update_id):
            raise InvalidId("invalid id")

    client = _client(monkeypatch, FakeDAO())

    response = client.put("/updates/not-an-object-id", json={"update_title": "Updated"})

    assert response.status_code == 400


def test_delete_update_returns_no_content(monkeypatch):
    class FakeDAO:
        def delete_update(self, update_id):
            return 1

    client = _client(monkeypatch, FakeDAO())

    response = client.delete(f"/updates/{ObjectId()}")

    assert response.status_code == 204
    assert response.content == b""


def test_delete_update_returns_not_found(monkeypatch):
    class FakeDAO:
        def delete_update(self, update_id):
            return 0

    client = _client(monkeypatch, FakeDAO())

    response = client.delete(f"/updates/{ObjectId()}")

    assert response.status_code == 404

