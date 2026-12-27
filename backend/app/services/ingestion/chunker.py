import re
from dataclasses import dataclass, field
from typing import Any

_TOKEN_RE = re.compile(r"\w+|[^\w\s]")


def count_tokens(text: str) -> int:
    """Deterministic subword-aware token estimator without external binary downloads."""
    if not text:
        return 0
    return len(_TOKEN_RE.findall(text))


@dataclass
class TextChunk:
    chunk_index: int
    content: str
    token_count: int
    metadata: dict[str, Any] = field(default_factory=dict)


def _split_paragraphs(text: str) -> list[str]:
    return [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]


def chunk_text(
    text: str,
    *,
    chunk_size_tokens: int = 800,
    chunk_overlap_tokens: int = 120,
    base_metadata: dict[str, Any] | None = None,
) -> list[TextChunk]:
    """Split cleaned text into ordered, overlapping token-bounded chunks."""
    if not text or not text.strip():
        return []

    target_size = max(50, chunk_size_tokens)
    overlap = max(0, min(chunk_overlap_tokens, target_size // 2))
    paragraphs = _split_paragraphs(text)
    if not paragraphs:
        return []

    meta_base = dict(base_metadata or {})
    chunks: list[TextChunk] = []
    current_parts: list[str] = []
    current_tokens = 0

    def _emit_chunk(parts: list[str]) -> None:
        content = "\n\n".join(parts).strip()
        if not content:
            return
        idx = len(chunks)
        chunk_meta = {**meta_base, "chunk_index": idx}
        chunks.append(
            TextChunk(
                chunk_index=idx,
                content=content,
                token_count=count_tokens(content),
                metadata=chunk_meta,
            )
        )

    for para in paragraphs:
        para_tokens = count_tokens(para)

        # Single oversized paragraph: split by word tokens with overlap.
        if para_tokens > target_size:
            if current_parts:
                _emit_chunk(current_parts)
                current_parts = []
                current_tokens = 0

            words = para.split()
            start = 0
            while start < len(words):
                end = min(len(words), start + target_size)
                piece = " ".join(words[start:end])
                _emit_chunk([piece])
                if end == len(words):
                    break
                start = max(start + 1, end - overlap)
            continue

        if current_tokens + para_tokens > target_size and current_parts:
            _emit_chunk(current_parts)
            # Carry over trailing paragraphs up to overlap token budget.
            overlap_parts: list[str] = []
            overlap_tokens = 0
            for prev in reversed(current_parts):
                prev_tokens = count_tokens(prev)
                if overlap_tokens + prev_tokens > overlap and overlap_parts:
                    break
                overlap_parts.insert(0, prev)
                overlap_tokens += prev_tokens
            current_parts = overlap_parts
            current_tokens = overlap_tokens

        current_parts.append(para)
        current_tokens += para_tokens

    if current_parts:
        _emit_chunk(current_parts)

    return chunks
