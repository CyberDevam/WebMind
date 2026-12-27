from pydantic import BaseModel


class IngestionResponse(BaseModel):
    source_id: int
    status: str
    total_chunks: int
    total_tokens: int
    embedding_model: str
    embedding_dimensions: int
    skipped: bool = False


class IngestionStatusResponse(BaseModel):
    source_id: int
    status: str
    total_chunks: int
    processed_chunks: int
    total_tokens: int
    embedding_model: str | None = None
    embedding_dimensions: int | None = None
    error_message: str | None = None
