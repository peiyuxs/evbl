import pytest
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import FastAPI
from fastapi.testclient import TestClient

from api import policy_routes


@pytest.fixture
def client():
    app = FastAPI()
    app.include_router(policy_routes.policy_router)
    return TestClient(app)


def _policy_payload():
    return {
        "doc_type": "bill",
        "title": "Battery recycling policy",
        "description": "A policy description",
        "status": "introduced",
        "last_action_date": "2026-01-01",
        "effective_date": "",
        "enacted_date": "",
        "jurisdiction": {
            "level": "state",
            "state": "CA",
            "county": "",
            "municipality": "",
        },
        "identifiers": {
            "official_num": "",
            "bill_num": "AB 123",
            "regulation_num": "",
        },
        "source": {"source_name": "Legislature", "source_type": "web", "source_url": ""},
    }


def test_list_policies_passes_pagination_and_serializes_object_ids(client, monkeypatch):
    policy_id = ObjectId()
    calls = []

    def list_policies(quantity, page):
        calls.append((quantity, page))
        return [{"policy_id": policy_id, "nested": {"ids": [policy_id]}}]

    monkeypatch.setattr(policy_routes.policy_dao, "list_policies", list_policies)

    response = client.get("/policies", params={"quantity": 4, "page": 2})

    assert response.status_code == 200
    assert response.json() == [
        {"policy_id": str(policy_id), "nested": {"ids": [str(policy_id)]}}
    ]
    assert calls == [(4, 2)]


def test_list_policies_sorted_by_last_action_date(client, monkeypatch):
    calls = []
    monkeypatch.setattr(
        policy_routes.policy_dao,
        "get_policy_sorted_by_last_action_date",
        lambda quantity, page: calls.append((quantity, page)) or [],
    )

    response = client.get(
        "/policies/sorted_by_last_action_date",
        params={"quantity": 5, "page": 3},
    )

    assert response.status_code == 200
    assert response.json() == []
    assert calls == [(5, 3)]


def test_list_policies_rejects_invalid_pagination(client):
    response = client.get("/policies", params={"page": 0})

    assert response.status_code == 422


def test_search_policies_passes_criteria_and_pagination(client, monkeypatch):
    policy_id = ObjectId()
    calls = []

    def search_policies(criteria, quantity, page):
        calls.append((criteria, quantity, page))
        return [{"policy_id": policy_id}]

    monkeypatch.setattr(policy_routes.policy_dao, "search_policies", search_policies)

    response = client.post(
        "/policies/search",
        params={"quantity": 6, "page": 2},
        json={"status": "enacted"},
    )

    assert response.status_code == 200
    assert response.json() == [{"policy_id": str(policy_id)}]
    assert calls == [({"status": "enacted"}, 6, 2)]


def test_create_policy_returns_serialized_policy(client, monkeypatch):
    policy_id = ObjectId()
    payload = _policy_payload()
    stored = {"policy_id": policy_id, "data": {"text": "source text"}}
    calls = []
    monkeypatch.setattr(
        policy_routes.policy_dao,
        "insert_policy",
        lambda policy: calls.append(policy) or policy_id,
    )
    monkeypatch.setattr(
        policy_routes.policy_dao,
        "get_policy_by_id",
        lambda requested_id: stored,
    )

    response = client.post("/policies", json=payload)

    assert response.status_code == 200
    assert response.json() == {
        "policy_id": str(policy_id),
        "data": {"text": "source text"},
    }
    assert calls[0].title == payload["title"]


def test_create_policy_returns_id_when_inserted_record_is_not_found(client, monkeypatch):
    policy_id = ObjectId()
    monkeypatch.setattr(
        policy_routes.policy_dao, "insert_policy", lambda policy: policy_id
    )
    monkeypatch.setattr(
        policy_routes.policy_dao, "get_policy_by_id", lambda requested_id: None
    )

    response = client.post("/policies", json=_policy_payload())

    assert response.status_code == 200
    assert response.json() == {"_id": str(policy_id)}


def test_create_policy_rejects_invalid_body(client):
    response = client.post("/policies", json={"title": "Missing required fields"})

    assert response.status_code == 422


def test_create_policy_returns_unprocessable_entity_for_dao_validation_error(
    client, monkeypatch
):
    def insert_policy(policy):
        raise ValueError("invalid policy")

    monkeypatch.setattr(policy_routes.policy_dao, "insert_policy", insert_policy)

    response = client.post("/policies", json=_policy_payload())

    assert response.status_code == 422
    assert response.json()["detail"] == "invalid policy"


def test_get_policy_ids_serializes_ids(client, monkeypatch):
    policy_id = ObjectId()
    monkeypatch.setattr(
        policy_routes.policy_dao, "get_policy_ids", lambda: [policy_id]
    )

    response = client.get("/policies/policy_ids")

    assert response.status_code == 200
    assert response.json() == [str(policy_id)]


