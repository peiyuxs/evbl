import pytest
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import FastAPI
from fastapi.testclient import TestClient

from api import summary_routes


@pytest.fixture
def client():
    app = FastAPI()
    app.include_router(summary_routes.summary_router)
    return TestClient(app)


def _summary_payload():
    return {
        "policy_id": str(ObjectId()),
        "usecase": "recycling",
        "summary": "<h1>Summary</h1>",
    }


def test_list_summaries_passes_pagination_and_serializes_object_ids(client, monkeypatch):
    summary_id = ObjectId()
    policy_id = ObjectId()
    calls = []

    def list_summaries(quantity, page):
        calls.append((quantity, page))
        return [{"summary_id": summary_id, "policy_id": policy_id}]

    monkeypatch.setattr(summary_routes.summary_dao, "list_summaries", list_summaries)

    response = client.get("/summaries", params={"quantity": 8, "page": 2})

    assert response.status_code == 200
    assert response.json() == [
        {"summary_id": str(summary_id), "policy_id": str(policy_id)}
    ]
    assert calls == [(8, 2)]


def test_list_summaries_rejects_invalid_pagination(client):
    response = client.get("/summaries", params={"quantity": 0})

    assert response.status_code == 422


def test_create_summary_returns_serialized_summary(client, monkeypatch):
    summary_id = ObjectId()
    payload = _summary_payload()
    stored = {
        "summary_id": summary_id,
        "policy_id": ObjectId(payload["policy_id"]),
        "usecase": payload["usecase"],
        "summary": payload["summary"],
    }
    calls = []
    monkeypatch.setattr(
        summary_routes.summary_dao,
        "insert_summary",
        lambda summary: calls.append(summary) or summary_id,
    )
    monkeypatch.setattr(
        summary_routes.summary_dao,
        "get_summary_by_id",
        lambda requested_id: stored,
    )

    response = client.post("/summaries", json=payload)

    assert response.status_code == 200
    assert response.json() == {
        "summary_id": str(summary_id),
        "policy_id": payload["policy_id"],
        "usecase": payload["usecase"],
        "summary": payload["summary"],
    }
    assert calls[0].policy_id == ObjectId(payload["policy_id"])


def test_create_summary_returns_id_when_inserted_record_is_not_found(
    client, monkeypatch
):
    summary_id = ObjectId()
    monkeypatch.setattr(
        summary_routes.summary_dao,
        "insert_summary",
        lambda summary: summary_id,
    )
    monkeypatch.setattr(
        summary_routes.summary_dao, "get_summary_by_id", lambda requested_id: None
    )

    response = client.post("/summaries", json=_summary_payload())

    assert response.status_code == 200
    assert response.json() == {"_id": str(summary_id)}


def test_create_summary_rejects_invalid_body(client):
    response = client.post("/summaries", json={"policy_id": "invalid"})

    assert response.status_code == 422


def test_create_summary_returns_unprocessable_entity_for_dao_error(
    client, monkeypatch
):
    def insert_summary(summary):
        raise ValueError("invalid summary")

    monkeypatch.setattr(summary_routes.summary_dao, "insert_summary", insert_summary)

    response = client.post("/summaries", json=_summary_payload())

    assert response.status_code == 422
    assert response.json()["detail"] == "invalid summary"


def test_get_summary_by_usecase_and_policy_serializes_result(client, monkeypatch):
    summary_id = ObjectId()
    policy_id = ObjectId()
    calls = []

    def find_summary(usecase, requested_policy_id):
        calls.append((usecase, requested_policy_id))
        return {"summary_id": summary_id, "policy_id": policy_id}

    monkeypatch.setattr(
        summary_routes.summary_dao,
        "find_summaries_by_usecase_and_policy_id",
        find_summary,
    )

    response = client.get(f"/summaries/usecase/recycling/policy_id/{policy_id}")

    assert response.status_code == 200
    assert response.json() == {
        "summary_id": str(summary_id),
        "policy_id": str(policy_id),
    }
    assert calls == [("recycling", str(policy_id))]


def test_get_summary_by_usecase_and_policy_returns_unprocessable_entity(
    client, monkeypatch
):
    def find_summary(usecase, policy_id):
        raise ValueError("invalid policy ID")

    monkeypatch.setattr(
        summary_routes.summary_dao,
        "find_summaries_by_usecase_and_policy_id",
        find_summary,
    )

    response = client.get(
        f"/summaries/usecase/recycling/policy_id/{ObjectId()}"
    )

    assert response.status_code == 422


