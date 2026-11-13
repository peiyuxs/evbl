from pydantic import BaseModel, Field
from bson import ObjectId

class jurisdiction(BaseModel):
    level: str
    state: str
    county: str
    municipality: str

class identifiers(BaseModel):
    official_num: str
    bill_num: str
    regulation_num: str

class source(BaseModel):
    source_name: str
    source_type: str
    source_url: str

class Policy(BaseModel):
    policy_id: ObjectId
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
    summary_id: ObjectId
    policy_id: ObjectId
    case_id: ObjectId
    summary: str

class Bookmark(BaseModel):
    bookmark_id: ObjectId
    policy_id: ObjectId
    user_id: ObjectId