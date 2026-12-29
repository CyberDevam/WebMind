import { Database, Globe, RefreshCw, Server } from 'lucide-react'
import { AIProvidersSection } from '../components/AIProvidersSection'
import { Button, StatusBadge } from '../components/ui'
import type { HealthResponse } from '../types'

interface SettingsPageProps {
  apiBaseUrl: string
  health: HealthResponse | null
  loading: boolean
  onRefresh: () => void
}

export function SettingsPage({ apiBaseUrl, health, loading, onRefresh }: SettingsPageProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-8">
      <header className="flex items-end justify-between border-b border-[#E4E4DE] pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6755E8]">
            Workspace
          </p>
          <h1 className="font-display mt-1 text-3xl font-extrabold text-[#171717]">Settings</h1>
          <p className="mt-1 text-xs text-[#777777]">
            Live connection status and runtime metadata for your WebMind backend.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={onRefresh} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Recheck
        </Button>
      </header>

      <div className="overflow-hidden rounded-2xl border border-[#E4E4DE] bg-white">
        <div className="divide-y divide-[#EFEFE8]">
          <div className="flex items-center justify-between gap-4 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6F6F2] text-[#171717]">
                <Globe className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#171717]">API Base URL</p>
                <p className="text-xs text-[#777777]">Configured backend endpoint</p>
              </div>
            </div>
            <code className="rounded-lg border border-[#E4E4DE] bg-[#F6F6F2] px-2.5 py-1 text-xs font-medium text-[#171717]">
              {apiBaseUrl}
            </code>
          </div>

          <div className="flex items-center justify-between gap-4 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6F6F2] text-[#171717]">
                <Server className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#171717]">Backend API</p>
                <p className="text-xs text-[#777777]">
                  {health?.service || 'FastAPI service'} · {health?.environment || 'unknown env'}
                </p>
              </div>
            </div>
            <StatusBadge status={health?.status || 'error'} />
          </div>

          <div className="flex items-center justify-between gap-4 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6F6F2] text-[#171717]">
                <Database className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#171717]">PostgreSQL + pgvector</p>
                <p className="text-xs text-[#777777]">
                  {health?.database.detail || 'No database status reported'}
                </p>
              </div>
            </div>
            <StatusBadge status={health?.database.status || 'not_configured'} />
          </div>
        </div>
      </div>

      {health?.timestamp && (
        <p className="text-right text-[11px] text-[#888880]">
          Last checked: {new Date(health.timestamp).toLocaleString()}
        </p>
      )}

      <div className="border-t border-[#E4E4DE] pt-6">
        <AIProvidersSection />
      </div>
    </div>
  )
}
