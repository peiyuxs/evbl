from fastapi import FastAPI
from api.policy_routes import policy_router

app = FastAPI()
app.include_router(policy_router)

