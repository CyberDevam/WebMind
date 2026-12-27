from app.services.retrieval.semantic_search import RetrievedChunk

MAX_RAG_CONTEXT_CHARS = 16000


def build_context(
    chunks: list[RetrievedChunk],
    *,
    max_chars: int = MAX_RAG_CONTEXT_CHARS,
) -> tuple[str, list[RetrievedChunk]]:
    """Deduplicate retrieved chunks and format them with explicit [SOURCE N] labels."""
    seen_ids: set[int] = set()
    seen_text: set[str] = set()
    selected: list[RetrievedChunk] = []
    blocks: list[str] = []
    used_chars = 0

    for chunk in chunks:
        norm = chunk.content.strip()
        if not norm or chunk.chunk_id in seen_ids or norm in seen_text:
            continue

        idx = len(selected) + 1
        block = (
            f"[SOURCE {idx}]\n"
            f"Title: {chunk.source_title}\n"
            f"URL: {chunk.source_url}\n"
            f"Content:\n{norm}"
        )
        if selected and used_chars + len(block) > max_chars:
            break

        seen_ids.add(chunk.chunk_id)
        seen_text.add(norm)
        selected.append(chunk)
        blocks.append(block)
        used_chars += len(block)

    return "\n\n---\n\n".join(blocks), selected
