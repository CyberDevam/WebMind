import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CommandPalette } from './components/CommandPalette'
import { ProfileMenu } from './components/ProfileMenu'
import { MobileNav, Sidebar, type Page } from './components/Sidebar'
import { ErrorBanner, Toast } from './components/ui'
import { useAuth } from './context/AuthContext'
import { AssistantPage } from './pages/AssistantPage'
import { AuthPage } from './pages/AuthPage'
import { CollectionsPage } from './pages/CollectionsPage'
import { ExtensionPage } from './pages/ExtensionPage'
import { LibraryPage } from './pages/LibraryPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { OverviewPage } from './pages/OverviewPage'
import { SearchPage } from './pages/SearchPage'
import { SettingsPage } from './pages/SettingsPage'
import { SourceDetailPage } from './pages/SourceDetailPage'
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

const PAGE_PATHS: Record<Page, string> = {
  overview: '/overview',
  library: '/library',
  detail: '/library',
  collections: '/collections',
  search: '/search',
  assistant: '/assistant',
  extension: '/extension',
  settings: '/settings',
}

function pathToPage(pathname: string): Page | 'not_found' {
  if (pathname === '/' || pathname === '/overview' || pathname === '/login') return 'overview'
  if (pathname === '/library') return 'library'
  if (/^\/library\/\d+$/.test(pathname)) return 'detail'
  if (pathname === '/collections' || /^\/collections\/\d+$/.test(pathname)) return 'collections'
  if (pathname === '/search') return 'search'
  if (pathname === '/assistant') return 'assistant'
  if (pathname === '/extension') return 'extension'
  if (pathname === '/settings' || pathname.startsWith('/settings/')) return 'settings'
  return 'not_found'
}

