# WebMind — Development Log

## Day 1 — Repository, Project Setup, Database & Connectivity (2026-12-27)

### Completed
- Verified `/Users/devamgandhi/Desktop/WebMind` is an empty, independent workspace.
- Initialized standalone Git repository.
- Created monorepo structure: `backend/`, `dashboard/`, `extension/` (placeholder for Day 2), and `docs/`.
- Configured FastAPI backend with Pydantic settings, SQLAlchemy PostgreSQL engine, CORS, and `GET /api/health` endpoint reporting database connectivity.
- Configured React + TypeScript + Vite + Tailwind CSS dashboard displaying live backend and database health status.
- Added backend health-check unit test (`backend/tests/test_health.py`).

### Environment Notes
- Python 3.12.6, Node v22.24.0, npm 10.9.9, git 2.48.1 available.
- Local `psql`, `postgres`, and `docker` binaries were not found on `PATH`. PostgreSQL + pgvector connection string must be configured in `backend/.env` (local PostgreSQL install or managed provider such as Supabase/Render/Neon).

### Next Steps (Day 2)
- Provision PostgreSQL with `pgvector` and verify `database.status == "connected"`.
- Build Chrome Extension (Manifest V3 + Side Panel API + React + Tailwind) and webpage content extraction.

## Day 2 — Chrome Extension & Webpage Capture (2026-12-27)

### Completed
- Added backend `Source` SQLAlchemy model (`backend/app/models/source.py`), Pydantic v2 schemas (`backend/app/schemas/source.py`), and `POST /api/v1/sources` + `GET /api/v1/sources` router (`backend/app/routers/sources.py`).
- Added `get_db()` session dependency in `backend/app/database.py` and safe `Base.metadata.create_all()` + `chrome-extension://*` CORS support in `backend/app/main.py`.
- Added `backend/tests/test_sources.py` covering creation (`201`), duplicate URL conflict (`409`), listing (`200`), and validation errors (`422`).
- Created Chrome Extension (Manifest V3 + Side Panel API + React + TypeScript + Tailwind CSS) in `apps/extension/`.
- Implemented on-demand readable webpage extraction (`src/utils/extractPage.ts`), selected-text capture without overwriting full-page extraction, configurable API client (`src/services/api.ts`), and compact Side Panel UI (`src/App.tsx`).
- Verified backend test suite: `5 passed`.

### Remaining Verification (requires network / Chrome)
- Run `cd apps/extension && npm install && npm run build` to produce `apps/extension/dist/`.
- Load `apps/extension/dist/` as an unpacked extension in `chrome://extensions`.
- Verify live saves against Neon PostgreSQL and test on a normal article, technical documentation page, and GitHub repository page.

## Day 3 — AI Integration: Summarization, Contextual Chat & Explain (2026-12-27)

### Completed
- Created modular AI provider layer in `backend/app/services/ai/`:
  - `ai_provider.py` (abstract `AIProvider` + typed errors)
  - `gemini_provider.py` (`GeminiProvider` via Gemini REST API + `httpx` with timeouts & JSON mode)
  - `ai_service.py` (`AIService` with input truncation, untrusted-data prompt guards, and provider factory)
- Added `backend/app/schemas/ai.py` and `backend/app/routers/ai.py`:
  - `POST /api/v1/ai/summarize`
  - `POST /api/v1/ai/chat`
  - `POST /api/v1/ai/explain`
- Updated `backend/app/config.py`, `backend/.env.example`, and `backend/app/main.py`.
- Added mocked backend tests in `backend/tests/test_ai.py` covering summarize, chat, explain (all 3 levels), 404, 400, 503, 429, and 504.
- Updated Chrome Extension (`apps/extension/src/types.ts`, `src/services/api.ts`, `src/App.tsx`) with Summarize Page, Key Takeaways, Explain Selected Text (beginner/intermediate/advanced), and Chat with this Page UI.
- Verified `npm run build` in `apps/extension/` (`1.42s`) and backend `pytest` suite (`7 passed`).

## Day 4 — Text Processing, Chunking, Embeddings & Vector Storage (2026-12-27)

