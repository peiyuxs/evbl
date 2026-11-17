from fastapi import FastAPI
from api.bookmark_routes import bookmark_router
from api.policy_routes import policy_router
from api.summary_routes import summary_router

app = FastAPI()
app.include_router(policy_router)
app.include_router(bookmark_router)
app.include_router(summary_router)

