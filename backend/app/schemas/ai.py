from typing import Literal

from pydantic import BaseModel, Field


class SummarizeRequest(BaseModel):
    source_id: int = Field(..., gt=0)


class SummarizeResponse(BaseModel):
    source_id: int
    summary: str
    key_takeaways: list[str]
    main_topics: list[str]


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    source_id: int = Field(..., gt=0)
    message: str = Field(..., min_length=1, max_length=2000)
    conversation_history: list[ChatMessage] = Field(default_factory=list, max_length=20)


class ChatResponse(BaseModel):
    source_id: int
    answer: str
    grounded: bool


class ExplainRequest(BaseModel):
    source_id: int = Field(..., gt=0)
    selected_text: str = Field(..., min_length=1, max_length=10000)
    explanation_level: Literal["beginner", "intermediate", "advanced"] = "beginner"


class ExplainResponse(BaseModel):
    explanation: str
    example: str
