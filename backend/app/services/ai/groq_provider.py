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

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"


class GroqProvider(AIProvider):
    """Groq OpenAI-compatible REST API implementation of the AIProvider interface."""

    def __init__(
        self,
        api_key: str,
        model: str = "openai/gpt-oss-20b",
        timeout_seconds: float = 30.0,
    ) -> None:
        self._api_key = api_key.strip()
        self._model = model.strip() or "openai/gpt-oss-20b"
        self._timeout = timeout_seconds

    def _call_api(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        json_mode: bool,
    ) -> str:
        if not self._api_key:
            raise AIConfigurationError("GROQ_API_KEY is not configured in backend/.env.")

        payload: dict[str, Any] = {
            "model": self._model,
            "temperature": temperature,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        try:
            with httpx.Client(timeout=self._timeout) as client:
                response = client.post(
                    GROQ_API_URL,
                    headers={
                        "Authorization": f"Bearer {self._api_key}",
                        "Content-Type": "application/json",
                    },
                    json=payload,
                )
        except httpx.TimeoutException as exc:
            raise AITimeoutError("Groq API request timed out. Please try again.") from exc
        except httpx.RequestError as exc:
            raise AIProviderError("Could not reach the Groq API service.") from exc

        if response.status_code == 429:
            raise AIRateLimitError("Groq API rate limit reached. Please wait and try again.")
        if response.status_code in (401, 403):
            raise AIConfigurationError("Groq API key is invalid or unauthorized.")
        if response.status_code >= 400:
            try:
                err_body = response.json()
                err_msg = err_body.get("error", {}).get("message", "")
            except ValueError:
                err_msg = ""
            detail = f" ({err_msg})" if err_msg else ""
            raise AIProviderError(
                f"Groq API returned HTTP {response.status_code} for model '{self._model}'{detail}."
            )

        try:
            data = response.json()
            text = (data["choices"][0]["message"]["content"] or "").strip()
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise AIProviderError("Groq API returned an unexpected response format.") from exc

        if not text:
            raise AIProviderError("Groq API returned an empty response.")
        return text

    def generate_text(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> str:
        return self._call_api(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=temperature,
            json_mode=False,
        )

    def generate_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> dict[str, Any]:
        raw = self._call_api(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=temperature,
            json_mode=True,
        )
        cleaned = raw.strip()
        if cleaned.startswith("```"):
            lines = cleaned.splitlines()
            cleaned = "\n".join(lines[1:-1] if lines[-1].strip() == "```" else lines[1:]).strip()
        try:
            parsed = json.loads(cleaned)
        except ValueError as exc:
            raise AIProviderError("Groq API did not return valid JSON.") from exc
        if not isinstance(parsed, dict):
            raise AIProviderError("Groq API returned an invalid JSON structure.")
        return parsed
