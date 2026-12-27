from typing import Any

from app.services.embeddings.embedding_provider import (
    EmbeddingConfigError,
    EmbeddingError,
    EmbeddingProvider,
)


class LocalEmbeddingProvider(EmbeddingProvider):
    """Open-source local embedding provider using fastembed (no API key required).

    Default model BAAI/bge-base-en-v1.5 produces 768-dim vectors matching pgvector.
    """

    def __init__(
        self,
        model: str = "BAAI/bge-base-en-v1.5",
        dimensions: int = 768,
    ) -> None:
        self._model_name = model.strip() or "BAAI/bge-base-en-v1.5"
        self._dimensions = dimensions
        self._model: Any = None

    @property
    def model_name(self) -> str:
        return self._model_name

    @property
    def dimensions(self) -> int:
        return self._dimensions

    def _load_model(self) -> Any:
        if self._model is not None:
            return self._model
        try:
            from fastembed import TextEmbedding
        except ImportError as exc:
            raise EmbeddingConfigError(
                "fastembed is not installed. Run: pip install fastembed"
            ) from exc
        self._model = TextEmbedding(model_name=self._model_name)
        return self._model

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        model = self._load_model()
        try:
            vectors = [vec.tolist() for vec in model.embed(texts)]
        except Exception as exc:
            raise EmbeddingError(f"Local embedding failed: {exc}") from exc

        if len(vectors) != len(texts):
            raise EmbeddingError("Local embedding count did not match input batch size.")
        for vec in vectors:
            if len(vec) != self._dimensions:
                raise EmbeddingError(
                    f"Expected embedding dimension {self._dimensions}, got {len(vec)}."
                )
        return vectors
