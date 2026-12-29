from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import get_settings
from app.database import Base
from app.main import app
from app.models.ai_provider_config import AIProviderConfig
from app.routers.sources import _safe_get_db
from app.services.crypto import decrypt_api_key, encrypt_api_key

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


def _register(client: TestClient, email: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": email.split("@")[0]},
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_byok_crud_encryption_and_isolation(monkeypatch):
    monkeypatch.setenv("BYOK_ENCRYPTION_KEY", "test-master-encryption-secret-key-2026")
    get_settings.cache_clear()
    app.dependency_overrides[_safe_get_db] = _override_get_db

    # Unit check encryption round-trip
    raw_secret = "AIzaSyTestSecretKey12345"
    encrypted = encrypt_api_key(raw_secret)
    assert raw_secret not in encrypted
    assert decrypt_api_key(encrypted) == raw_secret

    client_a = TestClient(app)
    client_b = TestClient(app)

    # Unauthenticated access rejected
    assert client_a.get("/api/v1/ai-providers").status_code == 401

    headers_a = _register(client_a, "byok_a@example.com")
    headers_b = _register(client_b, "byok_b@example.com")

    # Custom provider without base_url rejected
    bad_custom = client_a.post(
        "/api/v1/ai-providers",
        headers=headers_a,
        json={
            "provider": "custom",
            "label": "Bad Custom",
            "model": "gpt-4o-mini",
            "api_key": "sk-test-123456",
        },
    )
    assert bad_custom.status_code == 400

    # User A creates Gemini config
    created = client_a.post(
        "/api/v1/ai-providers",
        headers=headers_a,
        json={
            "provider": "gemini",
            "label": "Alice Gemini",
            "model": "gemini-2.5-flash",
            "api_key": raw_secret,
            "is_active": True,
        },
    )
    assert created.status_code == 201
    body = created.json()
    provider_id = body["id"]
    assert raw_secret not in str(body)
    assert body["key_hint"] == "••••••••2345"
    assert body["is_active"] is True

    # Confirm DB stores ciphertext, not plaintext
    with TestingSessionLocal() as db:
        row = db.execute(
            select(AIProviderConfig).where(AIProviderConfig.id == provider_id)
        ).scalar_one()
        assert raw_secret not in row.encrypted_api_key
        assert decrypt_api_key(row.encrypted_api_key) == raw_secret

    # User B cannot view, update, activate, or delete User A's provider
    assert client_b.get("/api/v1/ai-providers", headers=headers_b).json() == []
    assert (
        client_b.patch(
            f"/api/v1/ai-providers/{provider_id}",
            headers=headers_b,
            json={"label": "Hacked"},
        ).status_code
        == 404
    )
    assert (
        client_b.post(f"/api/v1/ai-providers/{provider_id}/activate", headers=headers_b).status_code
        == 404
    )
    assert client_b.delete(f"/api/v1/ai-providers/{provider_id}", headers=headers_b).status_code == 404

    # User A can update and delete
    updated = client_a.patch(
        f"/api/v1/ai-providers/{provider_id}",
        headers=headers_a,
        json={"label": "Alice Gemini Updated"},
    )
    assert updated.status_code == 200
    assert updated.json()["label"] == "Alice Gemini Updated"

    deleted = client_a.delete(f"/api/v1/ai-providers/{provider_id}", headers=headers_a)
    assert deleted.status_code == 204

    app.dependency_overrides.clear()
    get_settings.cache_clear()
