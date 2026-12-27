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

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"


class GeminiProvider(AIProvider):
    """Gemini REST API implementation of the AIProvider interface."""

    def __init__(
        self,
        api_key: str,
        model: str = "gemini-2.5-flash",
        timeout_seconds: float = 30.0,
    ) -> None:
        self._api_key = api_key.strip()
        self._model = model.strip() or "gemini-2.5-flash"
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
            raise AIConfigurationError(
                "GEMINI_API_KEY is not configured in backend/.env."
            )

        url = f"{GEMINI_API_BASE}/{self._model}:generateContent"
        generation_config: dict[str, Any] = {
            "temperature": temperature,
        }
        if json_mode:
            generation_config["responseMimeType"] = "application/json"

        payload: dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": generation_config,
        }

        try:
            with httpx.Client(timeout=self._timeout) as client:
                response = client.post(
                    url,
                    params={"key": self._api_key},
                    json=payload,
                )
        except httpx.TimeoutException as exc:
            raise AITimeoutError("Gemini API request timed out. Please try again.") from exc
        except httpx.RequestError as exc:
            raise AIProviderError("Could not reach the Gemini API service.") from exc

        if response.status_code == 429:
            raise AIRateLimitError("Gemini API rate limit reached. Please wait and try again.")
        if response.status_code in (401, 403):
            raise AIConfigurationError("Gemini API key is invalid or unauthorized.")
        if response.status_code >= 400:
            try:
                err_body = response.json()
                err_msg = err_body.get("error", {}).get("message", "")
            except ValueError:
                err_msg = ""
            detail = f" ({err_msg})" if err_msg else ""
            raise AIProviderError(
                f"Gemini API returned HTTP {response.status_code} for model '{self._model}'{detail}."
            )

        try:
            data = response.json()
            candidates = data.get("candidates") or []
            parts = candidates[0]["content"]["parts"]
            text = "".join(part.get("text", "") for part in parts).strip()
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise AIProviderError("Gemini API returned an unexpected response format.") from exc

        if not text:
            raise AIProviderError("Gemini API returned an empty response.")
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
            raise AIProviderError("Gemini API did not return valid JSON.") from exc
        if not isinstance(parsed, dict):
            raise AIProviderError("Gemini API returned an invalid JSON structure.")
        return parsed
