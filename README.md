# WebMind

> **Your Personal Intelligence Layer for the Internet.**

WebMind is an independent AI-powered browser companion and personal knowledge management platform built for developers and students. Capture any webpage from Chrome, turn it into searchable vector embeddings in PostgreSQL (`pgvector`), organize it into collections, and ask citation-grounded questions across your entire saved library.

## Features

- **Chrome Extension (Manifest V3 Side Panel)**: Extract readable webpage text and highlighted snippets, save to your knowledge library, summarize pages, explain selected text (`beginner` / `intermediate` / `advanced`), and chat with the current page.
- **Modular AI Fallback Chain**: Automatically tries **Gemini** → **Groq (`openai/gpt-oss-20b`)** → **OpenRouter (`openrouter/free`)** on provider errors, rate limits, or timeouts.
- **Ingestion & Vector Storage (`pgvector`)**: Cleans extracted text, splits into overlapping token-aware chunks (`800` tokens / `120` overlap), generates `768`-dim embeddings (Gemini `gemini-embedding-001` or local open-source `BAAI/bge-base-en-v1.5`), and stores vectors in PostgreSQL with safe duplicate-free reprocessing.
- **Cross-Source RAG & Citations**: Semantic similarity search using `pgvector` cosine distance (`<=>`), deduplicated context assembly with prompt-injection guards, grounded answers, and clickable citations back to original webpages.
- **Knowledge Workspace Dashboard**: Calm, responsive Linear/Readwise-style React workspace featuring:
  - Overview with real database metrics & quick ask bar
  - Knowledge Library with **List / Grid** toggle, search, status filter, and sort
  - Split-Pane **Source Detail** (800-char excerpt on the left, docked AI Summary + Chat on the right)
  - **Collections** management (create, delete, add/remove sources)
  - **Smart Search** and **AI Assistant**
  - **`⌘K` Command Palette** for instant navigation and source lookup
- **Authentication & Security**: Stdlib `scrypt` password hashing, HS256-signed Bearer tokens, sliding-window rate limiting on AI/RAG endpoints, and strictly backend-only API keys.

## Repository Structure

```text
WebMind/
├── apps/extension/   # Chrome Extension (Manifest V3 + Side Panel + React + Tailwind)
├── backend/          # FastAPI + SQLAlchemy + PostgreSQL (pgvector) + AI & RAG API
├── dashboard/        # React + TypeScript + Vite + Tailwind CSS workspace
└── docs/             # Development log and notes
```

## Quick Start

### 1. Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Health check: `http://localhost:8000/api/health`

### 2. Dashboard
```bash
cd dashboard
npm install
cp .env.example .env
npm run dev
```

Dashboard: `http://localhost:5173`

### 3. Chrome Extension
```bash
cd apps/extension
npm install
npm run build
```
1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `apps/extension/dist/`.

## Environment Variables (`backend/.env`)

```env
DATABASE_URL=postgresql+psycopg://<user>:<password>@<host>/<dbname>?sslmode=require
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# LLM Providers (Fallback chain: Gemini -> Groq -> OpenRouter)
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
OPENROUTER_API_KEY=
OPENROUTER_MODEL=openrouter/free

# Embeddings ("gemini" or "local" — no API key required for local)
EMBEDDING_PROVIDER=gemini
EMBEDDING_MODEL=gemini-embedding-001
LOCAL_EMBEDDING_MODEL=BAAI/bge-base-en-v1.5
EMBEDDING_DIMENSIONS=768
CHUNK_SIZE_TOKENS=800
CHUNK_OVERLAP_TOKENS=120

# Auth & Security
AUTH_SECRET_KEY=change-me-in-production
AUTH_TOKEN_EXPIRE_HOURS=24
AUTH_REQUIRED=false
AI_RATE_LIMIT_PER_MINUTE=30
```

## API Endpoints Overview

| Group | Endpoint | Purpose |
| --- | --- | --- |
| Health | `GET /api/health` | Service & PostgreSQL status |
| Auth | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me` | User registration, login & token check |
| Sources | `POST /api/v1/sources`, `GET /api/v1/sources`, `GET/DELETE /api/v1/sources/{id}` | Save, list, view & delete sources |
| Collections | `GET/POST /api/v1/collections`, `GET/PATCH/DELETE /api/v1/collections/{id}`, `POST/DELETE /api/v1/collections/{id}/sources/{source_id}` | Organize saved sources |
| AI | `POST /api/v1/ai/summarize`, `POST /api/v1/ai/chat`, `POST /api/v1/ai/explain` | Summarize, chat & explain selections |
| Ingestion | `POST /api/v1/ingestion/{source_id}`, `GET /api/v1/ingestion/{source_id}/status` | Clean, chunk, embed & store vectors |
| RAG | `POST /api/v1/rag/search`, `POST /api/v1/rag/ask` | Semantic search & cited Q&A |

## Testing & Verification

```bash
cd backend && source .venv/bin/activate && pytest
cd dashboard && npm run build
cd apps/extension && npm run build
```

## Project Isolation

WebMind is a completely independent codebase, environment, database, and Git repository.
