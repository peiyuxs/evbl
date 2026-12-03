import pytest
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import FastAPI
from fastapi.testclient import TestClient

from api import bookmark_routes


@pytest.fixture
def client():
    app = FastAPI()
    app.include_router(bookmark_routes.bookmark_router)
    return TestClient(app)


def _bookmark_payload():
    return {
        "policy_id": str(ObjectId()),
        "user_id": str(ObjectId()),
    }


def test_list_bookmarks_passes_pagination_and_serializes_object_ids(client, monkeypatch):
    bookmark_id = ObjectId()
    policy_id = ObjectId()

    calls = []

    def list_bookmarks(quantity, page):
        calls.append((quantity, page))
        return [{"bookmark_id": bookmark_id, "policy_id": policy_id, "nested": [policy_id]}]

    monkeypatch.setattr(bookmark_routes.bookmark_dao, "list_bookmarks", list_bookmarks)

    response = client.get("/bookmarks", params={"quantity": 7, "page": 3})

    assert response.status_code == 200
    assert response.json() == [
        {
            "bookmark_id": str(bookmark_id),
            "policy_id": str(policy_id),
            "nested": [str(policy_id)],
        }
    ]
    assert calls == [(7, 3)]


def test_list_bookmarks_rejects_invalid_pagination(client):
    response = client.get("/bookmarks", params={"quantity": 0})

    assert response.status_code == 422


def test_create_bookmark_returns_serialized_bookmark(client, monkeypatch):
    bookmark_id = ObjectId()
    payload = _bookmark_payload()
    stored = {
        "bookmark_id": bookmark_id,
        "policy_id": ObjectId(payload["policy_id"]),
        "user_id": ObjectId(payload["user_id"]),
    }
    insert_bookmark = lambda bookmark: bookmark_id
    get_bookmark = lambda bookmark_id: stored
    monkeypatch.setattr(bookmark_routes.bookmark_dao, "insert_bookmark", insert_bookmark)
    monkeypatch.setattr(bookmark_routes.bookmark_dao, "get_bookmark_by_id", get_bookmark)

    response = client.post("/bookmarks", json=payload)

    assert response.status_code == 200
    assert response.json() == {
        "bookmark_id": str(bookmark_id),
        "policy_id": payload["policy_id"],
        "user_id": payload["user_id"],
    }


def test_create_bookmark_returns_id_when_inserted_record_is_not_found(client, monkeypatch):
    bookmark_id = ObjectId()
    monkeypatch.setattr(
        bookmark_routes.bookmark_dao,
        "insert_bookmark",
        lambda bookmark: bookmark_id,
    )
    monkeypatch.setattr(
        bookmark_routes.bookmark_dao,
        "get_bookmark_by_id",
        lambda bookmark_id: None,
    )

    response = client.post("/bookmarks", json=_bookmark_payload())

    assert response.status_code == 200
    assert response.json() == {"_id": str(bookmark_id)}


def test_create_bookmark_rejects_invalid_body(client):
    response = client.post("/bookmarks", json={"policy_id": "not-an-object-id"})

    assert response.status_code == 422


def test_get_bookmark_returns_serialized_bookmark(client, monkeypatch):
    bookmark_id = ObjectId()
    policy_id = ObjectId()
    monkeypatch.setattr(
        bookmark_routes.bookmark_dao,
        "get_bookmark_by_id",
        lambda requested_id: {"bookmark_id": bookmark_id, "policy_id": policy_id},
    )

    response = client.get(f"/bookmarks/{bookmark_id}")

    assert response.status_code == 200
    assert response.json() == {
        "bookmark_id": str(bookmark_id),
        "policy_id": str(policy_id),
    }


def test_get_bookmark_returns_not_found(client, monkeypatch):
    monkeypatch.setattr(
        bookmark_routes.bookmark_dao,
        "get_bookmark_by_id",
        lambda bookmark_id: None,
    )

    response = client.get(f"/bookmarks/{ObjectId()}")

    assert response.status_code == 404
    assert response.json()["detail"] == "Bookmark not found"


