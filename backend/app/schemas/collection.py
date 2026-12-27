from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.source import SourceResponse


class CollectionCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=1000)


class CollectionUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=1000)


class CollectionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None = None
    source_count: int = 0
    created_at: datetime
    updated_at: datetime


class CollectionDetailResponse(CollectionResponse):
    sources: list[SourceResponse] = Field(default_factory=list)
