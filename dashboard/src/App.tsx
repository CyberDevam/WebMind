import { useEffect, useState } from 'react'

interface HealthResponse {
  status: 'ok' | 'degraded'
  service: string
  environment: string
  timestamp: string
  database: {
    configured: boolean
    status: 'connected' | 'not_configured' | 'error'
    detail: string
  }
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:8000'

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    ok: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    connected: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    degraded: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    not_configured: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    error: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        styles[status] || 'bg-slate-800 text-slate-300 border-slate-700'
      }`}
    >
      {status.replace('_', ' ')}
    </span>
  )
}

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchHealth = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch(`${API_BASE_URL}/api/health`)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      const data: HealthResponse = await response.json()
      setHealth(data)
    } catch (err) {
      setHealth(null)
      setError(err instanceof Error ? err.message : 'Unable to reach backend API')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchHealth()
  }, [])

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-4xl px-6 py-16">
        <header className="mb-12 flex items-start justify-between gap-4 border-b border-slate-800 pb-8">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-indigo-400">
              WebMind • Day 1 Setup
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-white">
              Your Personal Intelligence Layer for the Internet.
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Independent workspace verification for the dashboard, FastAPI backend, and PostgreSQL connectivity.
            </p>
          </div>
          <button
            onClick={() => void fetchHealth()}
            disabled={loading}
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? 'Checking...' : 'Refresh Status'}
          </button>
        </header>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-medium text-slate-200">Backend API</h2>
              {loading ? (
                <span className="text-xs text-slate-500">Checking...</span>
              ) : health ? (
                <StatusBadge status={health.status} />
              ) : (
                <StatusBadge status="error" />
              )}
            </div>
            <p className="text-xs text-slate-400">
              Endpoint: <code className="text-slate-200">{API_BASE_URL}/api/health</code>
            </p>
            {error && (
              <p className="mt-3 text-xs text-rose-300">
                Could not connect to backend: {error}. Start uvicorn on port 8000 and refresh.
              </p>
            )}
            {health && (
              <p className="mt-3 text-xs text-slate-400">
                Service: <span className="text-slate-200">{health.service}</span> ({health.environment})
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-medium text-slate-200">PostgreSQL Database</h2>
              {loading ? (
                <span className="text-xs text-slate-500">Checking...</span>
              ) : health ? (
                <StatusBadge status={health.database.status} />
              ) : (
                <StatusBadge status="not_configured" />
              )}
            </div>
            <p className="text-xs text-slate-400">
              {health
                ? health.database.detail
                : 'Waiting for backend response to check database connectivity.'}
            </p>
            {health && !health.database.configured && (
              <p className="mt-3 text-xs text-amber-300/90">
                Configure <code className="text-amber-200">DATABASE_URL</code> in{' '}
                <code className="text-amber-200">backend/.env</code>.
              </p>
            )}
          </div>
        </section>

        <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900/40 p-6">
          <h2 className="text-sm font-medium text-slate-200">Next Milestones</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Day 1 establishes the repository, API health check, and dashboard connectivity. Day 2 will introduce the Chrome Extension (Manifest V3 Side Panel) and webpage content extraction.
          </p>
        </section>
      </div>
    </div>
  )
}
