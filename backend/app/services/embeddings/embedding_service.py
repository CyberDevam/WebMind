from fastapi import Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.ai_provider_config import AIProviderConfig
from app.models.user import User
from app.routers.sources import _safe_get_db
from app.services.auth import require_user
from app.services.crypto import EncryptionError, decrypt_api_key
from app.services.embeddings.embedding_provider import EmbeddingProvider
from app.services.embeddings.gemini_embedding import GeminiEmbeddingProvider
from app.services.embeddings.local_embedding import LocalEmbeddingProvider


class EmbeddingService:
    """Service layer wrapping an EmbeddingProvider."""

    def __init__(self, provider: EmbeddingProvider) -> None:
        self._provider = provider

    @property
    def model_name(self) -> str:
        return self._provider.model_name

    @property
    def dimensions(self) -> int:
        return self._provider.dimensions

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        return self._provider.embed_texts(texts)


def get_embedding_service() -> EmbeddingService:
    settings = get_settings()
    if settings.embedding_provider.strip().lower() == "local":
        provider: EmbeddingProvider = LocalEmbeddingProvider(
            model=settings.local_embedding_model,
            dimensions=settings.embedding_dimensions,
        )
        return EmbeddingService(provider=provider)

    provider = GeminiEmbeddingProvider(
        api_key=settings.gemini_api_key,
        model=settings.embedding_model,
        dimensions=settings.embedding_dimensions,
        timeout_seconds=settings.embedding_timeout_seconds,
    )
    return EmbeddingService(provider=provider)


def get_user_embedding_service(
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> EmbeddingService:
    """Use the user's saved Gemini BYOK key for 768-dim embeddings when available.

    Falls back to server GEMINI_API_KEY, and finally to the local open-source model
    if no Gemini key is configured anywhere.
    """
    settings = get_settings()

    # 1. Prefer user's own saved Gemini BYOK key (avoids Render 512MB RAM OOM!)
    cfg = db.execute(
        select(AIProviderConfig)
        .where(
            AIProviderConfig.user_id == current_user.id,
            AIProviderConfig.provider == "gemini",
        )
        .order_by(AIProviderConfig.is_active.desc(), AIProviderConfig.created_at.desc())
    ).scalars().first()

    if cfg is not None:
        try:
            user_key = decrypt_api_key(cfg.encrypted_api_key)
            if user_key:
                return EmbeddingService(
                    provider=GeminiEmbeddingProvider(
                        api_key=user_key,
                        model=settings.embedding_model,
                        dimensions=settings.embedding_dimensions,
                        timeout_seconds=settings.embedding_timeout_seconds,
                    )
                )
        except EncryptionError:
            pass

    # 2. Fallback to server env GEMINI_API_KEY if configured
    if settings.gemini_api_key.strip():
        return EmbeddingService(
            provider=GeminiEmbeddingProvider(
                api_key=settings.gemini_api_key,
                model=settings.embedding_model,
                dimensions=settings.embedding_dimensions,
                timeout_seconds=settings.embedding_timeout_seconds,
            )
        )

    # 3. Fallback to local open-source model (no API key required)
    return EmbeddingService(
        provider=LocalEmbeddingProvider(
            model=settings.local_embedding_model,
            dimensions=settings.embedding_dimensions,
        )
    )