def test_get_bookmark_returns_bad_request_for_invalid_id(client, monkeypatch):
    def get_bookmark(bookmark_id):
        raise InvalidId("invalid id")

    monkeypatch.setattr(bookmark_routes.bookmark_dao, "get_bookmark_by_id", get_bookmark)

    response = client.get("/bookmarks/not-an-object-id")

    assert response.status_code == 400
    assert response.json()["detail"] == "Invalid bookmark ID"


def test_update_bookmark_removes_id_from_update_and_returns_serialized_record(
    client, monkeypatch
):
    bookmark_id = ObjectId()
    policy_id = ObjectId()
    existing = {"bookmark_id": bookmark_id}
    updated = {"bookmark_id": bookmark_id, "policy_id": policy_id}
    get_bookmark = iter((existing, updated))
    update_calls = []
    monkeypatch.setattr(
        bookmark_routes.bookmark_dao,
        "get_bookmark_by_id",
        lambda requested_id: next(get_bookmark),
    )
    monkeypatch.setattr(
        bookmark_routes.bookmark_dao,
        "update_bookmark",
        lambda requested_id, data: update_calls.append((requested_id, data)),
    )

    response = client.put(
        f"/bookmarks/{bookmark_id}",
        json={"_id": "ignored", "policy_id": str(policy_id)},
    )

    assert response.status_code == 200
    assert response.json() == {
        "bookmark_id": str(bookmark_id),
        "policy_id": str(policy_id),
    }
    assert update_calls == [(str(bookmark_id), {"policy_id": str(policy_id)})]


def test_update_bookmark_returns_not_found(client, monkeypatch):
    monkeypatch.setattr(
        bookmark_routes.bookmark_dao,
        "get_bookmark_by_id",
        lambda bookmark_id: None,
    )

    response = client.put(f"/bookmarks/{ObjectId()}", json={"user_id": str(ObjectId())})

    assert response.status_code == 404


def test_update_bookmark_returns_bad_request_for_invalid_id(client, monkeypatch):
    def get_bookmark(bookmark_id):
        raise InvalidId("invalid id")

    monkeypatch.setattr(bookmark_routes.bookmark_dao, "get_bookmark_by_id", get_bookmark)

    response = client.put("/bookmarks/not-an-object-id", json={})

    assert response.status_code == 400


def test_update_bookmark_returns_unprocessable_entity_for_invalid_update(
    client, monkeypatch
):
    monkeypatch.setattr(
        bookmark_routes.bookmark_dao,
        "get_bookmark_by_id",
        lambda bookmark_id: {"bookmark_id": ObjectId()},
    )

    def update_bookmark(bookmark_id, update_data):
        raise ValueError("invalid bookmark")

    monkeypatch.setattr(bookmark_routes.bookmark_dao, "update_bookmark", update_bookmark)

    response = client.put(f"/bookmarks/{ObjectId()}", json={})

    assert response.status_code == 422
    assert response.json()["detail"] == "invalid bookmark"


def test_delete_bookmark_returns_no_content(client, monkeypatch):
    monkeypatch.setattr(
        bookmark_routes.bookmark_dao,
        "delete_bookmark",
        lambda bookmark_id: 1,
    )

    response = client.delete(f"/bookmarks/{ObjectId()}")

    assert response.status_code == 204
    assert response.content == b""


def test_delete_bookmark_returns_not_found(client, monkeypatch):
    monkeypatch.setattr(
        bookmark_routes.bookmark_dao,
        "delete_bookmark",
        lambda bookmark_id: 0,
    )

    response = client.delete(f"/bookmarks/{ObjectId()}")

    assert response.status_code == 404


def test_delete_bookmark_returns_bad_request_for_invalid_id(client, monkeypatch):
    def delete_bookmark(bookmark_id):
        raise InvalidId("invalid id")

    monkeypatch.setattr(bookmark_routes.bookmark_dao, "delete_bookmark", delete_bookmark)

    response = client.delete("/bookmarks/not-an-object-id")

    assert response.status_code == 400


def test_bookmark_openapi_schema_is_available(client):
    response = client.get("/openapi.json")

    assert response.status_code == 200
    bookmark_schema = response.json()["components"]["schemas"]["Bookmark"]
    assert bookmark_schema["properties"]["policy_id"]["type"] == "string"
