from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.main import app
from app.routers.sources import _safe_get_db

test_engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
Base.metadata.create_all(bind=test_engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[_safe_get_db] = override_get_db
client = TestClient(app)


def test_create_source_and_duplicate_conflict():
    app.dependency_overrides[_safe_get_db] = override_get_db
    payload = {
        "title": "FastAPI Documentation",
        "url": "https://fastapi.tiangolo.com/",
        "content": "FastAPI is a modern, fast web framework for building APIs with Python.",
        "description": "FastAPI framework docs",
        "source_type": "webpage",
    }

    first = client.post("/api/v1/sources", json=payload)
    assert first.status_code == 201
    data = first.json()
    assert data["id"] > 0
    assert data["title"] == payload["title"]
    assert data["url"] == payload["url"]
    assert data["source_type"] == "webpage"

    duplicate = client.post("/api/v1/sources", json=payload)
    assert duplicate.status_code == 409
    dup_detail = duplicate.json()["detail"]
    assert dup_detail["existing_source_id"] == data["id"]


def test_list_sources():
    app.dependency_overrides[_safe_get_db] = override_get_db
    response = client.get("/api/v1/sources")
    assert response.status_code == 200
    items = response.json()
    assert len(items) >= 1
    assert items[0]["url"] == "https://fastapi.tiangolo.com/"


def test_create_source_validation_error():
    response = client.post(
        "/api/v1/sources",
        json={
            "title": "",
            "url": "not-a-valid-url",
            "content": "",
            "source_type": "webpage",
        },
    )
    assert response.status_code == 422
