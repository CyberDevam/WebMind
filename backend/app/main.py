from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import get_settings
from app.database import Base, check_database_connection, get_engine
from app.models import Collection, DocumentChunk, Source, User  # noqa: F401
from app.routers.ai import router as ai_router
from app.routers.auth import router as auth_router
from app.routers.collections import router as collections_router
from app.routers.ingestion import router as ingestion_router
from app.routers.rag import router as rag_router
from app.routers.sources import router as sources_router

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    engine = get_engine()
    if engine is not None:
        try:
            with engine.connect() as conn:
                if engine.dialect.name == "postgresql":
                    conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
                    conn.execute(
                        text(
                            """
                            ALTER TABLE IF EXISTS sources
                              ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                              ADD COLUMN IF NOT EXISTS ingestion_status VARCHAR(32) NOT NULL DEFAULT 'pending',
                              ADD COLUMN IF NOT EXISTS ingestion_error TEXT,
                              ADD COLUMN IF NOT EXISTS content_hash VARCHAR(64),
                              ADD COLUMN IF NOT EXISTS embedding_model VARCHAR(128),
                              ADD COLUMN IF NOT EXISTS embedding_dimensions INTEGER,
                              ADD COLUMN IF NOT EXISTS total_chunks INTEGER NOT NULL DEFAULT 0,
                              ADD COLUMN IF NOT EXISTS total_tokens INTEGER NOT NULL DEFAULT 0,
                              ADD COLUMN IF NOT EXISTS ingested_at TIMESTAMPTZ
                            """
                        )
                    )
                    conn.execute(
                        text(
                            """
                            ALTER TABLE IF EXISTS collections
                              ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE
                            """
                        )
                    )
                    conn.execute(
                        text(
                            """
                            DO $$
                            BEGIN
                              IF EXISTS (
                                SELECT 1 FROM information_schema.columns
                                WHERE table_name = 'document_chunks'
                                  AND column_name = 'embedding'
                                  AND data_type = 'json'
                              ) THEN
                                DROP TABLE document_chunks;
                              END IF;
                            END $$;
                            """
                        )
                    )
                    conn.commit()
            Base.metadata.create_all(bind=engine)
        except Exception:
            # Keep API running even if the DB is temporarily unreachable at startup.
            pass
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.2.0",
    description="WebMind backend API — Your Personal Intelligence Layer for the Internet.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=r"^chrome-extension://.*$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(sources_router)
app.include_router(collections_router)
app.include_router(ai_router)
app.include_router(ingestion_router)
app.include_router(rag_router)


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
