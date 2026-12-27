# WebMind

> **Your Personal Intelligence Layer for the Internet.**

WebMind is an independent AI-powered browser companion and personal knowledge management platform built for developers and students.

## Repository Structure

```text
WebMind/
├── backend/       # FastAPI + SQLAlchemy + PostgreSQL (pgvector) API
├── dashboard/     # React + TypeScript + Vite + Tailwind CSS web workspace
├── extension/     # Chrome Extension (Manifest V3 + Side Panel) — Day 2
└── docs/          # Architecture notes and development log
```

## Quick Start (Day 1)

### Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Health check: `http://localhost:8000/api/health`

### Dashboard
```bash
cd dashboard
npm install
cp .env.example .env
npm run dev
```

Dashboard: `http://localhost:5173`

## Testing

```bash
cd backend
source .venv/bin/activate
pytest
```

## Isolation Notice

WebMind is a completely independent codebase, environment, database, and Git repository.
