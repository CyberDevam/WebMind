from app.config import get_settings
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
