from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.main import app
from app.models.document_chunk import DocumentChunk
from app.models.source import Source
from app.routers.sources import _safe_get_db
from app.services.ai import AIProvider, AIService, get_ai_service
from app.services.embeddings import EmbeddingProvider, EmbeddingService, get_embedding_service
from app.services.retrieval import build_context

test_engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
Base.metadata.create_all(bind=test_engine)


class MockEmbeddingProvider(EmbeddingProvider):
    @property
    def model_name(self) -> str:
        return "mock-embedding-001"

    @property
    def dimensions(self) -> int:
        return 3

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        out: list[list[float]] = []
        for t in texts:
            lower = t.lower()
            if "transformer" in lower or "attention" in lower:
                out.append([1.0, 0.0, 0.0])
            elif "fastapi" in lower:
                out.append([0.0, 1.0, 0.0])
            else:
                out.append([0.0, 0.0, 1.0])
        return out


class MockAIProvider(AIProvider):
    def generate_text(self, *, system_prompt: str, user_prompt: str, temperature: float = 0.2) -> str:
        assert "SOURCE 1" in user_prompt
        return "Transformers use self-attention to weigh token relationships [1]."

    def generate_json(
        self, *, system_prompt: str, user_prompt: str, temperature: float = 0.2
    ) -> dict[str, Any]:
        return {}


def _override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


def _seed_source_and_chunk(url: str, title: str, content: str, vec: list[float]) -> int:
    db = TestingSessionLocal()
    try:
        source = Source(
            title=title,
            url=url,
            content=content,
            source_type="webpage",
            ingestion_status="completed",
            total_chunks=1,
        )
        db.add(source)
        db.commit()
        db.refresh(source)

        chunk = DocumentChunk(
            source_id=source.id,
            chunk_index=0,
            content=content,
            embedding=vec,
            token_count=20,
            chunk_metadata={"source_title": title, "source_url": url},
        )
        db.add(chunk)
        db.commit()
        return source.id
    finally:
        db.close()


client = TestClient(app)


def test_rag_search_and_ask_with_citations():
    app.dependency_overrides[_safe_get_db] = _override_get_db
    app.dependency_overrides[get_embedding_service] = lambda: EmbeddingService(MockEmbeddingProvider())
    app.dependency_overrides[get_ai_service] = lambda: AIService(MockAIProvider())

    _seed_source_and_chunk(
        "https://example.com/transformers",
        "Attention Is All You Need",
        "Transformers rely on self-attention mechanisms to process sequences in parallel.",
        [1.0, 0.0, 0.0],
    )
    _seed_source_and_chunk(
        "https://example.com/fastapi",
        "FastAPI Docs",
        "FastAPI is a modern web framework for building Python APIs.",
        [0.0, 1.0, 0.0],
    )

    search_res = client.post(
        "/api/v1/rag/search",
        json={"query": "How do transformers use attention?", "top_k": 2},
    )
    assert search_res.status_code == 200
    results = search_res.json()["results"]
    assert len(results) == 2
    assert results[0]["source_title"] == "Attention Is All You Need"
    assert results[0]["score"] == 1.0

    ask_res = client.post(
        "/api/v1/rag/ask",
        json={"question": "How do transformers use attention?", "top_k": 2},
    )
    assert ask_res.status_code == 200
    data = ask_res.json()
    assert data["grounded"] is True
    assert data["retrieved_chunks"] == 2
    assert "[1]" in data["answer"]
    assert len(data["citations"]) == 2
    assert data["citations"][0]["source_url"] == "https://example.com/transformers"

    # Validation: empty query -> 422
    assert client.post("/api/v1/rag/search", json={"query": ""}).status_code == 422

    # No results when min_score filters everything out
    empty_res = client.post(
        "/api/v1/rag/ask",
        json={"question": "unrelated", "top_k": 2, "min_score": 0.99},
    )
    # Only exact-match chunk [0,0,1] wouldn't exist yet -> returns grounded=False
    assert empty_res.status_code == 200
    assert empty_res.json()["grounded"] is False
    assert empty_res.json()["citations"] == []

    app.dependency_overrides.clear()


def test_context_builder_deduplicates():
    from app.services.retrieval.semantic_search import RetrievedChunk

    dup_a = RetrievedChunk(1, 1, "T1", "https://a.com", 0, "Same text", 0.9)
    dup_b = RetrievedChunk(2, 1, "T1", "https://a.com", 1, "Same text", 0.85)
    ctx, used = build_context([dup_a, dup_b])
    assert len(used) == 1
    assert "[SOURCE 1]" in ctx
    assert "[SOURCE 2]" not in ctx