### Completed
- Added `pgvector` dependency to `backend/requirements.txt` and `CREATE EXTENSION IF NOT EXISTS vector` in `backend/app/main.py` lifespan.
- Extended `Source` model with ingestion tracking fields (`ingestion_status`, `ingestion_error`, `content_hash`, `embedding_model`, `embedding_dimensions`, `total_chunks`, `total_tokens`, `ingested_at`).
- Created `DocumentChunk` model (`backend/app/models/document_chunk.py`) with `pgvector` `Vector(768)` on PostgreSQL (and JSON fallback on SQLite for unit tests), `ON DELETE CASCADE`, indexes on `source_id` and `chunk_index`, and unique constraint on `(source_id, chunk_index)`.
- Added text cleaner (`backend/app/services/ingestion/text_cleaner.py`) and token-aware chunker (`backend/app/services/ingestion/chunker.py`: 800 tokens target, 120 tokens overlap).
- Created modular embedding service (`backend/app/services/embeddings/`) with `GeminiEmbeddingProvider` (`gemini-embedding-001`, configurable `EMBEDDING_DIMENSIONS=768`, batch support, timeout/rate-limit/dimension validation).
- Added atomic `ingest_source()` pipeline (`backend/app/services/ingestion/ingestion_service.py`) with SHA-256 duplicate-processing skip and safe reprocessing.
- Added `POST /api/v1/ingestion/{source_id}` (supports `?force=true`) and `GET /api/v1/ingestion/{source_id}/status`.
- Added automated tests (`backend/tests/test_ingestion.py`); full backend suite passed (`11 passed`).

## Day 5 — RAG, Semantic Retrieval & Grounded Answers (2026-12-27)

### Completed
- Added retrieval layer (`backend/app/services/retrieval/`):
  - `semantic_search.py` using `pgvector` cosine distance (`cosine_distance`) on PostgreSQL with SQLite fallback for tests.
  - `context_builder.py` with deduplication, context budget (`16,000` chars), and `[SOURCE N]` labels.
  - `retrieval_service.py` reusing the configured `EmbeddingService`.
- Added RAG layer (`backend/app/services/rag/`):
  - `rag_prompt.py` with untrusted-data prompt-injection guards and inline `[N]` citation rules.
  - `citation_service.py` mapping actual retrieved chunks to structured citations.
  - `rag_service.py` coordinating retrieval, context assembly, and generation via the configured `AIService` fallback chain (`Gemini → Groq → OpenRouter`).
- Added `POST /api/v1/rag/search` and `POST /api/v1/rag/ask` (`backend/app/routers/rag.py`, `backend/app/schemas/rag.py`) and registered in `backend/app/main.py`.
- Added **WebMind Knowledge Assistant** UI to `dashboard/src/App.tsx` with clickable source citations and similarity scores.
- Verified backend `pytest` (`13 passed`) and dashboard build (`npm run build` in `1.70s`).

## Day 6 — Dashboard, Knowledge Library & Collections (2026-12-27)

### Completed
- Added `Collection` model and `collection_sources` association table (`backend/app/models/collection.py`) with `ON DELETE CASCADE` and composite PK preventing duplicate assignments.
- Added `backend/app/schemas/collection.py` and `backend/app/routers/collections.py` (`GET/POST /api/v1/collections`, `GET/PATCH/DELETE /api/v1/collections/{id}`, `POST/DELETE /api/v1/collections/{id}/sources/{source_id}`).
- Extended `SourceResponse` with ingestion fields and added `GET /api/v1/sources/{source_id}` and `DELETE /api/v1/sources/{source_id}`.
- Added `backend/tests/test_collections.py`; full backend test suite passed (`14 passed`).
- Rebuilt `dashboard/` as a light-theme responsive SaaS workspace with sidebar navigation: **Overview**, **Knowledge Library**, **Source Detail**, **Collections**, **Smart Search**, **AI Assistant**, and **Settings**.
- Verified `cd dashboard && npm run build` (`2.27s`, 0 errors).

## Day 7 — Integration, Authentication, Security & Testing (2026-12-27)

### Completed
- Added `User` model (`backend/app/models/user.py`) and nullable `user_id` ownership foreign keys on `Source` and `Collection` with automatic startup `ALTER TABLE` support.
- Added stdlib `scrypt` password hashing + HS256 Bearer token auth service (`backend/app/services/auth.py`), schemas (`backend/app/schemas/auth.py`), and router (`backend/app/routers/auth.py`: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`).
- Added sliding-window AI rate limiter (`backend/app/services/rate_limit.py`).
- Added `AUTH_SECRET_KEY`, `AUTH_TOKEN_EXPIRE_HOURS`, `AUTH_REQUIRED`, and `AI_RATE_LIMIT_PER_MINUTE` to `config.py` and `.env.example`.
- Added `backend/tests/test_auth_and_isolation.py`.
- Updated `README.md` with full setup, AI provider chain, embedding options, auth/security config, and test instructions.
