import httpx

from app.services.embeddings.embedding_provider import (
    EmbeddingConfigError,
    EmbeddingError,
    EmbeddingProvider,
    EmbeddingRateLimitError,
    EmbeddingTimeoutError,
)

GEMINI_MODELS_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
MAX_BATCH_SIZE = 50


class GeminiEmbeddingProvider(EmbeddingProvider):
    """Gemini batchEmbedContents implementation (gemini-embedding-001)."""

    def __init__(
        self,
        api_key: str,
        model: str = "gemini-embedding-001",
        dimensions: int = 768,
        timeout_seconds: float = 30.0,
    ) -> None:
        self._api_key = api_key.strip()
        self._model = model.strip() or "gemini-embedding-001"
        self._dimensions = dimensions
        self._timeout = timeout_seconds

    @property
    def model_name(self) -> str:
        return self._model

    @property
    def dimensions(self) -> int:
        return self._dimensions

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        if not self._api_key:
            raise EmbeddingConfigError("GEMINI_API_KEY is not configured in backend/.env.")

        url = f"{GEMINI_MODELS_BASE}/{self._model}:batchEmbedContents"
        all_vectors: list[list[float]] = []

        for start in range(0, len(texts), MAX_BATCH_SIZE):
            batch = texts[start : start + MAX_BATCH_SIZE]
            payload = {
                "requests": [
                    {
                        "model": f"models/{self._model}",
                        "content": {"parts": [{"text": text}]},
                        "outputDimensionality": self._dimensions,
                    }
                    for text in batch
                ]
            }

            try:
                with httpx.Client(timeout=self._timeout) as client:
                    response = client.post(url, params={"key": self._api_key}, json=payload)
            except httpx.TimeoutException as exc:
                raise EmbeddingTimeoutError("Gemini embedding request timed out.") from exc
            except httpx.RequestError as exc:
                raise EmbeddingError("Could not reach the Gemini embedding service.") from exc

            if response.status_code == 429:
                raise EmbeddingRateLimitError("Gemini embedding rate limit reached.")
            if response.status_code in (401, 403):
                raise EmbeddingConfigError("GEMINI_API_KEY is invalid or unauthorized.")
            if response.status_code >= 400:
                try:
                    err_msg = response.json().get("error", {}).get("message", "")
                except ValueError:
                    err_msg = ""
                detail = f" ({err_msg})" if err_msg else ""
                raise EmbeddingError(
                    f"Gemini embedding API returned HTTP {response.status_code}{detail}."
                )

            try:
                embeddings = response.json()["embeddings"]
                vectors = [item["values"] for item in embeddings]
            except (ValueError, KeyError, TypeError) as exc:
                raise EmbeddingError("Gemini embedding API returned an unexpected format.") from exc

            if len(vectors) != len(batch):
                raise EmbeddingError("Gemini embedding count did not match input batch size.")

            for vec in vectors:
                if len(vec) != self._dimensions:
                    raise EmbeddingError(
                        f"Expected embedding dimension {self._dimensions}, got {len(vec)}."
                    )
                all_vectors.append([float(v) for v in vec])

        return all_vectors
