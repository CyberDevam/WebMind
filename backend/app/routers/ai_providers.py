import time
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.ai_provider_config import AIProviderConfig
from app.models.user import User
from app.routers.sources import _safe_get_db
from app.schemas.ai_provider import (
    AIProviderCreate,
    AIProviderResponse,
    AIProviderTestResponse,
    AIProviderUpdate,
    AISelectionModePayload,
)
from app.services.ai.ai_provider import AIProvider, AIProviderError
from app.services.ai.custom_openai_provider import CustomOpenAIProvider
from app.services.ai.gemini_provider import GeminiProvider
from app.services.ai.groq_provider import GroqProvider
from app.services.ai.openrouter_provider import OpenRouterProvider
from app.services.auth import require_user
from app.services.crypto import (
    EncryptionError,
    decrypt_api_key,
    encrypt_api_key,
    mask_api_key,
)

router = APIRouter(prefix="/api/v1/ai-providers", tags=["ai-providers"])


def _get_user_provider_or_404(
    provider_id: int, user_id: int, db: Session
) -> AIProviderConfig:
    cfg = db.execute(
        select(AIProviderConfig).where(
            AIProviderConfig.id == provider_id,
            AIProviderConfig.user_id == user_id,
        )
    ).scalar_one_or_none()
    if cfg is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"AI provider configuration {provider_id} was not found.",
        )
    return cfg


def _build_adapter(cfg: AIProviderConfig, api_key: str) -> AIProvider:
    if cfg.provider == "gemini":
        return GeminiProvider(api_key=api_key, model=cfg.model, timeout_seconds=20.0)
    if cfg.provider == "groq":
        return GroqProvider(api_key=api_key, model=cfg.model, timeout_seconds=20.0)
    if cfg.provider == "openrouter":
        return OpenRouterProvider(api_key=api_key, model=cfg.model, timeout_seconds=20.0)
    if cfg.provider == "custom":
        if not cfg.base_url:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Custom OpenAI-compatible provider requires base_url.",
            )
        return CustomOpenAIProvider(
            api_key=api_key, base_url=cfg.base_url, model=cfg.model, timeout_seconds=20.0
        )
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"Unsupported provider type: {cfg.provider}",
    )


@router.get("/mode", response_model=AISelectionModePayload)
def get_selection_mode(
    current_user: User = Depends(require_user),
) -> AISelectionModePayload:
    mode = current_user.ai_selection_mode if current_user.ai_selection_mode in ("manual", "failover", "random") else "manual"
    return AISelectionModePayload(mode=mode)  # type: ignore[arg-type]


@router.patch("/mode", response_model=AISelectionModePayload)
def update_selection_mode(
    payload: AISelectionModePayload,
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> AISelectionModePayload:
    current_user.ai_selection_mode = payload.mode
    db.add(current_user)
    db.commit()
    return AISelectionModePayload(mode=payload.mode)


@router.get("", response_model=list[AIProviderResponse])
def list_providers(
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> list[AIProviderResponse]:
    rows = (
        db.execute(
            select(AIProviderConfig)
            .where(AIProviderConfig.user_id == current_user.id)
            .order_by(AIProviderConfig.is_active.desc(), AIProviderConfig.created_at.desc())
        )
        .scalars()
        .all()
    )
    return [AIProviderResponse.model_validate(r) for r in rows]


@router.post("", response_model=AIProviderResponse, status_code=status.HTTP_201_CREATED)
def create_provider(
    payload: AIProviderCreate,
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> AIProviderResponse:
    if payload.provider == "custom" and not (payload.base_url and payload.base_url.strip()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Custom OpenAI-compatible provider requires a base_url.",
        )

    try:
        encrypted = encrypt_api_key(payload.api_key)
    except EncryptionError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    if payload.is_active:
        db.execute(
            update(AIProviderConfig)
            .where(AIProviderConfig.user_id == current_user.id)
            .values(is_active=False)
        )

    cfg = AIProviderConfig(
        user_id=current_user.id,
        provider=payload.provider,
        label=payload.label.strip(),
        model=payload.model.strip(),
        base_url=payload.base_url.strip() if payload.base_url else None,
        encrypted_api_key=encrypted,
        key_hint=mask_api_key(payload.api_key),
        is_active=payload.is_active,
    )
    db.add(cfg)
    db.commit()
    db.refresh(cfg)
    return AIProviderResponse.model_validate(cfg)


@router.patch("/{provider_id}", response_model=AIProviderResponse)
def update_provider(
    provider_id: int,
    payload: AIProviderUpdate,
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> AIProviderResponse:
    cfg = _get_user_provider_or_404(provider_id, current_user.id, db)

    if payload.label is not None:
        cfg.label = payload.label.strip()
    if payload.model is not None:
        cfg.model = payload.model.strip()
    if payload.base_url is not None:
        cfg.base_url = payload.base_url.strip() or None
    if payload.api_key is not None:
        try:
            cfg.encrypted_api_key = encrypt_api_key(payload.api_key)
        except EncryptionError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=str(exc),
            ) from exc
        cfg.key_hint = mask_api_key(payload.api_key)

    db.commit()
    db.refresh(cfg)
    return AIProviderResponse.model_validate(cfg)


@router.post("/{provider_id}/activate", response_model=AIProviderResponse)
def activate_provider(
    provider_id: int,
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> AIProviderResponse:
    cfg = _get_user_provider_or_404(provider_id, current_user.id, db)
    db.execute(
        update(AIProviderConfig)
        .where(AIProviderConfig.user_id == current_user.id)
        .values(is_active=False)
    )
    cfg.is_active = True
    db.commit()
    db.refresh(cfg)
    return AIProviderResponse.model_validate(cfg)


@router.post("/{provider_id}/test", response_model=AIProviderTestResponse)
def test_provider_connection(
    provider_id: int,
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> AIProviderTestResponse:
    cfg = _get_user_provider_or_404(provider_id, current_user.id, db)
    try:
        api_key = decrypt_api_key(cfg.encrypted_api_key)
    except EncryptionError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    start = time.monotonic()
    try:
        adapter = _build_adapter(cfg, api_key)
        adapter.generate_text(
            system_prompt="You are a connectivity check. Reply with OK.",
            user_prompt="ping",
            temperature=0.0,
        )
        latency_ms = int((time.monotonic() - start) * 1000)
        cfg.last_test_status = "ok"
        cfg.last_test_error = None
        cfg.last_tested_at = datetime.now(timezone.utc)
        db.commit()
        return AIProviderTestResponse(
            provider_id=cfg.id,
            status="ok",
            message=f"Connected to {cfg.provider} ({cfg.model}).",
            latency_ms=latency_ms,
        )
    except AIProviderError as exc:
        latency_ms = int((time.monotonic() - start) * 1000)
        cfg.last_test_status = "error"
        cfg.last_test_error = str(exc)[:300]
        cfg.last_tested_at = datetime.now(timezone.utc)
        db.commit()
        return AIProviderTestResponse(
            provider_id=cfg.id,
            status="error",
            message=str(exc)[:300],
            latency_ms=latency_ms,
        )


@router.delete("/{provider_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_provider(
    provider_id: int,
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> None:
    cfg = _get_user_provider_or_404(provider_id, current_user.id, db)
    db.delete(cfg)
    db.commit()