@pytest.mark.parametrize("ids", [None, []])
def test_get_policy_ids_returns_not_found_when_no_ids(client, monkeypatch, ids):
    monkeypatch.setattr(policy_routes.policy_dao, "get_policy_ids", lambda: ids)

    response = client.get("/policies/policy_ids")

    assert response.status_code == 404


def test_get_policy_returns_serialized_policy(client, monkeypatch):
    policy_id = ObjectId()
    monkeypatch.setattr(
        policy_routes.policy_dao,
        "get_policy_by_id",
        lambda requested_id: {"policy_id": policy_id},
    )

    response = client.get(f"/policies/{policy_id}")

    assert response.status_code == 200
    assert response.json() == {"policy_id": str(policy_id)}


def test_get_policy_returns_not_found(client, monkeypatch):
    monkeypatch.setattr(
        policy_routes.policy_dao, "get_policy_by_id", lambda requested_id: None
    )

    response = client.get(f"/policies/{ObjectId()}")

    assert response.status_code == 404


def test_get_policy_returns_bad_request_for_invalid_id(client, monkeypatch):
    def get_policy(policy_id):
        raise InvalidId("invalid id")

    monkeypatch.setattr(policy_routes.policy_dao, "get_policy_by_id", get_policy)

    response = client.get("/policies/not-an-object-id")

    assert response.status_code == 400


def test_update_policy_removes_id_and_returns_serialized_policy(client, monkeypatch):
    policy_id = ObjectId()
    updated = {"policy_id": policy_id, "title": "Updated"}
    get_policy = iter(({"policy_id": policy_id}, updated))
    update_calls = []
    monkeypatch.setattr(
        policy_routes.policy_dao,
        "get_policy_by_id",
        lambda requested_id: next(get_policy),
    )
    monkeypatch.setattr(
        policy_routes.policy_dao,
        "update_policy",
        lambda requested_id, data: update_calls.append((requested_id, data)),
    )

    response = client.put(
        f"/policies/{policy_id}",
        json={"_id": "ignored", "title": "Updated"},
    )

    assert response.status_code == 200
    assert response.json() == {"policy_id": str(policy_id), "title": "Updated"}
    assert update_calls == [(str(policy_id), {"title": "Updated"})]


def test_update_policy_returns_not_found(client, monkeypatch):
    monkeypatch.setattr(
        policy_routes.policy_dao, "get_policy_by_id", lambda requested_id: None
    )

    response = client.put(f"/policies/{ObjectId()}", json={"title": "Updated"})

    assert response.status_code == 404


def test_update_policy_returns_bad_request_for_invalid_id(client, monkeypatch):
    def get_policy(policy_id):
        raise InvalidId("invalid id")

    monkeypatch.setattr(policy_routes.policy_dao, "get_policy_by_id", get_policy)

    response = client.put("/policies/not-an-object-id", json={})

    assert response.status_code == 400


def test_update_policy_returns_unprocessable_entity_for_invalid_update(
    client, monkeypatch
):
    monkeypatch.setattr(
        policy_routes.policy_dao,
        "get_policy_by_id",
        lambda requested_id: {"policy_id": ObjectId()},
    )

    def update_policy(policy_id, update_data):
        raise ValueError("invalid policy")

    monkeypatch.setattr(policy_routes.policy_dao, "update_policy", update_policy)

    response = client.put(f"/policies/{ObjectId()}", json={"title": None})

    assert response.status_code == 422


def test_delete_policy_returns_no_content(client, monkeypatch):
    monkeypatch.setattr(policy_routes.policy_dao, "delete_policy", lambda policy_id: 1)

    response = client.delete(f"/policies/{ObjectId()}")

    assert response.status_code == 204
    assert response.content == b""


def test_delete_policy_returns_not_found(client, monkeypatch):
    monkeypatch.setattr(policy_routes.policy_dao, "delete_policy", lambda policy_id: 0)

    response = client.delete(f"/policies/{ObjectId()}")

    assert response.status_code == 404


def test_delete_policy_returns_bad_request_for_invalid_id(client, monkeypatch):
    def delete_policy(policy_id):
        raise InvalidId("invalid id")

    monkeypatch.setattr(policy_routes.policy_dao, "delete_policy", delete_policy)

    response = client.delete("/policies/not-an-object-id")

    assert response.status_code == 400


def test_policy_openapi_schema_is_available(client):
    response = client.get("/openapi.json")

    assert response.status_code == 200
    policy_schema = response.json()["components"]["schemas"]["Policy"]
    assert policy_schema["properties"]["policy_id"]["anyOf"][0]["type"] == "string"
