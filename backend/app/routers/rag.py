from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.source import Source
from app.models.user import User
from app.routers.ai import _handle_ai_error
from app.routers.ingestion import _map_embedding_error
from app.routers.sources import _safe_get_db
from app.schemas.rag import (
    RAGAskRequest,
    RAGAskResponse,
    RAGSearchRequest,
    RAGSearchResponse,
    RetrievalResult,
)
from app.services.ai import AIProviderError, AIService
from app.services.ai.user_ai_service import get_user_ai_service
from app.services.rate_limit import check_ai_rate_limit
from app.services.auth import require_user
from app.services.embeddings import EmbeddingError, EmbeddingService
from app.services.embeddings.embedding_service import get_user_embedding_service
from app.services.rag import RAGService
from app.services.retrieval import RetrievalService

router = APIRouter(prefix="/api/v1/rag", tags=["rag"])


def _resolve_owned_source_ids(
    db: Session, user_id: int, requested_ids: list[int] | None
) -> list[int]:
    owned_rows = db.execute(select(Source.id).where(Source.user_id == user_id)).scalars().all()
    owned = set(owned_rows)
    if requested_ids is not None:
        return [sid for sid in requested_ids if sid in owned]
    return list(owned)


@router.post("/search", response_model=RAGSearchResponse, dependencies=[Depends(check_ai_rate_limit)])
def semantic_search(
    payload: RAGSearchRequest,
    db: Session = Depends(_safe_get_db),
    embedding_service: EmbeddingService = Depends(get_user_embedding_service),
    current_user: User = Depends(require_user),
) -> RAGSearchResponse:
    """Return top-k semantically similar chunks across the authenticated user's sources."""
    allowed_ids = _resolve_owned_source_ids(db, current_user.id, payload.source_ids)
    if not allowed_ids:
        return RAGSearchResponse(query=payload.query.strip(), results=[])

    retrieval = RetrievalService(embedding_service)
    try:
        chunks = retrieval.search(
            db,
            payload.query,
            top_k=payload.top_k,
            source_ids=allowed_ids,
            min_score=payload.min_score,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except EmbeddingError as exc:
        raise _map_embedding_error(exc) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Search failed: {type(exc).__name__}: {str(exc).splitlines()[0][:240]}",
        ) from exc

    return RAGSearchResponse(
        query=payload.query.strip(),
        results=[
            RetrievalResult(
                chunk_id=c.chunk_id,
                source_id=c.source_id,
                content=c.content,
                source_title=c.source_title,
                source_url=c.source_url,
                chunk_index=c.chunk_index,
                score=c.score,
            )
            for c in chunks
        ],
    )


@router.post("/ask", response_model=RAGAskResponse, dependencies=[Depends(check_ai_rate_limit)])
def rag_ask(
    payload: RAGAskRequest,
    db: Session = Depends(_safe_get_db),
    embedding_service: EmbeddingService = Depends(get_user_embedding_service),
    ai_service: AIService = Depends(get_user_ai_service),
    current_user: User = Depends(require_user),
) -> RAGAskResponse:
    """Answer a question across the authenticated user's saved knowledge with citations."""
    allowed_ids = _resolve_owned_source_ids(db, current_user.id, payload.source_ids)
    if not allowed_ids:
        return RAGAskResponse(
            question=payload.question.strip(),
            answer="I couldn't find any saved sources in your library to answer that question.",
            citations=[],
            retrieved_chunks=0,
            grounded=False,
        )

    service = RAGService(RetrievalService(embedding_service), ai_service)
    try:
        result = service.ask(
            db,
            payload.question,
            top_k=payload.top_k,
            source_ids=allowed_ids,
            min_score=payload.min_score,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except EmbeddingError as exc:
        raise _map_embedding_error(exc) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Search failed: {type(exc).__name__}: {str(exc).splitlines()[0][:240]}",
        ) from exc
    except AIProviderError as exc:
        raise _handle_ai_error(exc) from exc

    return RAGAskResponse(**result)
