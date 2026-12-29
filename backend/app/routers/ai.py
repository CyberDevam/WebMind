from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.source import Source
from app.models.user import User
from app.routers.sources import _safe_get_db
from app.services.auth import require_user
from app.schemas.ai import (
    ChatRequest,
    ChatResponse,
    ExplainRequest,
    ExplainResponse,
    SummarizeRequest,
    SummarizeResponse,
)
from app.services.ai import (
    AIConfigurationError,
    AIProviderError,
    AIRateLimitError,
    AIService,
    AITimeoutError,
)
from app.services.ai.user_ai_service import get_user_ai_service
from app.services.rate_limit import check_ai_rate_limit

router = APIRouter(prefix="/api/v1/ai", tags=["ai"])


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


def _handle_ai_error(exc: Exception) -> HTTPException:
    if isinstance(exc, AIConfigurationError):
        return HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    if isinstance(exc, AIRateLimitError):
        return HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc))
    if isinstance(exc, AITimeoutError):
        return HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail=str(exc))
    return HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


@router.post("/summarize", response_model=SummarizeResponse, dependencies=[Depends(check_ai_rate_limit)])
def summarize_source(
    payload: SummarizeRequest,
    db: Session = Depends(_safe_get_db),
    ai_service: AIService = Depends(get_user_ai_service),
    current_user: User = Depends(require_user),
) -> SummarizeResponse:
    source = _get_source_or_404(payload.source_id, current_user.id, db)
    if not source.content or not source.content.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot summarize a source with empty content.",
        )

    try:
        result = ai_service.summarize(title=source.title, content=source.content)
    except AIProviderError as exc:
        raise _handle_ai_error(exc) from exc

    return SummarizeResponse(
        source_id=source.id,
        summary=result["summary"],
        key_takeaways=result["key_takeaways"],
        main_topics=result["main_topics"],
    )


@router.post("/chat", response_model=ChatResponse, dependencies=[Depends(check_ai_rate_limit)])
def chat_with_source(
    payload: ChatRequest,
    db: Session = Depends(_safe_get_db),
    ai_service: AIService = Depends(get_user_ai_service),
    current_user: User = Depends(require_user),
) -> ChatResponse:
    source = _get_source_or_404(payload.source_id, current_user.id, db)
    if not source.content or not source.content.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot chat with a source that has empty content.",
        )

    history = [msg.model_dump() for msg in payload.conversation_history]
    try:
        result = ai_service.chat(
            title=source.title,
            content=source.content,
            message=payload.message,
            conversation_history=history,
        )
    except AIProviderError as exc:
        raise _handle_ai_error(exc) from exc

    return ChatResponse(
        source_id=source.id,
        answer=result["answer"],
        grounded=result["grounded"],
    )


@router.post("/explain", response_model=ExplainResponse, dependencies=[Depends(check_ai_rate_limit)])
def explain_selected_text(
    payload: ExplainRequest,
    db: Session = Depends(_safe_get_db),
    ai_service: AIService = Depends(get_user_ai_service),
    current_user: User = Depends(require_user),
) -> ExplainResponse:
    source = _get_source_or_404(payload.source_id, current_user.id, db)
    try:
        result = ai_service.explain(
            title=source.title,
            selected_text=payload.selected_text,
            explanation_level=payload.explanation_level,
            context=source.content,
        )
    except AIProviderError as exc:
        raise _handle_ai_error(exc) from exc

    return ExplainResponse(
        explanation=result["explanation"],
        example=result["example"],
    )
