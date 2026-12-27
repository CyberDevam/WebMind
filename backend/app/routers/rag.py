from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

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
from app.services.ai import AIProviderError, AIService, get_ai_service
from app.services.embeddings import EmbeddingError, EmbeddingService, get_embedding_service
from app.services.rag import RAGService
from app.services.retrieval import RetrievalService

router = APIRouter(prefix="/api/v1/rag", tags=["rag"])


@router.post("/search", response_model=RAGSearchResponse)
def semantic_search(
    payload: RAGSearchRequest,
    db: Session = Depends(_safe_get_db),
    embedding_service: EmbeddingService = Depends(get_embedding_service),
) -> RAGSearchResponse:
    """Return top-k semantically similar chunks across saved sources."""
    retrieval = RetrievalService(embedding_service)
    try:
        chunks = retrieval.search(
            db,
            payload.query,
            top_k=payload.top_k,
            source_ids=payload.source_ids,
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


@router.post("/ask", response_model=RAGAskResponse)
def rag_ask(
    payload: RAGAskRequest,
    db: Session = Depends(_safe_get_db),
    embedding_service: EmbeddingService = Depends(get_embedding_service),
    ai_service: AIService = Depends(get_ai_service),
) -> RAGAskResponse:
    """Answer a question across all saved knowledge with source citations."""
    service = RAGService(RetrievalService(embedding_service), ai_service)
    try:
        result = service.ask(
            db,
            payload.question,
            top_k=payload.top_k,
            source_ids=payload.source_ids,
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