export default function App() {
  const { status: authStatus, user, error: authError, setAuthenticated, signOut, retry } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const resolvedPage = pathToPage(location.pathname)
  const page: Page = resolvedPage === 'not_found' ? 'overview' : resolvedPage
  const setPage = (next: Page) => {
    navigate(PAGE_PATHS[next])
  }
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [sources, setSources] = useState<Source[]>([])
  const [collections, setCollections] = useState<Collection[]>([])
  const [loading, setLoading] = useState(true)
  const [globalError, setGlobalError] = useState<string | null>(null)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(
    null,
  )

  // Command palette (Cmd+K)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState('')

  // Hero quick ask
  const [heroQuestion, setHeroQuestion] = useState('')

  // Library state
  const [libQuery, setLibQuery] = useState('')
  const [libStatus, setLibStatus] = useState('all')
  const [libSort, setLibSort] = useState<'newest' | 'oldest'>('newest')
  const [libView, setLibView] = useState<'list' | 'grid'>('grid')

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

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type })
  }

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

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

  const handleSignOut = () => {
    signOut()
    setSources([])
    setCollections([])
    setActiveSource(null)
    setActiveCollection(null)
    setAssistantMessages([])
    setSearchResults([])
    setPage('overview')
    setGlobalError(null)
  }

  useEffect(() => {
    if (user) {
      void refreshAll()
    }
  }, [user])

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
    navigate(`/library/${id}`)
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
      showToast('Source deleted')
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
      showToast('Source processed for RAG')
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
      showToast('Summary generated')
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
      showToast('Collection created')
    } catch (err) {
      setColError(err instanceof Error ? err.message : 'Could not create collection.')
    }
  }

  const handleUpdateCollection = async (id: number, name: string, description: string) => {
    setColError(null)
    try {
      const updated = await api.updateCollection(id, name, description || undefined)
      setCollections((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
      if (activeCollection?.id === id) {
        setActiveCollection((prev) =>
          prev ? { ...prev, name: updated.name, description: updated.description } : prev,
        )
      }
      showToast('Collection updated')
    } catch (err) {
      setColError(err instanceof Error ? err.message : 'Could not update collection.')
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
      showToast('Collection deleted')
    } catch (err) {
      setColError(err instanceof Error ? err.message : 'Could not delete collection.')
    }
  }

  const handleToggleCollectionSource = async (
    collectionId: number,
    sourceId: number,
    inside: boolean,
  ) => {
    setColError(null)
    try {
      const updated = inside
        ? await api.removeSourceFromCollection(collectionId, sourceId)
        : await api.addSourceToCollection(collectionId, sourceId)
      setActiveCollection(updated)
      setCollections((prev) =>
        prev.map((c) => (c.id === updated.id ? { ...c, source_count: updated.source_count } : c)),
      )
      showToast(inside ? 'Removed from collection' : 'Added to collection', 'info')
    } catch (err) {
      setColError(err instanceof Error ? err.message : 'Could not update collection sources.')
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

  if (authStatus === 'INITIALIZING' || authStatus === 'REFRESHING') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F6F2] text-[#171717]">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#171717] bg-[#171717] text-base font-extrabold text-[#D7FF75] shadow-[2.5px_2.5px_0px_#6755E8]">
          W
        </div>
        <div className="mt-4 flex items-center gap-2 text-xs font-medium text-[#777777]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6755E8]" />
          {authStatus === 'REFRESHING' ? 'Refreshing session…' : 'Verifying session…'}
        </div>
      </div>
    )
  }

  if (authStatus === 'ERROR' && !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F6F2] px-4 text-center text-[#171717]">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#171717] bg-[#171717] text-base font-extrabold text-[#D7FF75]">
          W
        </div>
        <p className="font-display mt-4 text-base font-bold">Unable to verify session</p>
        <p className="mt-1 max-w-xs text-xs text-[#777777]">{authError}</p>
        <button
          onClick={retry}
          className="mt-4 rounded-xl border border-[#171717] bg-[#6755E8] px-4 py-2 text-xs font-semibold text-white shadow-brutal-sm"
        >
          Retry
        </button>
      </div>
    )
  }

  if (!user) {
    return (
      <>
        <AuthPage
          onAuthenticated={(authenticatedUser) => {
            setAuthenticated(authenticatedUser)
            setPage('overview')
            showToast(`Welcome, ${authenticatedUser.full_name || authenticatedUser.email}`)
          }}
        />
        {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      </>
    )
  }

  return (
    <div className="flex min-h-screen bg-[#F6F6F2] text-[#171717]">
      <Sidebar
        page={page}
        onNavigate={setPage}
        onOpenCmd={() => {
          setCmdOpen(true)
          setCmdQuery('')
        }}
        onRefresh={() => void refreshAll()}
        loading={loading}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        counts={{ sources: stats.totalSources, collections: stats.totalCollections }}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav
          page={page}
          onNavigate={setPage}
          onOpenCmd={() => {
            setCmdOpen(true)
            setCmdQuery('')
          }}
        />

        {/* Compact Top Bar with Profile Menu */}
        <div className="flex items-center justify-end border-b border-[#E4E4DE] bg-[#FBFBF9]/80 px-4 py-2.5 backdrop-blur-md sm:px-6 md:px-10">
          <ProfileMenu user={user} onSignOut={handleSignOut} />
        </div>

        <main className="flex-1 px-4 py-6 sm:px-6 md:px-10 md:py-8">
          {globalError && (
            <div className="mx-auto mb-5 max-w-6xl">
              <ErrorBanner message={globalError} onDismiss={() => setGlobalError(null)} />
            </div>
          )}

          {resolvedPage === 'not_found' && (
            <NotFoundPage onGoHome={() => navigate('/overview')} />
          )}

          {resolvedPage !== 'not_found' && page === 'overview' && (
            <OverviewPage
              heroQuestion={heroQuestion}
              onHeroQuestionChange={setHeroQuestion}
              onSubmitHeroAsk={submitHeroAsk}
              stats={stats}
              sources={sources}
              onOpenSource={(id) => void openSourceDetail(id)}
              onNavigate={setPage}
              loading={loading}
            />
          )}

          {page === 'library' && (
            <LibraryPage
              sources={filteredSources}
              query={libQuery}
              onQueryChange={setLibQuery}
              status={libStatus}
              onStatusChange={setLibStatus}
              sort={libSort}
              onSortChange={setLibSort}
              view={libView}
              onViewChange={setLibView}
              onOpenSource={(id) => void openSourceDetail(id)}
              onDeleteSource={(id) => void handleDeleteSource(id)}
            />
          )}

          {page === 'detail' && activeSource && (
            <SourceDetailPage
              source={activeSource}
              summary={summary}
              summaryLoading={summaryLoading}
              ingestLoading={ingestLoading}
              error={detailError}
              chat={sourceChat}
              question={sourceQuestion}
              chatLoading={sourceChatLoading}
              onBack={() => setPage('library')}
              onIngest={(force) => void handleIngest(force)}
              onDelete={(id) => void handleDeleteSource(id)}
              onGenerateSummary={() => void handleGenerateSummary()}
              onQuestionChange={setSourceQuestion}
              onAskSource={() => void handleSourceChat()}
            />
          )}

          {page === 'collections' && (
            <CollectionsPage
              collections={collections}
              sources={sources}
              activeCollection={activeCollection}
              error={colError}
              newName={newColName}
              newDesc={newColDesc}
              onNewNameChange={setNewColName}
              onNewDescChange={setNewColDesc}
              onCreate={() => void handleCreateCollection()}
              onOpen={(id) => void handleOpenCollection(id)}
              onDelete={(id) => void handleDeleteCollection(id)}
              onUpdate={handleUpdateCollection}
              onToggleSource={handleToggleCollectionSource}
            />
          )}

          {page === 'search' && (
            <SearchPage
              query={searchQuery}
              results={searchResults}
              loading={searchLoading}
              error={searchError}
              onQueryChange={setSearchQuery}
              onSearch={(override) => void handleSearch(override)}
              onOpenSource={(id) => void openSourceDetail(id)}
            />
          )}

          {page === 'assistant' && (
            <AssistantPage
              messages={assistantMessages}
              input={assistantInput}
              loading={assistantLoading}
              error={assistantError}
              onInputChange={setAssistantInput}
              onSend={(override) => void handleAskAssistant(override)}
              onClear={() => setAssistantMessages([])}
              onOpenSource={(id) => void openSourceDetail(id)}
            />
          )}

          {page === 'extension' && <ExtensionPage />}

          {page === 'settings' && (
            <SettingsPage
              apiBaseUrl={API_BASE_URL}
              health={health}
              loading={loading}
              onRefresh={() => void refreshAll()}
            />
          )}
        </main>
      </div>

      <CommandPalette
        open={cmdOpen}
        query={cmdQuery}
        onQueryChange={setCmdQuery}
        onClose={() => setCmdOpen(false)}
        onNavigate={setPage}
        onOpenSource={(id) => void openSourceDetail(id)}
        sources={sources}
      />

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  )
}
