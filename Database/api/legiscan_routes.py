from os import environ

from Scripts.legiscan import QueryAndSendPoliciesToEVBL
from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Request
from summary_routes import get_summary, update_summary

load_dotenv(".env")

legiscan_router = APIRouter()

@legiscan_router.get("/legiscan/generate_policies")
async def generate_policies_endpoint(request: Request) -> dict[str, int]:
    """Generate policies from LegiScan API."""
    state = request.query_params.get("state")
    query = request.query_params.get("query")

    if not state or not query:
        return {"error": "Missing required query parameters: state and query"}

    # Call the main function from legiscan.py
    try:
        policies = QueryAndSendPoliciesToEVBL(state, query)
        return {"policies_generated": len(policies)}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))