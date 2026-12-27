from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.main import app
from app.models.document_chunk import DocumentChunk
from app.models.source import Source
from app.routers.sources import _safe_get_db
from app.services.embeddings import (
    EmbeddingConfigError,
    EmbeddingProvider,
    EmbeddingRateLimitError,
    EmbeddingService,
    EmbeddingTimeoutError,
    get_embedding_service,
)
from app.services.ingestion import chunk_text, clean_text

test_engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
Base.metadata.create_all(bind=test_engine)


class MockEmbeddingProvider(EmbeddingProvider):
    def __init__(self, dims: int = 768, error: Exception | None = None) -> None:
        self._dims = dims
        self._error = error
        self.calls = 0

    @property
    def model_name(self) -> str:
        return "mock-embedding-001"

    @property
    def dimensions(self) -> int:
        return self._dims

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        self.calls += 1
        if self._error:
            raise self._error
        return [[0.1] * self._dims for _ in texts]


def _override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


def _seed_source(url: str, content: str) -> int:
    db = TestingSessionLocal()
    try:
        source = Source(title="Docs Page", url=url, content=content, source_type="webpage")
        db.add(source)
        db.commit()
        db.refresh(source)
        return source.id
    finally:
        db.close()


client = TestClient(app)


def test_clean_text_preserves_code_and_normalizes_whitespace():
    raw = "Heading   line\r\n\r\n\r\n\r\nParagraph\u00a0with\u200b spaces.\n\n```python\ndef foo():\n    return 1\n```"
    cleaned = clean_text(raw)
    assert "Heading line" in cleaned
    assert "Paragraph with spaces." in cleaned
    assert "    return 1" in cleaned
    assert "\n\n\n" not in cleaned
    assert clean_text("   \n\t  ") == ""


def test_chunk_text_short_long_and_overlap():
    assert chunk_text("") == []

    short_chunks = chunk_text("Short technical note.", chunk_size_tokens=800, chunk_overlap_tokens=120)
    assert len(short_chunks) == 1
    assert short_chunks[0].chunk_index == 0

    long_text = "\n\n".join(
        [f"Section {i}: FastAPI uses Python type hints for validation and OpenAPI docs." for i in range(40)]
    )
    chunks = chunk_text(
        long_text,
        chunk_size_tokens=120,
        chunk_overlap_tokens=30,
        base_metadata={"source_title": "Docs"},
    )
    assert len(chunks) > 1
    assert [c.chunk_index for c in chunks] == list(range(len(chunks)))
    assert all(c.metadata["source_title"] == "Docs" for c in chunks)


def test_ingestion_pipeline_skip_duplicate_and_reprocess():
    provider = MockEmbeddingProvider()
    app.dependency_overrides[_safe_get_db] = _override_get_db
    app.dependency_overrides[get_embedding_service] = lambda: EmbeddingService(provider)

    source_id = _seed_source(
        "https://example.com/day4-docs",
        "FastAPI documentation.\n\n" + ("Async endpoints scale nicely.\n\n" * 5),
    )

    first = client.post(f"/api/v1/ingestion/{source_id}")
    assert first.status_code == 200
    data = first.json()
    assert data["status"] == "completed"
    assert data["total_chunks"] >= 1
    assert data["embedding_dimensions"] == 768
    assert data["skipped"] is False
    assert provider.calls == 1

    # Second call with unchanged content should skip embedding call.
    second = client.post(f"/api/v1/ingestion/{source_id}")
    assert second.status_code == 200
    assert second.json()["skipped"] is True
    assert provider.calls == 1

    # Force reprocessing replaces chunks without duplicating rows.
    forced = client.post(f"/api/v1/ingestion/{source_id}?force=true")
    assert forced.status_code == 200
    assert forced.json()["skipped"] is False
    assert provider.calls == 2

    status_res = client.get(f"/api/v1/ingestion/{source_id}/status")
    assert status_res.status_code == 200
    assert status_res.json()["status"] == "completed"
    assert status_res.json()["processed_chunks"] == data["total_chunks"]

    db = TestingSessionLocal()
    try:
        rows = db.execute(select(DocumentChunk).where(DocumentChunk.source_id == source_id)).scalars().all()
        assert len(rows) == data["total_chunks"]
    finally:
        db.close()

    app.dependency_overrides.clear()


def test_ingestion_error_handling():
    app.dependency_overrides[_safe_get_db] = _override_get_db
    app.dependency_overrides[get_embedding_service] = lambda: EmbeddingService(MockEmbeddingProvider())

    assert client.post("/api/v1/ingestion/99999").status_code == 404

    empty_id = _seed_source("https://example.com/day4-empty", "   \n  ")
    assert client.post(f"/api/v1/ingestion/{empty_id}").status_code == 400

    valid_id = _seed_source("https://example.com/day4-err", "Some valid documentation text.")

    app.dependency_overrides[get_embedding_service] = lambda: EmbeddingService(
        MockEmbeddingProvider(error=EmbeddingConfigError("GEMINI_API_KEY missing"))
    )
    assert client.post(f"/api/v1/ingestion/{valid_id}").status_code == 503

    app.dependency_overrides[get_embedding_service] = lambda: EmbeddingService(
        MockEmbeddingProvider(error=EmbeddingRateLimitError("Rate limited"))
    )
    assert client.post(f"/api/v1/ingestion/{valid_id}").status_code == 429

    app.dependency_overrides[get_embedding_service] = lambda: EmbeddingService(
        MockEmbeddingProvider(error=EmbeddingTimeoutError("Timed out"))
    )
    assert client.post(f"/api/v1/ingestion/{valid_id}").status_code == 504

    app.dependency_overrides.clear()
