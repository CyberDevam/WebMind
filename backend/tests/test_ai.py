from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.main import app
from app.models.source import Source
from app.routers.sources import _safe_get_db
from app.services.ai import (
    AIConfigurationError,
    AIProvider,
    AIRateLimitError,
    AIService,
    AITimeoutError,
    get_ai_service,
)

test_engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
Base.metadata.create_all(bind=test_engine)


class MockAIProvider(AIProvider):
    def __init__(self, error: Exception | None = None, grounded: bool = True) -> None:
        self._error = error
        self._grounded = grounded

    def generate_text(self, *, system_prompt: str, user_prompt: str, temperature: float = 0.2) -> str:
        if self._error:
            raise self._error
        return "Mock response"

    def generate_json(
        self, *, system_prompt: str, user_prompt: str, temperature: float = 0.2
    ) -> dict[str, Any]:
        if self._error:
            raise self._error
        if "key_takeaways" in system_prompt:
            return {
                "summary": "FastAPI is a Python web framework for building fast APIs.",
                "key_takeaways": ["Uses Python type hints", "Auto-generates OpenAPI docs", "High performance"],
                "main_topics": ["FastAPI", "Python APIs"],
            }
        if '"grounded"' in system_prompt:
            return {
                "answer": "Grounded answer from the article." if self._grounded else "The webpage does not cover that.",
                "grounded": self._grounded,
            }
        return {
            "explanation": "A clear explanation tailored to the requested level.",
            "example": "For example, @app.get('/items') defines a GET route.",
        }


def _override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


def _seed_source(url: str, content: str) -> int:
    db = TestingSessionLocal()
    try:
        source = Source(
            title="FastAPI Guide",
            url=url,
            content=content,
            source_type="webpage",
        )
        db.add(source)
        db.commit()
        db.refresh(source)
        return source.id
    finally:
        db.close()


client = TestClient(app)


def test_ai_summarize_and_chat_and_explain():
    app.dependency_overrides[_safe_get_db] = _override_get_db
    app.dependency_overrides[get_ai_service] = lambda: AIService(MockAIProvider())

    source_id = _seed_source(
        "https://example.com/fastapi-day3",
        "FastAPI uses Python type hints for validation and automatic OpenAPI docs.",
    )

    sum_res = client.post("/api/v1/ai/summarize", json={"source_id": source_id})
    assert sum_res.status_code == 200
    assert sum_res.json()["source_id"] == source_id
    assert len(sum_res.json()["key_takeaways"]) == 3
    assert len(sum_res.json()["main_topics"]) == 2

    chat_res = client.post(
        "/api/v1/ai/chat",
        json={
            "source_id": source_id,
            "message": "What does FastAPI use for validation?",
            "conversation_history": [{"role": "user", "content": "Hi"}],
        },
    )
    assert chat_res.status_code == 200
    assert chat_res.json()["grounded"] is True

    for level in ("beginner", "intermediate", "advanced"):
        exp_res = client.post(
            "/api/v1/ai/explain",
            json={
                "source_id": source_id,
                "selected_text": "Python type hints for validation",
                "explanation_level": level,
            },
        )
        assert exp_res.status_code == 200
        assert exp_res.json()["explanation"]
        assert exp_res.json()["example"]

    app.dependency_overrides.clear()


def test_ai_error_cases():
    app.dependency_overrides[_safe_get_db] = _override_get_db
    app.dependency_overrides[get_ai_service] = lambda: AIService(MockAIProvider())

    missing = client.post("/api/v1/ai/summarize", json={"source_id": 99999})
    assert missing.status_code == 404

    empty_id = _seed_source("https://example.com/empty-page", "   ")
    empty_res = client.post("/api/v1/ai/summarize", json={"source_id": empty_id})
    assert empty_res.status_code == 400

    valid_id = _seed_source("https://example.com/errors-page", "Some content here.")

    app.dependency_overrides[get_ai_service] = lambda: AIService(
        MockAIProvider(error=AIConfigurationError("GEMINI_API_KEY missing"))
    )
    assert client.post("/api/v1/ai/summarize", json={"source_id": valid_id}).status_code == 503

    app.dependency_overrides[get_ai_service] = lambda: AIService(
        MockAIProvider(error=AIRateLimitError("Rate limited"))
    )
    assert client.post("/api/v1/ai/summarize", json={"source_id": valid_id}).status_code == 429

    app.dependency_overrides[get_ai_service] = lambda: AIService(
        MockAIProvider(error=AITimeoutError("Timed out"))
    )
    assert client.post("/api/v1/ai/summarize", json={"source_id": valid_id}).status_code == 504

    app.dependency_overrides.clear()
