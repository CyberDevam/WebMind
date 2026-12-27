from abc import ABC, abstractmethod


class EmbeddingError(Exception):
    """Base error raised by embedding providers."""


class EmbeddingConfigError(EmbeddingError):
    """Raised when embedding credentials or model configuration are invalid."""


class EmbeddingRateLimitError(EmbeddingError):
    """Raised when the embedding provider rate-limits a request."""


class EmbeddingTimeoutError(EmbeddingError):
    """Raised when an embedding request times out."""


class EmbeddingProvider(ABC):
    """Common interface for embedding providers."""

    @property
    @abstractmethod
    def model_name(self) -> str:
        """Return the configured embedding model identifier."""

    @property
    @abstractmethod
    def dimensions(self) -> int:
        """Return the expected output vector dimensions."""

    @abstractmethod
    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        """Generate one embedding vector per input text in order."""
