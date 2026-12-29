import React, { useEffect, useState } from 'react'
import { CheckCircle2, KeyRound, Loader2, Play, Plus, Trash2 } from 'lucide-react'
import { Button, ErrorBanner } from '../components/ui'
import { api } from '../services/api'
import type { AIProviderConfig } from '../types'

const PROVIDER_DEFAULTS: Record<
  AIProviderConfig['provider'],
  { label: string; model: string; placeholder: string }
> = {
  gemini: { label: 'Google Gemini', model: 'gemini-2.5-flash', placeholder: 'AIza...' },
  groq: { label: 'Groq', model: 'openai/gpt-oss-20b', placeholder: 'gsk_...' },
  openrouter: { label: 'OpenRouter', model: 'openrouter/free', placeholder: 'sk-or-...' },
  custom: { label: 'Custom OpenAI-Compatible', model: 'gpt-4o-mini', placeholder: 'sk-...' },
}

export function AIProvidersSection() {
  const [providers, setProviders] = useState<AIProviderConfig[]>([])
  const [selectionMode, setSelectionMode] = useState<'manual' | 'failover' | 'random'>('manual')
  const [modeSaving, setModeSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [testingId, setTestingId] = useState<number | null>(null)

  const [provider, setProvider] = useState<AIProviderConfig['provider']>('gemini')
  const [label, setLabel] = useState('Google Gemini')
  const [model, setModel] = useState('gemini-2.5-flash')
  const [apiKey, setApiKey] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [makeActive, setMakeActive] = useState(true)

  const loadProviders = async () => {
    setLoading(true)
    setError(null)
    try {
      const [list, modeRes] = await Promise.all([
        api.listAIProviders(),
        api.getAISelectionMode().catch(() => ({ mode: 'manual' as const })),
      ])
      setProviders(list)
      setSelectionMode(modeRes.mode)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load AI providers.')
    } finally {
      setLoading(false)
    }
  }

  const handleModeChange = async (next: 'manual' | 'failover' | 'random') => {
    setModeSaving(true)
    setError(null)
    try {
      const res = await api.setAISelectionMode(next)
      setSelectionMode(res.mode)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update selection mode.')
    } finally {
      setModeSaving(false)
    }
  }

  useEffect(() => {
    void loadProviders()
  }, [])

  const onProviderTypeChange = (next: AIProviderConfig['provider']) => {
    setProvider(next)
    setLabel(PROVIDER_DEFAULTS[next].label)
    setModel(PROVIDER_DEFAULTS[next].model)
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!apiKey.trim() || !model.trim() || !label.trim()) return
    setSaving(true)
    setError(null)
    try {
      await api.createAIProvider({
        provider,
        label: label.trim(),
        model: model.trim(),
        api_key: apiKey.trim(),
        base_url: provider === 'custom' ? baseUrl.trim() || null : null,
        is_active: makeActive,
      })
      setApiKey('')
      setBaseUrl('')
      await loadProviders()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save provider.')
    } finally {
      setSaving(false)
    }
  }

  const handleActivate = async (id: number) => {
    setError(null)
    try {
      await api.activateAIProvider(id)
      await loadProviders()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to activate provider.')
    }
  }

  const handleTest = async (id: number) => {
    setTestingId(id)
    setError(null)
    try {
      await api.testAIProvider(id)
      await loadProviders()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection test failed.')
    } finally {
      setTestingId(null)
    }
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm('Remove this AI provider configuration?')) return
    setError(null)
    try {
      await api.deleteAIProvider(id)
      setProviders((prev) => prev.filter((p) => p.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete provider.')
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#171717] bg-[#171717] text-[#D7FF75]">
          <KeyRound className="h-4 w-4" />
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-[#171717]">
            AI Providers (BYOK)
          </h2>
          <p className="text-xs text-[#777777]">
            Connect your own API key for summarization, chat, and RAG answers. Keys are encrypted
            at rest and never shown again. Embeddings stay managed separately.
          </p>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Provider Selection Mode */}
      <div className="rounded-2xl border border-[#E4E4DE] bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-[#171717]">
              Provider selection mode
            </h3>
            <p className="text-[11px] text-[#777777]">
              Controls which configured provider handles summarization, chat, and RAG requests.
            </p>
          </div>
          <span className="rounded-full border border-[#171717]/15 bg-[#D7FF75]/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#171717]">
            {selectionMode === 'manual'
              ? 'Manual selection'
              : selectionMode === 'failover'
                ? 'Automatic failover'
                : 'Automatic selection'}
          </span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {(
            [
              {
                id: 'manual',
                title: 'Manual selection',
                desc: 'You decide exactly which provider and model to use.',
              },
              {
                id: 'failover',
                title: 'Automatic failover',
                desc: 'Try your preferred provider first, then move to the next if it fails.',
              },
              {
                id: 'random',
                title: 'Automatic selection',
                desc: 'Randomly select an eligible provider (may incur costs across providers).',
              },
            ] as const
          ).map((opt) => {
            const active = selectionMode === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                disabled={modeSaving}
                onClick={() => void handleModeChange(opt.id)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-[#171717] bg-[#171717] text-white shadow-[2px_2px_0px_#6755E8]'
                    : 'border-[#E4E4DE] bg-[#F6F6F2] text-[#171717] hover:border-[#171717]'
                }`}
              >
                <p className="text-xs font-bold">{opt.title}</p>
                <p className={`mt-1 text-[11px] leading-relaxed ${active ? 'text-[#C8C8C0]' : 'text-[#777777]'}`}>
                  {opt.desc}
                </p>
              </button>
            )
          })}
        </div>
      </div>

      {/* Add Provider Form */}
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="space-y-3 rounded-2xl border border-[#171717] bg-white p-5 shadow-brutal-sm"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#171717]">Provider</label>
            <select
              value={provider}
              onChange={(e) => onProviderTypeChange(e.target.value as AIProviderConfig['provider'])}
              className="w-full rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3 py-2 text-xs font-medium text-[#171717] focus:border-[#6755E8] focus:outline-none"
            >
              <option value="gemini">Google Gemini</option>
              <option value="groq">Groq</option>
              <option value="openrouter">OpenRouter</option>
              <option value="custom">Custom OpenAI-Compatible</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#171717]">Label</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="My Gemini Key"
              className="w-full rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3 py-2 text-xs text-[#171717] focus:border-[#6755E8] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#171717]">Model</label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={PROVIDER_DEFAULTS[provider].model}
              className="w-full rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3 py-2 text-xs text-[#171717] focus:border-[#6755E8] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#171717]">API Key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={PROVIDER_DEFAULTS[provider].placeholder}
              autoComplete="off"
              className="w-full rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3 py-2 text-xs text-[#171717] focus:border-[#6755E8] focus:outline-none"
            />
          </div>
        </div>

        {provider === 'custom' && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#171717]">
              Base URL (OpenAI-compatible)
            </label>
            <input
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.example.com/v1"
              required
              className="w-full rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3 py-2 text-xs text-[#171717] focus:border-[#6755E8] focus:outline-none"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-[#555550]">
            <input
              type="checkbox"
              checked={makeActive}
              onChange={(e) => setMakeActive(e.target.checked)}
              className="rounded border-[#E4E4DE]"
            />
            Set as active provider
          </label>
          <Button type="submit" variant="brutal" size="sm" disabled={saving || !apiKey.trim()}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5 text-[#D7FF75]" />}
            Add Provider
          </Button>
        </div>
      </form>

      {/* Configured Providers List */}
      <div className="overflow-hidden rounded-2xl border border-[#E4E4DE] bg-white">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#777777]">
            <Loader2 className="h-4 w-4 animate-spin text-[#6755E8]" />
            Loading providers…
          </div>
        ) : providers.length === 0 ? (
          <p className="px-6 py-8 text-center text-xs text-[#777777]">
            No BYOK providers configured yet. Add one above to use your own API key.
          </p>
        ) : (
          <div className="divide-y divide-[#EFEFE8]">
            {providers.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#171717]">{p.label}</span>
                    <span className="rounded-full bg-[#F6F6F2] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#666660]">
                      {p.provider}
                    </span>
                    {p.is_active && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#D7FF75] px-2 py-0.5 text-[10px] font-bold text-[#171717]">
                        <CheckCircle2 className="h-3 w-3" /> Active
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#777777]">
                    Model: <span className="font-medium text-[#171717]">{p.model}</span> · Key:{' '}
                    <code className="rounded bg-[#F6F6F2] px-1.5 py-0.5 text-[11px]">
                      {p.key_hint}
                    </code>
                  </p>
                  {p.last_test_status && (
                    <p
                      className={`mt-1 text-[11px] ${
                        p.last_test_status === 'ok' ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      Last test: {p.last_test_status === 'ok' ? 'Connected' : p.last_test_error || 'Failed'}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleTest(p.id)}
                    disabled={testingId === p.id}
                  >
                    {testingId === p.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    Test
                  </Button>
                  {!p.is_active && (
                    <Button variant="primary" size="sm" onClick={() => void handleActivate(p.id)}>
                      Activate
                    </Button>
                  )}
                  <Button variant="danger" size="sm" onClick={() => void handleDelete(p.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
