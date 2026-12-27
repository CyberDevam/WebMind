from typing import Any

from app.services.retrieval.semantic_search import RetrievedChunk


def build_citations(chunks: list[RetrievedChunk], max_excerpt_chars: int = 240) -> list[dict[str, Any]]:
    """Map actual retrieved chunks to structured citations without fabricating metadata."""
    citations: list[dict[str, Any]] = []
    for index, chunk in enumerate(chunks, start=1):
        excerpt = chunk.content.strip().replace("\n", " ")
        if len(excerpt) > max_excerpt_chars:
            excerpt = f"{excerpt[:max_excerpt_chars].rstrip()}..."
        citations.append(
            {
                "citation_number": index,
                "source_id": chunk.source_id,
                "source_title": chunk.source_title,
                "source_url": chunk.source_url,
                "chunk_id": chunk.chunk_id,
                "excerpt": excerpt,
                "score": chunk.score,
            }
        )
    return citations
