from pydantic import BaseModel, Field


class RetrievalResult(BaseModel):
    chunk_id: int
    source_id: int
    content: str
    source_title: str
    source_url: str
    chunk_index: int
    score: float


class RAGSearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    top_k: int = Field(default=5, ge=1, le=20)
    source_ids: list[int] | None = None
    min_score: float | None = Field(default=None, ge=-1.0, le=1.0)


class RAGSearchResponse(BaseModel):
    query: str
    results: list[RetrievalResult]


class Citation(BaseModel):
    citation_number: int
    source_id: int
    source_title: str
    source_url: str
    chunk_id: int
    excerpt: str
    score: float


class RAGAskRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=2000)
    top_k: int = Field(default=5, ge=1, le=20)
    source_ids: list[int] | None = None
    min_score: float | None = Field(default=None, ge=-1.0, le=1.0)


class RAGAskResponse(BaseModel):
    question: str
    answer: str
    citations: list[Citation]
    retrieved_chunks: int
    grounded: bool
