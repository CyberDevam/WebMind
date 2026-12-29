from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "WebMind API"
    app_env: str = "development"
    debug: bool = True

    database_url: str = ""
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_timeout_seconds: float = 30.0

    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-20b"
    groq_timeout_seconds: float = 30.0

    openrouter_api_key: str = ""
    openrouter_model: str = "openrouter/free"
    openrouter_timeout_seconds: float = 30.0

    # Embeddings & Chunking (Day 4)
    embedding_provider: str = "local"  # default local open-source model (no API key required)
    embedding_model: str = "gemini-embedding-001"
    local_embedding_model: str = "BAAI/bge-base-en-v1.5"
    embedding_dimensions: int = 768
    embedding_timeout_seconds: float = 30.0
    chunk_size_tokens: int = 800
    chunk_overlap_tokens: int = 120
    # Auth & Security (Day 7)
    auth_secret_key: str = "change-me-in-production-webmind-dev-secret"
    auth_token_expire_hours: int = 24
    auth_required: bool = True
    byok_encryption_key: str = ""
    ai_rate_limit_per_minute: int = 30

    # Auth (Future Milestone)
    supabase_url: str = ""
    supabase_anon_key: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
