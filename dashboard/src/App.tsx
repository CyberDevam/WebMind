import { useEffect, useMemo, useState } from 'react'
import { API_BASE_URL, api } from './services/api'
import type {
  ChatMessage,
  Collection,
  CollectionDetail,
  HealthResponse,
  RetrievalResult,
  Source,
  SummaryResult,
} from './types'

type Page = 'overview' | 'library' | 'detail' | 'collections' | 'search' | 'assistant' | 'settings'

const EXCERPT_LIMIT = 800

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function StatusDot({ status }: { status: string }) {
  const dotColor: Record<string, string> = {
    completed: 'bg-emerald-500',
    connected: 'bg-emerald-500',
    ok: 'bg-emerald-500',
    processing: 'bg-indigo-500 animate-pulse',
    pending: 'bg-slate-300',
    degraded: 'bg-amber-400',
    failed: 'bg-rose-500',
    error: 'bg-rose-500',
  }
  const label = status === 'pending' ? 'Not processed' : status
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium capitalize text-slate-600">
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor[status] || 'bg-slate-300'}`} />
      {label}
    </span>
  )
}

function formatExcerpt(text: string): string {
  const cleaned = text.trim()
  if (cleaned.length <= EXCERPT_LIMIT) return cleaned
  return `${cleaned.slice(0, EXCERPT_LIMIT).trim()}…`
}

const SUGGESTED_QUESTIONS = [
  'Summarize the main ideas across my saved articles.',
  'What technical concepts appear most often in my library?',
  'Compare two sources I have saved.',
]

export default function App() {
  const [page, setPage] = useState<Page>('overview')
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [sources, setSources] = useState<Source[]>([])
  const [collections, setCollections] = useState<Collection[]>([])
  const [loading, setLoading] = useState(true)
  const [globalError, setGlobalError] = useState<string | null>(null)

  // Command palette (Cmd+K)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState('')

  // Hero quick ask
  const [heroQuestion, setHeroQuestion] = useState('')

  // Library state
  const [libQuery, setLibQuery] = useState('')
  const [libStatus, setLibStatus] = useState('all')
  const [libSort, setLibSort] = useState<'newest' | 'oldest'>('newest')
  const [libView, setLibView] = useState<'list' | 'grid'>('list')

  // Source detail state
  const [activeSource, setActiveSource] = useState<Source | null>(null)
  const [summary, setSummary] = useState<SummaryResult | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [ingestLoading, setIngestLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [sourceChat, setSourceChat] = useState<ChatMessage[]>([])
  const [sourceQuestion, setSourceQuestion] = useState('')
  const [sourceChatLoading, setSourceChatLoading] = useState(false)

  // Collections state
  const [newColName, setNewColName] = useState('')
  const [newColDesc, setNewColDesc] = useState('')
  const [activeCollection, setActiveCollection] = useState<CollectionDetail | null>(null)
  const [colError, setColError] = useState<string | null>(null)

  // Smart search state
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<RetrievalResult[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  // Assistant state
  const [assistantMessages, setAssistantMessages] = useState<ChatMessage[]>([])
  const [assistantInput, setAssistantInput] = useState('')
  const [assistantLoading, setAssistantLoading] = useState(false)
  const [assistantError, setAssistantError] = useState<string | null>(null)

  const refreshAll = async () => {
    setLoading(true)
    setGlobalError(null)
    try {
      const [h, s, c] = await Promise.all([
        api.getHealth().catch(() => null),
        api.listSources(),
        api.listCollections(),
      ])
      setHealth(h)
      setSources(s)
      setCollections(c)
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Unable to load dashboard data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refreshAll()
  }, [])

  // Keyboard shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((prev) => !prev)
        setCmdQuery('')
      } else if (e.key === 'Escape') {
        setCmdOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const openSourceDetail = async (id: number) => {
    setCmdOpen(false)
    setPage('detail')
    setDetailError(null)
    setSummary(null)
    setSourceChat([])
    setSourceQuestion('')
    try {
      const src = await api.getSource(id)
      setActiveSource(src)
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Could not load source.')
    }
  }

  const handleDeleteSource = async (id: number) => {
    if (!window.confirm('Delete this saved source and all its vector chunks?')) return
    try {
      await api.deleteSource(id)
      setSources((prev) => prev.filter((s) => s.id !== id))
      if (activeSource?.id === id) {
        setActiveSource(null)
        setPage('library')
      }
      void refreshAll()
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Failed to delete source.')
    }
  }

  const handleIngest = async (force = false) => {
    if (!activeSource) return
    setIngestLoading(true)
    setDetailError(null)
    try {
      await api.ingestSource(activeSource.id, force)
      const updated = await api.getSource(activeSource.id)
      setActiveSource(updated)
      setSources((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Ingestion failed.')
    } finally {
      setIngestLoading(false)
    }
  }

  const handleGenerateSummary = async () => {
    if (!activeSource) return
    setSummaryLoading(true)
    setDetailError(null)
    try {
      const res = await api.summarizeSource(activeSource.id)
      setSummary(res)
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Summarization failed.')
    } finally {
      setSummaryLoading(false)
    }
  }

  const handleSourceChat = async () => {
    if (!activeSource || !sourceQuestion.trim()) return
    const q = sourceQuestion.trim()
    const history = sourceChat.map(({ role, content }) => ({ role, content }))
    setSourceChat((prev) => [...prev, { role: 'user', content: q }])
    setSourceQuestion('')
    setSourceChatLoading(true)
    setDetailError(null)
    try {
      const res = await api.chatSource(activeSource.id, q, history)
      setSourceChat((prev) => [...prev, { role: 'assistant', content: res.answer }])
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Chat request failed.')
    } finally {
      setSourceChatLoading(false)
    }
  }

  const handleCreateCollection = async () => {
    if (!newColName.trim()) return
    setColError(null)
    try {
      const created = await api.createCollection(newColName.trim(), newColDesc.trim() || undefined)
      setCollections((prev) => [created, ...prev])
      setNewColName('')
      setNewColDesc('')
    } catch (err) {
      setColError(err instanceof Error ? err.message : 'Could not create collection.')
    }
  }

  const handleOpenCollection = async (id: number) => {
    setColError(null)
    try {
      const detail = await api.getCollection(id)
      setActiveCollection(detail)
    } catch (err) {
      setColError(err instanceof Error ? err.message : 'Could not load collection.')
    }
  }

  const handleDeleteCollection = async (id: number) => {
    if (!window.confirm('Delete this collection? Saved sources will not be deleted.')) return
    try {
      await api.deleteCollection(id)
      setCollections((prev) => prev.filter((c) => c.id !== id))
      if (activeCollection?.id === id) setActiveCollection(null)
    } catch (err) {
      setColError(err instanceof Error ? err.message : 'Could not delete collection.')
    }
  }

  const handleSearch = async (override?: string) => {
    const q = (override ?? searchQuery).trim()
    if (!q) return
    setSearchLoading(true)
    setSearchError(null)
    try {
      const res = await api.ragSearch(q, 8)
      setSearchResults(res.results)
    } catch (err) {
      setSearchResults([])
      setSearchError(err instanceof Error ? err.message : 'Search failed.')
    } finally {
      setSearchLoading(false)
    }
  }

  const handleAskAssistant = async (override?: string) => {
    const q = (override ?? assistantInput).trim()
    if (!q) return
    setAssistantMessages((prev) => [...prev, { role: 'user', content: q }])
    if (!override) setAssistantInput('')
    setAssistantLoading(true)
    setAssistantError(null)
    try {
      const res = await api.ragAsk(q, 5)
      setAssistantMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.answer, citations: res.citations },
      ])
    } catch (err) {
      setAssistantError(err instanceof Error ? err.message : 'Assistant request failed.')
    } finally {
      setAssistantLoading(false)
    }
  }

  const submitHeroAsk = () => {
    const q = heroQuestion.trim()
    if (!q) return
    setHeroQuestion('')
    setPage('assistant')
    void handleAskAssistant(q)
  }

  const stats = useMemo(() => {
    const processed = sources.filter((s) => s.ingestion_status === 'completed').length
    const chunks = sources.reduce((acc, s) => acc + (s.total_chunks || 0), 0)
    return {
      totalSources: sources.length,
      processedSources: processed,
      totalChunks: chunks,
      totalCollections: collections.length,
    }
  }, [sources, collections])

  const filteredSources = useMemo(() => {
    let list = [...sources]
    if (libQuery.trim()) {
      const q = libQuery.toLowerCase()
      list = list.filter((s) => s.title.toLowerCase().includes(q) || s.url.toLowerCase().includes(q))
    }
    if (libStatus !== 'all') {
      list = list.filter((s) => s.ingestion_status === libStatus)
    }
    list.sort((a, b) => {
      const ta = new Date(a.created_at).getTime()
      const tb = new Date(b.created_at).getTime()
      return libSort === 'newest' ? tb - ta : ta - tb
    })
    return list
  }, [sources, libQuery, libStatus, libSort])

  const cmdMatches = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase()
    const matchedSources = sources
      .filter((s) => !q || s.title.toLowerCase().includes(q) || s.url.toLowerCase().includes(q))
      .slice(0, 6)
    return matchedSources
  }, [sources, cmdQuery])

  const navItems: { id: Page; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'library', label: 'Library', count: stats.totalSources },
    { id: 'collections', label: 'Collections', count: stats.totalCollections },
    { id: 'search', label: 'Smart Search' },
    { id: 'assistant', label: 'AI Assistant' },
    { id: 'settings', label: 'Settings' },
  ]

  return (
    <div className="flex min-h-screen bg-[#FAFAFA] text-slate-900">
      {/* Calm Light Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white md:flex md:flex-col">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-600 text-xs font-semibold text-white">
            W
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900">WebMind</span>
        </div>

        {/* Cmd+K trigger */}
        <div className="p-3 pb-1">
          <button
            onClick={() => {
              setCmdOpen(true)
              setCmdQuery('')
            }}
            className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-500 transition hover:border-slate-300 hover:bg-white"
          >
            <span>Quick search…</span>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
              ⌘K
            </kbd>
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 p-2.5">
          {navItems.map((item) => {
            const active = page === item.id || (page === 'detail' && item.id === 'library')
            return (
              <button
                key={item.id}
                onClick={() => setPage(item.id)}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[13px] font-medium transition ${
                  active
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === 'number' && (
                  <span className="text-[11px] text-slate-400">{item.count}</span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <button
            onClick={() => void refreshAll()}
            className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
          >
            {loading ? 'Refreshing…' : 'Refresh data'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto px-5 py-6 md:px-8 md:py-7">
        {/* Mobile Nav */}
        <div className="mb-4 flex gap-1.5 overflow-x-auto pb-2 md:hidden">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium ${
                page === item.id
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {globalError && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {globalError}
          </div>
        )}

        {/* OVERVIEW */}
        {page === 'overview' && (
          <div className="mx-auto max-w-4xl space-y-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                Your knowledge, connected.
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Ask questions across your saved webpages or jump straight into your library.
              </p>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={heroQuestion}
                onChange={(e) => setHeroQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitHeroAsk()
                }}
                placeholder="Ask your saved knowledge…"
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <button
                onClick={submitHeroAsk}
                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500"
              >
                Ask
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Saved sources', value: stats.totalSources },
                { label: 'Processed', value: stats.processedSources },
                { label: 'Chunks', value: stats.totalChunks },
                { label: 'Collections', value: stats.totalCollections },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-3.5 shadow-sm"
                >
                  <p className="text-xs text-slate-500">{m.label}</p>
                  <p className="mt-1 text-xl font-semibold text-slate-900">{m.value}</p>
                </div>
              ))}
            </div>

            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Recent sources
                </h2>
                <button
                  onClick={() => setPage('library')}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-500"
                >
                  View all
                </button>
              </div>
              {sources.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-500">
                  No webpages saved yet. Capture one using the WebMind Chrome extension.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {sources.slice(0, 6).map((src) => (
                    <div
                      key={src.id}
                      className="flex items-center justify-between gap-4 px-4 py-2.5 transition hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <button
                          onClick={() => void openSourceDetail(src.id)}
                          className="truncate text-left text-sm font-medium text-slate-900 hover:text-indigo-600"
                        >
                          {src.title}
                        </button>
                        <p className="truncate text-xs text-slate-400">
                          {getDomain(src.url)} · {src.total_chunks} chunks
                        </p>
                      </div>
                      <StatusDot status={src.ingestion_status} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* KNOWLEDGE LIBRARY (Dense List / Grid Toggle) */}
        {page === 'library' && (
          <div className="mx-auto max-w-5xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold text-slate-900">Knowledge Library</h1>
                <p className="text-xs text-slate-500">{filteredSources.length} saved sources</p>
              </div>
              <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
                <button
                  onClick={() => setLibView('list')}
                  className={`rounded px-2.5 py-1 font-medium ${
                    libView === 'list' ? 'bg-slate-100 text-slate-900' : 'text-slate-500'
                  }`}
                >
                  List
                </button>
                <button
                  onClick={() => setLibView('grid')}
                  className={`rounded px-2.5 py-1 font-medium ${
                    libView === 'grid' ? 'bg-slate-100 text-slate-900' : 'text-slate-500'
                  }`}
                >
                  Grid
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={libQuery}
                onChange={(e) => setLibQuery(e.target.value)}
                placeholder="Filter by title or URL…"
                className="flex-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <select
                value={libStatus}
                onChange={(e) => setLibStatus(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value="all">All statuses</option>
                <option value="completed">Completed</option>
                <option value="pending">Not processed</option>
                <option value="processing">Processing</option>
                <option value="failed">Failed</option>
              </select>
              <select
                value={libSort}
                onChange={(e) => setLibSort(e.target.value as 'newest' | 'oldest')}
                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
              </select>
            </div>

            {filteredSources.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                No matching saved sources found.
              </div>
            ) : libView === 'list' ? (
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
                <div className="hidden grid-cols-12 border-b border-slate-100 bg-slate-50 px-4 py-2 text-[11px] font-medium text-slate-500 sm:grid">
                  <div className="col-span-5">Title</div>
                  <div className="col-span-2">Domain</div>
                  <div className="col-span-2">Status</div>
                  <div className="col-span-1 text-right">Chunks</div>
                  <div className="col-span-2 text-right">Actions</div>
                </div>
                <div className="divide-y divide-slate-100">
                  {filteredSources.map((src) => (
                    <div
                      key={src.id}
                      className="group grid grid-cols-1 items-center gap-2 px-4 py-2.5 text-sm transition hover:bg-slate-50 sm:grid-cols-12"
                    >
                      <button
                        onClick={() => void openSourceDetail(src.id)}
                        className="col-span-5 truncate text-left font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {src.title}
                      </button>
                      <span className="col-span-2 truncate text-xs text-slate-500">
                        {getDomain(src.url)}
                      </span>
                      <div className="col-span-2">
                        <StatusDot status={src.ingestion_status} />
                      </div>
                      <span className="col-span-1 text-right text-xs text-slate-500">
                        {src.total_chunks}
                      </span>
                      <div className="col-span-2 flex justify-end gap-2.5 text-xs opacity-80 group-hover:opacity-100">
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-indigo-600 hover:underline"
                        >
                          Open
                        </a>
                        <button
                          onClick={() => void handleDeleteSource(src.id)}
                          className="font-medium text-rose-600 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredSources.map((src) => (
                  <div
                    key={src.id}
                    className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-medium text-slate-500">
                          {getDomain(src.url)}
                        </span>
                        <StatusDot status={src.ingestion_status} />
                      </div>
                      <button
                        onClick={() => void openSourceDetail(src.id)}
                        className="mt-2 line-clamp-2 text-left text-sm font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {src.title}
                      </button>
                      <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">
                        {formatExcerpt(src.description || src.content)}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px]">
                      <span className="text-slate-400">{src.total_chunks} chunks</span>
                      <div className="flex gap-2.5">
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-indigo-600 hover:underline"
                        >
                          Open
                        </a>
                        <button
                          onClick={() => void handleDeleteSource(src.id)}
                          className="font-medium text-rose-600 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SPLIT-PANE SOURCE DETAIL */}
        {page === 'detail' && activeSource && (
          <div className="mx-auto max-w-6xl space-y-4">
            <button
              onClick={() => setPage('library')}
              className="text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              ← Back to Library
            </button>

            <div className="grid gap-5 lg:grid-cols-12">
              {/* Left Pane: Reader / Extracted Excerpt (500–800 chars) */}
              <div className="space-y-4 lg:col-span-7">
                <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">
                      {getDomain(activeSource.url)}
                    </span>
                    <StatusDot status={activeSource.ingestion_status} />
                  </div>
                  <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900">
                    {activeSource.title}
                  </h1>
                  <a
                    href={activeSource.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 block break-all text-xs text-indigo-600 hover:underline"
                  >
                    {activeSource.url}
                  </a>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                    <button
                      onClick={() => void handleIngest(activeSource.ingestion_status === 'completed')}
                      disabled={ingestLoading}
                      className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {ingestLoading
                        ? 'Processing…'
                        : activeSource.ingestion_status === 'completed'
                          ? 'Reprocess'
                          : 'Process for RAG'}
                    </button>
                    <button
                      onClick={() => void handleDeleteSource(activeSource.id)}
                      className="rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                    >
                      Delete
                    </button>
                  </div>

                  <div className="mt-4 flex gap-5 text-xs text-slate-500">
                    <span>Chunks: <strong className="text-slate-900">{activeSource.total_chunks}</strong></span>
                    <span>Tokens: <strong className="text-slate-900">{activeSource.total_tokens}</strong></span>
                    <span>Saved: <strong className="text-slate-900">{new Date(activeSource.created_at).toLocaleDateString()}</strong></span>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Extracted excerpt
                    </h2>
                    <span className="text-[11px] text-slate-400">
                      {Math.min(activeSource.content.length, EXCERPT_LIMIT)} of{' '}
                      {activeSource.content.length.toLocaleString()} chars
                    </span>
                  </div>
                  <p className="mt-3 max-w-[65ch] whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                    {formatExcerpt(activeSource.content.replace(/(\r?\n\s*)+/g, '\n').trim().slice(0,200))}...
                  </p>
                  <a
                    href={activeSource.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-block text-xs font-medium text-indigo-600 hover:underline"
                  >
                    Read full article on {getDomain(activeSource.url)} →
                  </a>
                </div>
              </div>

              {/* Right Pane: Docked AI Summary & Contextual Chat */}
              <div className="space-y-4 lg:col-span-5">
                {detailError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {detailError}
                  </p>
                )}

                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">AI Summary</h2>
                    <button
                      onClick={() => void handleGenerateSummary()}
                      disabled={summaryLoading}
                      className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                    >
                      {summaryLoading ? 'Generating…' : summary ? 'Regenerate' : 'Generate'}
                    </button>
                  </div>
                  {summary ? (
                    <div className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700">
                      <p>{summary.summary}</p>
                      {summary.key_takeaways.length > 0 && (
                        <ul className="list-disc space-y-1 border-t border-slate-100 pt-2 pl-4 text-slate-600">
                          {summary.key_takeaways.map((t, i) => (
                            <li key={i}>{t}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">
                      Generate a concise summary and key takeaways for this source.
                    </p>
                  )}
                </div>

                <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="text-sm font-semibold text-slate-900">Ask this page</h2>
                  <div className="mt-3 max-h-64 min-h-[120px] space-y-2 overflow-y-auto pr-1">
                    {sourceChat.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Ask a question grounded in this webpage’s content.
                      </p>
                    ) : (
                      sourceChat.map((m, i) => (
                        <div
                          key={i}
                          className={`rounded-md px-3 py-2 text-xs leading-relaxed ${
                            m.role === 'user'
                              ? 'ml-6 bg-indigo-600 text-white'
                              : 'mr-4 border border-slate-200 bg-slate-50 text-slate-800'
                          }`}
                        >
                          {m.content}
                        </div>
                      ))
                    )}
                  </div>
                  <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                    <input
                      type="text"
                      value={sourceQuestion}
                      onChange={(e) => setSourceQuestion(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !sourceChatLoading) void handleSourceChat()
                      }}
                      placeholder="Ask a question…"
                      className="flex-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      onClick={() => void handleSourceChat()}
                      disabled={sourceChatLoading || !sourceQuestion.trim()}
                      className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-600 disabled:opacity-50"
                    >
                      {sourceChatLoading ? '…' : 'Ask'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* COLLECTIONS */}
        {page === 'collections' && (
          <div className="mx-auto max-w-4xl space-y-5">
            <h1 className="text-xl font-semibold text-slate-900">Collections</h1>
            {colError && (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {colError}
              </div>
            )}

            <div className="flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
              <input
                type="text"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="Collection name"
                className="flex-1 rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                value={newColDesc}
                onChange={(e) => setNewColDesc(e.target.value)}
                placeholder="Optional description"
                className="flex-1 rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                onClick={() => void handleCreateCollection()}
                disabled={!newColName.trim()}
                className="rounded-md bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Create
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {collections.length === 0 ? (
                <p className="text-sm text-slate-500">No collections yet.</p>
              ) : (
                collections.map((col) => (
                  <div
                    key={col.id}
                    className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          onClick={() => void handleOpenCollection(col.id)}
                          className="text-sm font-semibold text-slate-900 hover:text-indigo-600"
                        >
                          {col.name}
                        </button>
                        {col.description && (
                          <p className="mt-1 text-xs text-slate-500">{col.description}</p>
                        )}
                      </div>
                      <button
                        onClick={() => void handleDeleteCollection(col.id)}
                        className="text-xs font-medium text-rose-600 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                    <p className="mt-3 text-xs text-slate-400">{col.source_count} sources</p>
                  </div>
                ))
              )}
            </div>

            {activeCollection && (
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-900">
                  Manage: {activeCollection.name}
                </h2>
                <div className="mt-3 divide-y divide-slate-100">
                  {sources.map((src) => {
                    const inside = activeCollection.sources.some((s) => s.id === src.id)
                    return (
                      <div key={src.id} className="flex items-center justify-between py-2 text-xs">
                        <span className="truncate text-slate-700">{src.title}</span>
                        <button
                          onClick={async () => {
                            const updated = inside
                              ? await api.removeSourceFromCollection(activeCollection.id, src.id)
                              : await api.addSourceToCollection(activeCollection.id, src.id)
                            setActiveCollection(updated)
                            setCollections((prev) =>
                              prev.map((c) =>
                                c.id === updated.id ? { ...c, source_count: updated.source_count } : c,
                              ),
                            )
                          }}
                          className={`rounded px-2.5 py-1 font-medium ${
                            inside ? 'bg-rose-50 text-rose-700' : 'bg-indigo-50 text-indigo-700'
                          }`}
                        >
                          {inside ? 'Remove' : 'Add'}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SMART SEARCH */}
        {page === 'search' && (
          <div className="mx-auto max-w-4xl space-y-4">
            <h1 className="text-xl font-semibold text-slate-900">Smart Search</h1>
            <div className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !searchLoading) void handleSearch()
                }}
                placeholder="Search concepts across your saved webpages…"
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                onClick={() => void handleSearch()}
                disabled={searchLoading || !searchQuery.trim()}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white shadow-sm disabled:opacity-50"
              >
                {searchLoading ? 'Searching…' : 'Search'}
              </button>
            </div>
            {searchError && (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {searchError}
              </p>
            )}
            <div className="space-y-2.5">
              {searchResults.map((r) => (
                <div
                  key={r.chunk_id}
                  className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      onClick={() => void openSourceDetail(r.source_id)}
                      className="text-sm font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {r.source_title}
                    </button>
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-500">
                      {r.score}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {formatExcerpt(r.content)}
                  </p>
                  <a
                    href={r.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block text-xs font-medium text-indigo-600 hover:underline"
                  >
                    Open original webpage
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI ASSISTANT */}
        {page === 'assistant' && (
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="text-xl font-semibold text-slate-900">AI Assistant</h1>
              {assistantMessages.length > 0 && (
                <button
                  onClick={() => setAssistantMessages([])}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Clear
                </button>
              )}
            </div>
            {assistantError && (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {assistantError}
              </p>
            )}
            <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              {assistantMessages.length === 0 ? (
                <div className="space-y-3 py-6 text-center">
                  <p className="text-sm text-slate-500">
                    Ask anything grounded in your saved knowledge library.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {SUGGESTED_QUESTIONS.map((q) => (
                      <button
                        key={q}
                        onClick={() => void handleAskAssistant(q)}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {assistantMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg p-3.5 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'ml-12 bg-indigo-600 text-white'
                          : 'mr-6 border border-slate-200 bg-slate-50 text-slate-800'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-3 space-y-1 border-t border-slate-200 pt-2.5">
                          <p className="text-[11px] font-medium text-slate-500">Sources</p>
                          {msg.citations.map((c) => (
                            <div
                              key={c.chunk_id}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <button
                                onClick={() => void openSourceDetail(c.source_id)}
                                className="truncate font-medium text-slate-700 hover:text-indigo-600"
                              >
                                [{c.citation_number}] {c.source_title}
                              </button>
                              <a
                                href={c.source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="shrink-0 text-indigo-600 hover:underline"
                              >
                                Open
                              </a>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2 border-t border-slate-100 pt-3">
                <input
                  type="text"
                  value={assistantInput}
                  onChange={(e) => setAssistantInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !assistantLoading) void handleAskAssistant()
                  }}
                  placeholder="Ask a question about your saved webpages…"
                  className="flex-1 rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <button
                  onClick={() => void handleAskAssistant()}
                  disabled={assistantLoading || !assistantInput.trim()}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {assistantLoading ? '…' : 'Send'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {page === 'settings' && (
          <div className="mx-auto max-w-3xl space-y-4">
            <h1 className="text-xl font-semibold text-slate-900">Settings</h1>
            <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 text-sm shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">API Base URL</span>
                <code className="rounded bg-slate-100 px-2 py-0.5 text-xs">{API_BASE_URL}</code>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Backend API</span>
                <StatusDot status={health?.status || 'error'} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">PostgreSQL + pgvector</span>
                <StatusDot status={health?.database.status || 'pending'} />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Command Palette (⌘K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/30 pt-24 backdrop-blur-[1px]"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              autoFocus
              type="text"
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              placeholder="Jump to a page or search saved sources…"
              className="w-full border-b border-slate-100 px-4 py-3 text-sm focus:outline-none"
            />
            <div className="max-h-72 overflow-y-auto p-2">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Pages
              </p>
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setPage(item.id)
                    setCmdOpen(false)
                  }}
                  className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {item.label}
                </button>
              ))}
              {cmdMatches.length > 0 && (
                <>
                  <p className="mt-2 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Sources
                  </p>
                  {cmdMatches.map((src) => (
                    <button
                      key={src.id}
                      onClick={() => void openSourceDetail(src.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-slate-100"
                    >
                      <span className="truncate font-medium text-slate-800">{src.title}</span>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        {getDomain(src.url)}
                      </span>
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
