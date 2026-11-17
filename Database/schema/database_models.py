from typing import Annotated

from pydantic import BaseModel, BeforeValidator, ConfigDict, PlainSerializer
from bson import ObjectId


def _validate_object_id(value):
    if isinstance(value, ObjectId):
        return value
    return ObjectId(str(value))


PyObjectId = Annotated[
    ObjectId,
    BeforeValidator(_validate_object_id),
    PlainSerializer(lambda value: str(value), return_type=str),
]


class jurisdiction(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)

    level: str
    state: str
    county: str
    municipality: str


class identifiers(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)

    official_num: str
    bill_num: str
    regulation_num: str


class source(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)

    source_name: str
    source_type: str
    source_url: str


class Policy(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)

    policy_id: PyObjectId | None = None
    doc_type: str
    title: str
    description: str
    status: str
    effective_date: str
    enacted_date: str
    jurisdiction: jurisdiction
    identifiers: identifiers
    source: source


class Summary(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)

    summary_id: PyObjectId | None = None
    policy_id: PyObjectId
    case_id: PyObjectId
    summary: str


class Bookmark(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)

    bookmark_id: PyObjectId | None = None
    policy_id: PyObjectId
    user_id: PyObjectId