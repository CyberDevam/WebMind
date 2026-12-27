from sqlalchemy.orm import Session

from app.services.embeddings import EmbeddingService
from app.services.retrieval.semantic_search import RetrievedChunk, search_similar_chunks


class RetrievalService:
    """Embeds a user query and retrieves the most similar stored chunks."""

    def __init__(self, embedding_service: EmbeddingService) -> None:
        self._embedding_service = embedding_service

    def search(
        self,
        db: Session,
        query: str,
        *,
        top_k: int = 5,
        source_ids: list[int] | None = None,
        min_score: float | None = None,
    ) -> list[RetrievedChunk]:
        cleaned = query.strip()
        if not cleaned:
            raise ValueError("Search query cannot be empty.")

        vectors = self._embedding_service.embed_texts([cleaned])
        if not vectors or not vectors[0]:
            return []

        return search_similar_chunks(
            db,
            vectors[0],
            top_k=top_k,
            source_ids=source_ids,
            min_score=min_score,
        )
