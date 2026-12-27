from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl


class SourceCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=512)
    url: HttpUrl
    content: str = Field(..., min_length=1)
    description: str | None = Field(default=None, max_length=2000)
    selected_text: str | None = Field(default=None)
    source_type: Literal["webpage", "selection"] = "webpage"
    captured_at: datetime | None = None


class SourceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    url: str
    content: str
    description: str | None = None
    selected_text: str | None = None
    source_type: str
    captured_at: datetime | None = None
    ingestion_status: str = "pending"
    ingestion_error: str | None = None
    embedding_model: str | None = None
    embedding_dimensions: int | None = None
    total_chunks: int = 0
    total_tokens: int = 0
    ingested_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class SourceSaveResponse(BaseModel):
    id: int
    title: str
    url: str
    source_type: str
    message: str
    source: SourceResponse
