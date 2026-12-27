from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import check_database_connection

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="WebMind backend API — Your Personal Intelligence Layer for the Internet.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root() -> dict[str, str]:
    return {
        "service": settings.app_name,
        "status": "running",
        "health": "/api/health",
    }


@app.get("/api/health")
def health_check() -> dict[str, object]:
    db_status = check_database_connection()
    overall = "ok" if db_status["status"] == "connected" else "degraded"
    return {
        "status": overall,
        "service": settings.app_name,
        "environment": settings.app_env,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "database": db_status,
    }
