from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import get_settings
from app.database import Base
from app.main import app
from app.routers.sources import _safe_get_db
from app.services.ai.gemini_provider import GeminiProvider
from app.services.ai.groq_provider import GroqProvider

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


def test_byok_routing_per_user_and_no_fallback(monkeypatch):
    monkeypatch.setenv("BYOK_ENCRYPTION_KEY", "routing-test-secret-key-2026")
    get_settings.cache_clear()
    app.dependency_overrides[_safe_get_db] = _override_get_db

    called_providers: list[str] = []

    def fake_gemini_json(self, *, system_prompt, user_prompt, temperature=0.2):
        called_providers.append("gemini")
        return {"summary": "Gemini summary", "key_takeaways": ["one"], "main_topics": ["ai"]}

    def fake_groq_json(self, *, system_prompt, user_prompt, temperature=0.2):
        called_providers.append("groq")
        return {"summary": "Groq summary", "key_takeaways": ["two"], "main_topics": ["llm"]}

    monkeypatch.setattr(GeminiProvider, "generate_json", fake_gemini_json)
    monkeypatch.setattr(GroqProvider, "generate_json", fake_groq_json)

    client_a = TestClient(app)
    client_b = TestClient(app)
    headers_a = _register(client_a, "route_a@example.com")
    headers_b = _register(client_b, "route_b@example.com")

    src_a = client_a.post(
        "/api/v1/sources",
        headers=headers_a,
        json={"title": "A Doc", "url": "https://example.com/a", "content": "Hello A", "source_type": "webpage"},
    ).json()["id"]
    src_b = client_b.post(
        "/api/v1/sources",
        headers=headers_b,
        json={"title": "B Doc", "url": "https://example.com/b", "content": "Hello B", "source_type": "webpage"},
    ).json()["id"]

    # No active provider -> 503 setup required (no env fallback)
    missing = client_a.post("/api/v1/ai/summarize", headers=headers_a, json={"source_id": src_a})
    assert missing.status_code == 503
    assert missing.json()["detail"]["code"] == "ai_provider_required"

    # User A activates Gemini
    p_a = client_a.post(
        "/api/v1/ai-providers",
        headers=headers_a,
        json={"provider": "gemini", "label": "A Gem", "model": "gemini-2.5-flash", "api_key": "AIzaKeyA1234", "is_active": True},
    )
    assert p_a.status_code == 201

    # User B activates Groq
    p_b = client_b.post(
        "/api/v1/ai-providers",
        headers=headers_b,
        json={"provider": "groq", "label": "B Groq", "model": "openai/gpt-oss-20b", "api_key": "gsk_KeyB5678", "is_active": True},
    )
    assert p_b.status_code == 201

    res_a = client_a.post("/api/v1/ai/summarize", headers=headers_a, json={"source_id": src_a})
    assert res_a.status_code == 200
    assert res_a.json()["summary"] == "Gemini summary"

    res_b = client_b.post("/api/v1/ai/summarize", headers=headers_b, json={"source_id": src_b})
    assert res_b.status_code == 200
    assert res_b.json()["summary"] == "Groq summary"

    assert called_providers == ["gemini", "groq"]

    # Deleting active provider immediately returns 503 again
    client_a.delete(f"/api/v1/ai-providers/{p_a.json()['id']}", headers=headers_a)
    after_delete = client_a.post("/api/v1/ai/summarize", headers=headers_a, json={"source_id": src_a})
    assert after_delete.status_code == 503

    app.dependency_overrides.clear()
    get_settings.cache_clear()
