from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import get_settings


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


_engine: Engine | None = None
_SessionLocal: sessionmaker | None = None


def get_engine() -> Engine | None:
    """Lazily initialize the SQLAlchemy engine when DATABASE_URL is configured."""
    global _engine, _SessionLocal
    settings = get_settings()
    if not settings.database_url:
        return None
    if _engine is None:
        _engine = create_engine(settings.database_url, pool_pre_ping=True)
        _SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=_engine)
    return _engine


def check_database_connection() -> dict[str, str | bool]:
    """Verify PostgreSQL connectivity and report clear status without crashing."""
    settings = get_settings()
    if not settings.database_url:
        return {
            "configured": False,
            "status": "not_configured",
            "detail": "DATABASE_URL is not set in backend/.env.",
        }

    engine = get_engine()
    if engine is None:
        return {
            "configured": False,
            "status": "not_configured",
            "detail": "Database engine could not be initialized.",
        }

    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {
            "configured": True,
            "status": "connected",
            "detail": "PostgreSQL connection successful.",
        }
    except Exception as exc:
        return {
            "configured": True,
            "status": "error",
            "detail": f"PostgreSQL connection failed: {type(exc).__name__}",
        }
