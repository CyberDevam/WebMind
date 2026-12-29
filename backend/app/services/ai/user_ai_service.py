import random

from fastapi import Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ai_provider_config import AIProviderConfig
from app.models.user import User
from app.routers.sources import _safe_get_db
from app.services.ai.ai_provider import AIProvider
from app.services.ai.ai_service import AIService, FallbackAIProvider
from app.services.ai.custom_openai_provider import CustomOpenAIProvider
from app.services.ai.gemini_provider import GeminiProvider
from app.services.ai.groq_provider import GroqProvider
from app.services.ai.openrouter_provider import OpenRouterProvider
from app.services.auth import require_user
from app.services.crypto import EncryptionError, decrypt_api_key


def build_user_provider_adapter(cfg: AIProviderConfig, api_key: str) -> AIProvider:
    if cfg.provider == "gemini":
        return GeminiProvider(api_key=api_key, model=cfg.model, timeout_seconds=30.0)
    if cfg.provider == "groq":
        return GroqProvider(api_key=api_key, model=cfg.model, timeout_seconds=30.0)
    if cfg.provider == "openrouter":
        return OpenRouterProvider(api_key=api_key, model=cfg.model, timeout_seconds=30.0)
    if cfg.provider == "custom":
        if not cfg.base_url:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Custom OpenAI-compatible provider requires a base_url.",
            )
        return CustomOpenAIProvider(
            api_key=api_key,
            base_url=cfg.base_url,
            model=cfg.model,
            timeout_seconds=30.0,
        )
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"Unsupported AI provider: {cfg.provider}",
    )


def get_user_ai_service(
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> AIService:
    """Resolve a fresh, per-request AIService using ONLY the user's BYOK configs.

    Modes:
    - manual: active provider only
    - failover: preferred (active) provider first, then remaining configured providers
    - random: randomly select one eligible configured provider

    Never falls back to environment-level WebMind API keys.
    """
    mode = (current_user.ai_selection_mode or "manual").lower()
    configs = (
        db.execute(
            select(AIProviderConfig)
            .where(AIProviderConfig.user_id == current_user.id)
            .order_by(AIProviderConfig.is_active.desc(), AIProviderConfig.created_at.asc())
        )
        .scalars()
        .all()
    )

    if not configs:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "ai_provider_required",
                "message": (
                    "No active AI provider configured. "
                    "Add and activate a provider in Dashboard Settings → AI Providers."
                ),
            },
        )

    if mode == "manual":
        active = next((c for c in configs if c.is_active), None)
        if active is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "code": "ai_provider_required",
                    "message": (
                        "No active AI provider configured. "
                        "Activate a provider in Dashboard Settings → AI Providers."
                    ),
                },
            )
        selected = [active]
    elif mode == "random":
        selected = [random.choice(configs)]
    else:
        # failover: active/preferred first, then remaining configured providers
        selected = list(configs)

    adapters: list[AIProvider] = []
    for cfg in selected:
        try:
            api_key = decrypt_api_key(cfg.encrypted_api_key)
        except EncryptionError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Unable to decrypt your active AI provider credentials.",
            ) from exc
        adapters.append(build_user_provider_adapter(cfg, api_key))

    provider: AIProvider = adapters[0] if len(adapters) == 1 else FallbackAIProvider(adapters)
    return AIService(provider)
