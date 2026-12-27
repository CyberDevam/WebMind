import math
from dataclasses import dataclass

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.models.document_chunk import DocumentChunk
from app.models.source import Source


@dataclass
class RetrievedChunk:
    chunk_id: int
    source_id: int
    source_title: str
    source_url: str
    chunk_index: int
    content: str
    score: float  # Cosine similarity (higher is better, range [-1, 1])


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b, strict=False))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


def search_similar_chunks(
    db: Session,
    query_embedding: list[float],
    *,
    top_k: int = 5,
    source_ids: list[int] | None = None,
    min_score: float | None = None,
) -> list[RetrievedChunk]:
    """Search document_chunks by cosine similarity using pgvector on PostgreSQL.

    Falls back to in-memory cosine similarity only for SQLite unit tests.
    """
    if not query_embedding or top_k <= 0:
        return []

    bind = db.get_bind()
    dialect_name = bind.dialect.name if bind is not None else ""

    if dialect_name == "postgresql":
        vector_literal = "[" + ",".join(f"{float(x):.8f}" for x in query_embedding) + "]"
        params: dict[str, object] = {"qvec": vector_literal, "top_k": top_k}
        where_clause = "WHERE c.embedding IS NOT NULL"
        if source_ids:
            where_clause += " AND c.source_id = ANY(:source_ids)"
            params["source_ids"] = list(source_ids)

        sql = text(
            f"""
            SELECT c.id AS chunk_id,
                   c.source_id AS source_id,
                   s.title AS source_title,
                   s.url AS source_url,
                   c.chunk_index AS chunk_index,
                   c.content AS content,
                   (1.0 - (c.embedding <=> CAST(:qvec AS vector))) AS score
            FROM document_chunks c
            JOIN sources s ON s.id = c.source_id
            {where_clause}
            ORDER BY c.embedding <=> CAST(:qvec AS vector) ASC
            LIMIT :top_k
            """
        )

        rows = db.execute(sql, params).mappings().all()
        results: list[RetrievedChunk] = []
        for row in rows:
            score = round(float(row["score"]), 4)
            if min_score is not None and score < min_score:
                continue
            results.append(
                RetrievedChunk(
                    chunk_id=int(row["chunk_id"]),
                    source_id=int(row["source_id"]),
                    source_title=str(row["source_title"]),
                    source_url=str(row["source_url"]),
                    chunk_index=int(row["chunk_index"]),
                    content=str(row["content"]),
                    score=score,
                )
            )
        return results

    # SQLite fallback for offline unit tests.
    stmt = select(DocumentChunk, Source).join(Source, DocumentChunk.source_id == Source.id)
    if source_ids:
        stmt = stmt.where(DocumentChunk.source_id.in_(source_ids))
    rows = db.execute(stmt).all()
    scored: list[RetrievedChunk] = []
    for chunk, source in rows:
        if not chunk.embedding or len(chunk.embedding) != len(query_embedding):
            continue
        score = round(_cosine_similarity(query_embedding, list(chunk.embedding)), 4)
        if min_score is not None and score < min_score:
            continue
        scored.append(
            RetrievedChunk(
                chunk_id=chunk.id,
                source_id=source.id,
                source_title=source.title,
                source_url=source.url,
                chunk_index=chunk.chunk_index,
                content=chunk.content,
                score=score,
            )
        )
    scored.sort(key=lambda item: item.score, reverse=True)
    return scored[:top_k]