def test_get_summaries_by_policy_passes_pagination_and_serializes_results(
    client, monkeypatch
):
    policy_id = ObjectId()
    summary_id = ObjectId()
    calls = []

    def get_by_policy(requested_policy_id, quantity, page):
        calls.append((requested_policy_id, quantity, page))
        return [{"summary_id": summary_id, "policy_id": policy_id}]

    monkeypatch.setattr(
        summary_routes.summary_dao, "get_summaries_by_policy_id", get_by_policy
    )

    response = client.get(
        f"/summaries/by-policy/{policy_id}",
        params={"quantity": 3, "page": 4},
    )

    assert response.status_code == 200
    assert response.json() == [
        {"summary_id": str(summary_id), "policy_id": str(policy_id)}
    ]
    assert calls == [(str(policy_id), 3, 4)]


def test_get_summaries_by_policy_returns_bad_request_for_invalid_id(
    client, monkeypatch
):
    def get_by_policy(policy_id, quantity, page):
        raise InvalidId("invalid id")

    monkeypatch.setattr(
        summary_routes.summary_dao, "get_summaries_by_policy_id", get_by_policy
    )

    response = client.get("/summaries/by-policy/not-an-object-id")

    assert response.status_code == 400


def test_get_summary_returns_serialized_summary(client, monkeypatch):
    summary_id = ObjectId()
    policy_id = ObjectId()
    monkeypatch.setattr(
        summary_routes.summary_dao,
        "get_summary_by_id",
        lambda requested_id: {"summary_id": summary_id, "policy_id": policy_id},
    )

    response = client.get(f"/summaries/{summary_id}")

    assert response.status_code == 200
    assert response.json() == {
        "summary_id": str(summary_id),
        "policy_id": str(policy_id),
    }


def test_get_summary_returns_not_found(client, monkeypatch):
    monkeypatch.setattr(
        summary_routes.summary_dao, "get_summary_by_id", lambda requested_id: None
    )

    response = client.get(f"/summaries/{ObjectId()}")

    assert response.status_code == 404


def test_get_summary_returns_bad_request_for_invalid_id(client, monkeypatch):
    def get_summary(summary_id):
        raise InvalidId("invalid id")

    monkeypatch.setattr(summary_routes.summary_dao, "get_summary_by_id", get_summary)

    response = client.get("/summaries/not-an-object-id")

    assert response.status_code == 400


