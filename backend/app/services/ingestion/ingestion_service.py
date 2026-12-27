import hashlib
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.document_chunk import DocumentChunk
from app.models.source import Source
from app.services.embeddings import EmbeddingError, EmbeddingService
from app.services.ingestion.chunker import chunk_text
from app.services.ingestion.text_cleaner import clean_text


def _compute_content_hash(cleaned_text: str, model: str, dimensions: int, chunk_size: int, overlap: int) -> str:
    payload = f"{model}|{dimensions}|{chunk_size}|{overlap}|{cleaned_text}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def ingest_source(
    db: Session,
    source: Source,
    embedding_service: EmbeddingService,
    *,
    force: bool = False,
) -> dict[str, Any]:
    """Clean, chunk, embed, and atomically store vectors for a saved Source."""
    settings = get_settings()
    cleaned = clean_text(source.content)
    if not cleaned:
        source.ingestion_status = "failed"
        source.ingestion_error = "Source content is empty after cleaning."
        db.commit()
        raise ValueError("Source content is empty after cleaning.")

    content_hash = _compute_content_hash(
        cleaned,
        embedding_service.model_name,
        embedding_service.dimensions,
        settings.chunk_size_tokens,
        settings.chunk_overlap_tokens,
    )

    # Skip unnecessary embedding API calls if nothing changed.
    if (
        not force
        and source.ingestion_status == "completed"
        and source.content_hash == content_hash
        and source.total_chunks > 0
    ):
        return {
            "source_id": source.id,
            "status": "completed",
            "total_chunks": source.total_chunks,
            "total_tokens": source.total_tokens,
            "embedding_model": source.embedding_model or embedding_service.model_name,
            "embedding_dimensions": source.embedding_dimensions or embedding_service.dimensions,
            "skipped": True,
        }

    base_metadata = {
        "source_title": source.title,
        "source_url": source.url,
        "source_type": source.source_type,
        "captured_at": source.captured_at.isoformat() if source.captured_at else None,
    }
    chunks = chunk_text(
        cleaned,
        chunk_size_tokens=settings.chunk_size_tokens,
        chunk_overlap_tokens=settings.chunk_overlap_tokens,
        base_metadata=base_metadata,
    )
    if not chunks:
        source.ingestion_status = "failed"
        source.ingestion_error = "No chunks could be generated from source content."
        db.commit()
        raise ValueError("No chunks could be generated from source content.")

    source.ingestion_status = "processing"
    source.ingestion_error = None
    db.commit()

    # Generate embeddings BEFORE touching existing chunks so failures never drop valid data.
    try:
        vectors = embedding_service.embed_texts([chunk.content for chunk in chunks])
    except EmbeddingError as exc:
        source.ingestion_status = "failed"
        source.ingestion_error = str(exc)
        db.commit()
        raise

    total_tokens = sum(chunk.token_count for chunk in chunks)
    try:
        db.execute(delete(DocumentChunk).where(DocumentChunk.source_id == source.id))
        db.add_all(
            [
                DocumentChunk(
                    source_id=source.id,
                    chunk_index=chunk.chunk_index,
                    content=chunk.content,
                    embedding=vec,
                    token_count=chunk.token_count,
                    chunk_metadata=chunk.metadata,
                )
                for chunk, vec in zip(chunks, vectors, strict=True)
            ]
        )
        source.ingestion_status = "completed"
        source.ingestion_error = None
        source.content_hash = content_hash
        source.embedding_model = embedding_service.model_name
        source.embedding_dimensions = embedding_service.dimensions
        source.total_chunks = len(chunks)
        source.total_tokens = total_tokens
        source.ingested_at = datetime.now(timezone.utc)
        db.commit()
    except Exception as exc:
        db.rollback()
        source.ingestion_status = "failed"
        detail = str(getattr(exc, "orig", exc)).splitlines()[0][:240]
        source.ingestion_error = f"Database write failed: {type(exc).__name__} ({detail})"
        db.commit()
        raise

    return {
        "source_id": source.id,
        "status": "completed",
        "total_chunks": len(chunks),
        "total_tokens": total_tokens,
        "embedding_model": embedding_service.model_name,
        "embedding_dimensions": embedding_service.dimensions,
        "skipped": False,
    }
