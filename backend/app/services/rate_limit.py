import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status

from app.config import get_settings

_buckets: dict[str, deque[float]] = defaultdict(deque)


def check_ai_rate_limit(request: Request) -> None:
    """Lightweight sliding-window rate limiter for AI and RAG endpoints."""
    limit = get_settings().ai_rate_limit_per_minute
    if limit <= 0:
        return
    client_key = request.client.host if request.client else "unknown"
    now = time.monotonic()
    window_start = now - 60.0
    bucket = _buckets[client_key]
    while bucket and bucket[0] < window_start:
        bucket.popleft()
    if len(bucket) >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Please wait a minute and try again.",
        )
    bucket.append(now)
