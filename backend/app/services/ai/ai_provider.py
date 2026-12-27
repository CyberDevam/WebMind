from abc import ABC, abstractmethod
from typing import Any


class AIProviderError(Exception):
    """Base error raised by AI providers."""


class AIConfigurationError(AIProviderError):
    """Raised when required provider credentials or configuration are missing."""


class AIRateLimitError(AIProviderError):
    """Raised when the provider rate-limits a request."""


class AITimeoutError(AIProviderError):
    """Raised when a provider request times out."""


class AIProvider(ABC):
    """Common interface for LLM providers so WebMind can swap providers later."""

    @abstractmethod
    def generate_text(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> str:
        """Generate a plain-text completion."""

    @abstractmethod
    def generate_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> dict[str, Any]:
        """Generate a structured JSON object completion."""
