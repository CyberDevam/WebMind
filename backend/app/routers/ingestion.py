from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.document_chunk import DocumentChunk
from app.models.source import Source
from app.models.user import User
from app.routers.sources import _safe_get_db
from app.services.auth import require_user
from app.schemas.ingestion import IngestionResponse, IngestionStatusResponse
from app.services.embeddings import (
    EmbeddingConfigError,
    EmbeddingError,
    EmbeddingRateLimitError,
    EmbeddingService,
    EmbeddingTimeoutError,
)
from app.services.embeddings.embedding_service import get_user_embedding_service
from app.services.ingestion import ingest_source

router = APIRouter(prefix="/api/v1/ingestion", tags=["ingestion"])


def _get_source_or_404(source_id: int, user_id: int, db: Session) -> Source:
    source = db.execute(
        select(Source).where(Source.id == source_id, Source.user_id == user_id)
    ).scalar_one_or_none()
    if source is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Source with ID {source_id} was not found.",
        )
    return source


def _map_embedding_error(exc: EmbeddingError) -> HTTPException:
    if isinstance(exc, EmbeddingConfigError):
        return HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    if isinstance(exc, EmbeddingRateLimitError):
        return HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc))
    if isinstance(exc, EmbeddingTimeoutError):
        return HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail=str(exc))
    return HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


@router.post("/{source_id}", response_model=IngestionResponse)
def run_ingestion(
    source_id: int,
    force: bool = Query(default=False, description="Force reprocessing even if unchanged."),
    db: Session = Depends(_safe_get_db),
    embedding_service: EmbeddingService = Depends(get_user_embedding_service),
    current_user: User = Depends(require_user),
) -> IngestionResponse:
    """Clean, chunk, embed, and store vectors for a saved source."""
    source = _get_source_or_404(source_id, current_user.id, db)
    try:
        result = ingest_source(db, source, embedding_service, force=force)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except EmbeddingError as exc:
        raise _map_embedding_error(exc) from exc
    return IngestionResponse(**result)


@router.get("/{source_id}/status", response_model=IngestionStatusResponse)
def get_ingestion_status(
    source_id: int,
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> IngestionStatusResponse:
    """Return ingestion status and chunk count for a saved source."""
    source = _get_source_or_404(source_id, current_user.id, db)
    stored_chunks = db.execute(
        select(func.count(DocumentChunk.id)).where(DocumentChunk.source_id == source.id)
    ).scalar_one()
    return IngestionStatusResponse(
        source_id=source.id,
        status=source.ingestion_status,
        total_chunks=source.total_chunks,
        processed_chunks=stored_chunks,
        total_tokens=source.total_tokens,
        embedding_model=source.embedding_model,
        embedding_dimensions=source.embedding_dimensions,
        error_message=source.ingestion_error,
    )