def test_update_summary_removes_id_and_returns_serialized_record(client, monkeypatch):
    summary_id = ObjectId()
    policy_id = ObjectId()
    get_summary = iter(({"summary_id": summary_id}, {
        "summary_id": summary_id,
        "policy_id": policy_id,
        "summary": "Updated",
    }))
    update_calls = []
    monkeypatch.setattr(
        summary_routes.summary_dao,
        "get_summary_by_id",
        lambda requested_id: next(get_summary),
    )
    monkeypatch.setattr(
        summary_routes.summary_dao,
        "update_summary",
        lambda requested_id, data: update_calls.append((requested_id, data)),
    )

    response = client.put(
        f"/summaries/{summary_id}",
        json={"_id": "ignored", "summary": "Updated"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "summary_id": str(summary_id),
        "policy_id": str(policy_id),
        "summary": "Updated",
    }
    assert update_calls == [(str(summary_id), {"summary": "Updated"})]


def test_update_summary_returns_not_found(client, monkeypatch):
    monkeypatch.setattr(
        summary_routes.summary_dao, "get_summary_by_id", lambda requested_id: None
    )

    response = client.put(f"/summaries/{ObjectId()}", json={"summary": "Updated"})

    assert response.status_code == 404


def test_update_summary_returns_bad_request_for_invalid_id(client, monkeypatch):
    def get_summary(summary_id):
        raise InvalidId("invalid id")

    monkeypatch.setattr(summary_routes.summary_dao, "get_summary_by_id", get_summary)

    response = client.put("/summaries/not-an-object-id", json={})

    assert response.status_code == 400


def test_update_summary_returns_unprocessable_entity_for_invalid_update(
    client, monkeypatch
):
    monkeypatch.setattr(
        summary_routes.summary_dao,
        "get_summary_by_id",
        lambda requested_id: {"summary_id": ObjectId()},
    )

    def update_summary(summary_id, update_data):
        raise ValueError("invalid summary")

    monkeypatch.setattr(summary_routes.summary_dao, "update_summary", update_summary)

    response = client.put(f"/summaries/{ObjectId()}", json={"summary": None})

    assert response.status_code == 422


def test_delete_summary_returns_no_content(client, monkeypatch):
    monkeypatch.setattr(
        summary_routes.summary_dao, "delete_summary", lambda summary_id: 1
    )

    response = client.delete(f"/summaries/{ObjectId()}")

    assert response.status_code == 204
    assert response.content == b""


def test_delete_summary_returns_not_found(client, monkeypatch):
    monkeypatch.setattr(
        summary_routes.summary_dao, "delete_summary", lambda summary_id: 0
    )

    response = client.delete(f"/summaries/{ObjectId()}")

    assert response.status_code == 404


def test_delete_summary_returns_bad_request_for_invalid_id(client, monkeypatch):
    def delete_summary(summary_id):
        raise InvalidId("invalid id")

    monkeypatch.setattr(summary_routes.summary_dao, "delete_summary", delete_summary)

    response = client.delete("/summaries/not-an-object-id")

    assert response.status_code == 400


def test_get_usecases_returns_usecases(client, monkeypatch):
    monkeypatch.setattr(
        summary_routes.summary_dao, "find_usecases", lambda: ["recycling", "safety"]
    )

    response = client.get("/summaries/usecase")

    assert response.status_code == 200
    assert response.json() == ["recycling", "safety"]


def test_get_usecases_returns_not_found_when_dao_returns_none(client, monkeypatch):
    monkeypatch.setattr(summary_routes.summary_dao, "find_usecases", lambda: None)

    response = client.get("/summaries/usecase")

    assert response.status_code == 404


def test_verify_usecase_returns_exists(client, monkeypatch):
    monkeypatch.setattr(
        summary_routes.summary_dao,
        "find_usecase_in_db",
        lambda usecase: {"usecase": usecase},
    )

    response = client.get("/summary/valid_usecase/recycling")

    assert response.status_code == 200
    assert response.json() == {"usecase": "recycling", "exists": True}


def test_verify_usecase_returns_not_found_when_missing(client, monkeypatch):
    monkeypatch.setattr(
        summary_routes.summary_dao, "find_usecase_in_db", lambda usecase: None
    )

    response = client.get("/summary/valid_usecase/recycling")

    assert response.status_code == 404


def test_verify_usecase_returns_bad_request_for_dao_type_error(client, monkeypatch):
    def find_usecase(usecase):
        raise TypeError("invalid usecase")

    monkeypatch.setattr(summary_routes.summary_dao, "find_usecase_in_db", find_usecase)

    response = client.get("/summary/valid_usecase/recycling")

    assert response.status_code == 400


def test_get_summaries_by_usecase_passes_pagination(client, monkeypatch):
    calls = []

    def find_summaries(usecase, quantity, page):
        calls.append((usecase, quantity, page))
        return [{"usecase": usecase}]

    monkeypatch.setattr(
        summary_routes.summary_dao, "find_summaries_by_usecase", find_summaries
    )

    response = client.get(
        "/summaries/by_usecase/recycling",
        params={"quantity": 2, "page": 5},
    )

    assert response.status_code == 200
    assert response.json() == [{"usecase": "recycling"}]
    assert calls == [("recycling", 2, 5)]


def test_get_summaries_by_usecase_returns_bad_request_for_dao_type_error(
    client, monkeypatch
):
    def find_summaries(usecase, quantity, page):
        raise TypeError("invalid request")

    monkeypatch.setattr(
        summary_routes.summary_dao, "find_summaries_by_usecase", find_summaries
    )

    response = client.get("/summaries/by_usecase/recycling")

    assert response.status_code == 400


def test_summary_openapi_schema_is_available(client):
    response = client.get("/openapi.json")

    assert response.status_code == 200
    summary_schema = response.json()["components"]["schemas"]["Summary"]
    assert summary_schema["properties"]["policy_id"]["type"] == "string"
