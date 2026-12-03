from fastapi import FastAPI
from api.bookmark_routes import bookmark_router
from api.policy_routes import policy_router
from api.summary_routes import summary_router
from api.admin_routes import admin_router
from api.user_routes import user_router
from api.gemini_routes import gemini_router
from api.legiscan_routes import legiscan_router

app = FastAPI()
app.include_router(policy_router, tags=["Policy Routes"])
app.include_router(bookmark_router, tags=["Bookmark Routes"])
app.include_router(summary_router, tags=["Summary Routes"])
app.include_router(admin_router, tags=["Admin Routes"])
app.include_router(user_router, tags=["User Routes"])
app.include_router(gemini_router, tags=["Gemini Routes"])
app.include_router(legiscan_router, tags=["Legiscan Routes"])
app.include_router(gemini_router, tags=["Gemini Routes"])
app.include_router(legiscan_router, tags=["Legiscan Routes"])