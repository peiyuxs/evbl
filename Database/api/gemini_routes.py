from os import environ

from Scripts.gemini import ChatGPT, convert_policy, upload_summary, generate_summaries
from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Request
from .summary_routes import get_summary, update_summary

load_dotenv(".env")

gemini_router = APIRouter()

@gemini_router.post("/gemini/convert_policy")
async def convert_policy_endpoint(request: Request) -> dict[str, bool]:
    """Convert a policy to a summary using Gemini API."""
    policy_id = request.query_params.get("policy_id")
    usecase = request.query_params.get("usecase")

    if not policy_id or not usecase:
        return {"error": "Missing required query parameters: policy_id and usecase"}

    # Call the convert_policy function from gemini.py

    try:
        summary = convert_policy(policy_id, usecase)
        response = upload_summary(summary)
        return summary
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@gemini_router.post("/gemini/generate_summaries")
async def generate_summaries_endpoint(request: Request) -> dict[str, int]:
    """Generate summaries for all policies using Gemini API."""
    usecase = request.query_params.get("usecase")

    if not usecase:
        return {"error": "Missing required query parameter: usecase"}

    # Call the generate_summaries function from gemini.py
    try:
        uploaded, errors = generate_summaries(usecase)

        return {"uploaded": uploaded, "errors": errors}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@gemini_router.put("/gemini/update_summary")
async def update_summary_endpoint(request: Request) -> dict[str, bool]:
    """Update a summary using Gemini API."""
    summary_id = request.query_params.get("summary_id")

    if not summary_id:
        return {"error": "Missing required query parameter: summary_id"}

    summary = get_summary(summary_id)
    policy_id = summary.get("policy_id")
    new_summary = convert_policy(policy_id, summary.get("usecase"))

    # Call the update_summary function from gemini.py
    try:
        updated_summary = update_summary(summary_id, new_summary)
        return updated_summary
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@gemini_router.get("/gemini/list_models")
async def list_models_endpoint(request: Request) -> dict[str, list[str]]:
    """List available Gemini models."""
    try:
        models = ChatGPT.client.models.list()
        return {"models": [model.name for model in models]}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))