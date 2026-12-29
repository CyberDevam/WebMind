from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

ProviderType = Literal["gemini", "groq", "openrouter", "custom"]


class AIProviderCreate(BaseModel):
    provider: ProviderType
    label: str = Field(..., min_length=1, max_length=120)
    model: str = Field(..., min_length=1, max_length=160)
    api_key: str = Field(..., min_length=4, max_length=512)
    base_url: str | None = Field(default=None, max_length=512)
    is_active: bool = False


class AIProviderUpdate(BaseModel):
    label: str | None = Field(default=None, min_length=1, max_length=120)
    model: str | None = Field(default=None, min_length=1, max_length=160)
    api_key: str | None = Field(default=None, min_length=4, max_length=512)
    base_url: str | None = Field(default=None, max_length=512)


class AIProviderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    provider: str
    label: str
    model: str
    base_url: str | None = None
    key_hint: str
    is_active: bool
    last_test_status: str | None = None
    last_test_error: str | None = None
    last_tested_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class AIProviderTestResponse(BaseModel):
    provider_id: int
    status: Literal["ok", "error"]
    message: str
    latency_ms: int | None = None


class AISelectionModePayload(BaseModel):
    mode: Literal["manual", "failover", "random"]
