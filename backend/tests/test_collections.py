from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.main import app
from app.models.source import Source
from app.routers.sources import _safe_get_db

test_engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
Base.metadata.create_all(bind=test_engine)


def _override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


def _seed_source(url: str, title: str) -> int:
    db = TestingSessionLocal()
    try:
        source = Source(title=title, url=url, content="Sample content.", source_type="webpage")
        db.add(source)
        db.commit()
        db.refresh(source)
        return source.id
    finally:
        db.close()


client = TestClient(app)


def test_collections_crud_and_source_assignment():
    app.dependency_overrides[_safe_get_db] = _override_get_db
    source_id = _seed_source("https://example.com/day6", "Day 6 Source")

    # Get single source
    s_res = client.get(f"/api/v1/sources/{source_id}")
    assert s_res.status_code == 200
    assert s_res.json()["title"] == "Day 6 Source"

    # Create collection
    create_res = client.post(
        "/api/v1/collections",
        json={"name": "AI Papers", "description": "Research papers"},
    )
    assert create_res.status_code == 201
    col_id = create_res.json()["id"]

    # Add source twice (should not duplicate)
    add1 = client.post(f"/api/v1/collections/{col_id}/sources/{source_id}")
    assert add1.status_code == 200
    assert add1.json()["source_count"] == 1
    add2 = client.post(f"/api/v1/collections/{col_id}/sources/{source_id}")
    assert add2.status_code == 200
    assert add2.json()["source_count"] == 1

    # Rename collection
    patch_res = client.patch(f"/api/v1/collections/{col_id}", json={"name": "ML Research"})
    assert patch_res.status_code == 200
    assert patch_res.json()["name"] == "ML Research"

    # Remove source from collection
    rm_res = client.delete(f"/api/v1/collections/{col_id}/sources/{source_id}")
    assert rm_res.status_code == 200
    assert rm_res.json()["source_count"] == 0

    # Delete collection and source
    assert client.delete(f"/api/v1/collections/{col_id}").status_code == 204
    assert client.delete(f"/api/v1/sources/{source_id}").status_code == 204
    assert client.get(f"/api/v1/sources/{source_id}").status_code == 404

    app.dependency_overrides.clear()
