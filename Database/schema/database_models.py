from typing import Annotated

from bson.errors import InvalidId
from pydantic import BaseModel, BeforeValidator, ConfigDict, PlainSerializer, WithJsonSchema
from bson import ObjectId


def _validate_object_id(value):
    if isinstance(value, ObjectId):
        return value
    try:
        return ObjectId(str(value))
    except InvalidId as exc:
        raise ValueError("Invalid ObjectId") from exc


PyObjectId = Annotated[
    ObjectId,
    BeforeValidator(_validate_object_id),
    PlainSerializer(lambda value: str(value), return_type=str),
    WithJsonSchema({"type": "string"}),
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

class Data(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)

    text: str | None = None
    mime: str


class Policy(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)

    policy_id: PyObjectId | None = None
    doc_type: str
    title: str
    description: str
    status: str
    last_action_date: str
    effective_date: str
    enacted_date: str
    jurisdiction: jurisdiction
    identifiers: identifiers
    source: source
    data: Data | None = None
    approved: bool | None = None


class Summary(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)

    summary_id: PyObjectId | None = None
    policy_id: PyObjectId
    usecase: str
    summary: str
    approved: bool | None = None



class Bookmark(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)

    bookmark_id: PyObjectId | None = None
    policy_id: PyObjectId
    user_id: PyObjectId


class Updates(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)

    update_id: PyObjectId | None = None
    user_id: PyObjectId
    update_title: str
    update_text: str
    update_date: str