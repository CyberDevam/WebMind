import json
from typing import Any

import httpx

from app.services.ai.ai_provider import (
    AIConfigurationError,
    AIProvider,
    AIProviderError,
    AIRateLimitError,
    AITimeoutError,
)


class CustomOpenAIProvider(AIProvider):
    """Adapter for OpenAI-compatible /chat/completions endpoints."""

    def __init__(
        self,
        *,
        api_key: str,
        base_url: str,
        model: str,
        timeout_seconds: float = 30.0,
    ) -> None:
        self.api_key = api_key.strip()
        self.base_url = base_url.strip().rstrip("/")
        self.model = model.strip()
        self.timeout_seconds = timeout_seconds

        if not self.api_key or not self.base_url or not self.model:
            raise AIConfigurationError("Custom provider requires api_key, base_url, and model.")

    def _endpoint(self) -> str:
        if self.base_url.endswith("/chat/completions"):
            return self.base_url
        return f"{self.base_url}/chat/completions"

    def generate_text(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> str:
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.model,
            "temperature": temperature,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }

        try:
            with httpx.Client(timeout=self.timeout_seconds) as client:
                response = client.post(self._endpoint(), headers=headers, json=payload)
        except httpx.TimeoutException as exc:
            raise AITimeoutError("Custom AI provider request timed out.") from exc
        except httpx.RequestError as exc:
            raise AIProviderError("Unable to reach custom AI provider endpoint.") from exc

        if response.status_code == 429:
            raise AIRateLimitError("Custom AI provider rate-limited this request.")
        if response.status_code in (401, 403):
            raise AIConfigurationError("Custom AI provider rejected the API key.")
        if response.status_code >= 400:
            raise AIProviderError(
                f"Custom AI provider returned HTTP {response.status_code}."
            )

        try:
            data = response.json()
            return str(data["choices"][0]["message"]["content"]).strip()
        except Exception as exc:
            raise AIProviderError(
                "Custom endpoint did not return an OpenAI-compatible chat completion response."
            ) from exc

    def generate_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> dict[str, Any]:
        raw = self.generate_text(
            system_prompt=f"{system_prompt}\nRespond with valid JSON only.",
            user_prompt=user_prompt,
            temperature=temperature,
        )
        cleaned = raw.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.strip("`").removeprefix("json").strip()
        try:
            parsed = json.loads(cleaned)
            if isinstance(parsed, dict):
                return parsed
        except Exception as exc:
            raise AIProviderError("Custom AI provider returned invalid JSON.") from exc
        raise AIProviderError("Custom AI provider did not return a JSON object.")
