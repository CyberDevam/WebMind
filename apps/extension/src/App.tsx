import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Quote,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react'
import { AuthView } from './components/AuthView'
import { ProfileMenu } from './components/ProfileMenu'
import { RichText } from './components/RichText'
import {
  chatWithSource,
  explainSelectedText,
  fetchMe,
  getSessionMeta,
  getStoredToken,
  logoutUser,
  saveSource,
  setSessionMeta,
  setStoredToken,
  setUnauthorizedHandler,
  summarizeSource,
} from './services/api'
import type {
  AuthUser,
  ChatMessage,
  ExplainResult,
  ExplanationLevel,
  ExtractedPage,
  SummaryResult,
} from './types'
import { captureActiveTab } from './utils/extractPage'

type ToastState = {
  kind: 'success' | 'saved' | 'error'
  text: string
} | null

const PREVIEW_CHARS = 320

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function getFaviconUrl(url: string): string | null {
  try {
    const parsed = new URL(url)
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=32`
  } catch {
    return null
  }
}

const SUGGESTED_PROMPTS = [
  'Explain this page',
  'Give me the key takeaways',
  'What should I remember?',
  "Explain this like I'm a beginner",
]

export default function App() {
  const [authChecking, setAuthChecking] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [page, setPage] = useState<ExtractedPage | null>(null)
  const [extractStatus, setExtractStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [extractError, setExtractError] = useState<string | null>(null)
  const [savingMode, setSavingMode] = useState<'webpage' | 'selection' | null>(null)
  const [savedSourceId, setSavedSourceId] = useState<number | null>(null)
  const [toast, setToast] = useState<ToastState>(null)
  const [faviconError, setFaviconError] = useState(false)

  const [previewExpanded, setPreviewExpanded] = useState(false)
  const [summaryExpanded, setSummaryExpanded] = useState(true)

  const [summary, setSummary] = useState<SummaryResult | null>(null)
  const [summarizing, setSummarizing] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)

  const [explainLevel, setExplainLevel] = useState<ExplanationLevel>('beginner')
  const [explaining, setExplaining] = useState(false)
  const [explanation, setExplanation] = useState<ExplainResult | null>(null)

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [question, setQuestion] = useState('')
  const [chatting, setChatting] = useState(false)

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(t)
  }, [toast])

  const refreshContext = async () => {
    setExtractStatus('loading')
    setExtractError(null)
    setAiError(null)
    setFaviconError(false)
    try {
      const extracted = await captureActiveTab()
      setPage((prev) => {
        if (prev && prev.url !== extracted.url) {
          setSavedSourceId(null)
          setSummary(null)
          setExplanation(null)
          setMessages([])
        }
        return extracted
      })
      setExtractStatus('ready')
    } catch (err) {
      setPage(null)
      setExtractStatus('error')
      setExtractError(err instanceof Error ? err.message : 'Unable to read this page.')
    }
  }

  const handleSignOut = () => {
    void logoutUser()
    void setStoredToken(null)
    setUser(null)
    setSavedSourceId(null)
    setSummary(null)
    setExplanation(null)
    setMessages([])
    setAiError(null)
    setToast({ kind: 'saved', text: 'Signed out.' })
  }

  const verifySession = async () => {
    setAuthError(null)
    try {
      const [token, meta] = await Promise.all([getStoredToken(), getSessionMeta()])
      if (!token) {
        await setSessionMeta(null)
        setUser(null)
        setAuthChecking(false)
        return
      }

      // Fast path: immediately hydrate UI from cached non-sensitive metadata
      if (meta && meta.expiresAt > Date.now()) {
        setUser(meta.user)
        setAuthChecking(false)
        // Non-blocking background verification against backend
        void fetchMe()
          .then(async (fresh) => {
            setUser(fresh)
            await setSessionMeta({ user: fresh, expiresAt: meta.expiresAt })
          })
          .catch(async (err) => {
            const status = (err as Error & { status?: number })?.status
            if (status === 401) {
              await setStoredToken(null)
              await setSessionMeta(null)
              setUser(null)
            }
          })
        return
      }

      setAuthChecking(true)
      const me = await fetchMe()
      setUser(me)
      await setSessionMeta({ user: me, expiresAt: Date.now() + 86400 * 1000 })
    } catch (err) {
      const status = (err as Error & { status?: number })?.status
      if (status === 401) {
        await setStoredToken(null)
        await setSessionMeta(null)
        setUser(null)
      } else {
        setAuthError(err instanceof Error ? err.message : 'Unable to reach authentication server.')
      }
    } finally {
      setAuthChecking(false)
    }
  }

  useEffect(() => {
    setUnauthorizedHandler(() => {
      handleSignOut()
      setToast({ kind: 'error', text: 'Session expired. Please sign in again.' })
    })
    return () => setUnauthorizedHandler(null)
  }, [])

  useEffect(() => {
    void verifySession()
  }, [])

  useEffect(() => {
    if (user) {
      void refreshContext()
    }
  }, [user])

  const handleSave = async (mode: 'webpage' | 'selection') => {
    if (!page) return
    const contentToSave = mode === 'selection' ? page.selectedText : page.content
    if (!contentToSave) {
      setToast({
        kind: 'error',
        text: mode === 'selection' ? 'No text selected on the page.' : 'No readable content found.',
      })
      return
    }

    setSavingMode(mode)
    try {
      const result = await saveSource({
        title: mode === 'selection' ? `${page.title} (Selection)` : page.title,
        url: page.url,
        content: contentToSave,
        description: page.description || undefined,
        selected_text: page.selectedText || undefined,
        source_type: mode,
        captured_at: page.capturedAt,
      })
      if (result.id) setSavedSourceId(result.id)
      setToast({
        kind: result.status === 'saved' ? 'success' : 'saved',
        text:
          result.status === 'saved'
            ? `Saved to Knowledge · #${result.id}`
            : `Already saved · #${result.id}`,
      })
    } catch (err) {
      setToast({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to save source.',
      })
    } finally {
      setSavingMode(null)
    }
  }

  const handleSummarize = async () => {
    if (!savedSourceId) return
    setSummarizing(true)
    setAiError(null)
    setSummaryExpanded(true)
    try {
      const result = await summarizeSource(savedSourceId)
      setSummary(result)
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Summarization failed.')
    } finally {
      setSummarizing(false)
    }
  }

  const handleExplain = async () => {
    if (!savedSourceId || !page?.selectedText) return
    setExplaining(true)
    setAiError(null)
    try {
      const result = await explainSelectedText(savedSourceId, page.selectedText, explainLevel)
      setExplanation(result)
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Explanation failed.')
    } finally {
      setExplaining(false)
    }
  }

  const handleSendChat = async (preset?: string) => {
    const text = (preset ?? question).trim()
    if (!savedSourceId || !text) return
    const userMessage: ChatMessage = { role: 'user', content: text }
    const nextHistory = [...messages, userMessage]
    setMessages(nextHistory)
    if (!preset) setQuestion('')
    setChatting(true)
    setAiError(null)
    try {
      const result = await chatWithSource(savedSourceId, text, messages)
      setMessages([
        ...nextHistory,
        { role: 'assistant', content: result.answer, grounded: result.grounded },
      ])
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Chat request failed.')
    } finally {
      setChatting(false)
    }
  }

  const favicon = page && !faviconError ? getFaviconUrl(page.url) : null

  const statusConfig = {
    ready: { dot: 'bg-[#D7FF75]', label: 'Ready' },
    loading: { dot: 'bg-[#7965F5] animate-pulse', label: 'Reading' },
    error: { dot: 'bg-rose-400', label: 'Error' },
    idle: { dot: 'bg-[#666670]', label: 'Idle' },
  }[extractStatus]

  if (authChecking) {
    return (
      <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#111113] text-[#F5F5F2]">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#33333B] bg-[#1B1B20] text-base font-extrabold text-[#D7FF75] shadow-[2px_2px_0px_#7965F5]">
          W
        </div>
        <div className="mt-3 flex items-center gap-2 text-[11px] text-[#A2A2AA]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7965F5]" />
          Verifying session…
        </div>
      </div>
    )
  }

  if (authError && !user) {
    return (
      <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#111113] px-4 text-center text-[#F5F5F2]">
        <AlertCircle className="mb-3 h-7 w-7 text-rose-400" />
        <p className="font-display text-sm font-bold">Connection unavailable</p>
        <p className="mt-1 text-[11px] leading-relaxed text-[#A2A2AA]">{authError}</p>
        <button
          onClick={() => void verifySession()}
          className="mt-4 rounded-xl bg-[#7965F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6A55E8]"
        >
          Retry
        </button>
      </div>
    )
  }

  if (!user) {
    return (
      <>
        <AuthView onAuthenticated={(u) => setUser(u)} />
        {toast && (
          <div
            className={`fixed bottom-3 left-3 right-3 z-50 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-medium shadow-lg backdrop-blur-md ${
              toast.kind === 'error'
                ? 'border-rose-500/40 bg-[#1B1B20]/95 text-rose-200'
                : 'border-[#D7FF75]/40 bg-[#1B1B20]/95 text-[#D7FF75]'
            }`}
          >
            <span className="truncate">{toast.text}</span>
            <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
      </>
    )
  }

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[#111113] text-[#F5F5F2]">
      {/* Compact Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#33333B] bg-[#111113]/85 px-3.5 py-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#33333B] bg-[#1B1B20] text-xs font-extrabold text-[#D7FF75] shadow-[1.5px_1.5px_0px_#7965F5]">
            W
          </div>
          <div className="min-w-0 leading-tight">
            <h1 className="font-display truncate text-[13px] font-bold tracking-tight text-[#F5F5F2]">
              WebMind
            </h1>
            <p className="truncate text-[10px] text-[#A2A2AA]">Your intelligence layer</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            title={statusConfig.label}
            className={`h-2 w-2 rounded-full ${statusConfig.dot}`}
          />
          <button
            onClick={() => void refreshContext()}
            disabled={extractStatus === 'loading'}
            title="Refresh page context"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#33333B] bg-[#1B1B20] text-[#A2A2AA] transition hover:border-[#7965F5] hover:text-[#F5F5F2] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${extractStatus === 'loading' ? 'animate-spin text-[#7965F5]' : ''}`} />
          </button>
          <ProfileMenu user={user} onSignOut={handleSignOut} />
        </div>
      </header>

      <main className="flex-1 space-y-3 p-3">
        {/* Extraction Error */}
        {extractError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-[11px] leading-relaxed text-rose-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>{extractError}</span>
          </div>
        )}

        {/* Loading Skeleton */}
        {extractStatus === 'loading' && !page && (
          <div className="space-y-3 animate-pulse">
            <div className="rounded-xl border border-[#33333B] bg-[#1B1B20] p-3.5">
              <div className="h-3 w-24 rounded bg-[#2A2A32]" />
              <div className="mt-2.5 h-4 w-4/5 rounded bg-[#2A2A32]" />
              <div className="mt-1.5 h-3 w-full rounded bg-[#23232A]" />
            </div>
            <div className="h-9 rounded-xl bg-[#1B1B20]" />
          </div>
        )}

        {page && (
          <>
            {/* Editorial Page Context Card */}
            <section className="rounded-2xl border border-[#2D2D38] bg-[#16161B] p-3.5 shadow-[0_6px_20px_rgba(0,0,0,0.3)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5 rounded-full border border-[#7965F5]/30 bg-[#7965F5]/15 px-2.5 py-0.5">
                  {favicon ? (
                    <img
                      src={favicon}
                      alt=""
                      className="h-3.5 w-3.5 shrink-0 rounded-sm"
                      onError={() => setFaviconError(true)}
                    />
                  ) : (
                    <Globe className="h-3 w-3 shrink-0 text-[#B8ADFF]" />
                  )}
                  <span className="truncate text-[10px] font-semibold uppercase tracking-[0.06em] text-[#B8ADFF]">
                    {getDomain(page.url)}
                  </span>
                </div>
                <span className="shrink-0 rounded-md border border-[#2D2D38] bg-[#0F0F13] px-2 py-0.5 font-mono text-[10px] text-[#A2A2AA]">
                  {page.content.length.toLocaleString()} chars
                </span>
              </div>

              <h2 className="font-display mt-2 break-words text-[14px] font-bold leading-snug text-[#F5F5F2]">
                {page.title}
              </h2>

              {page.description && (
                <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-[#A2A2AA]">
                  {page.description}
                </p>
              )}

              <a
                href={page.url}
                target="_blank"
                rel="noreferrer"
                className="mt-2 flex items-center gap-1 truncate text-[10px] text-[#7E7E8A] transition hover:text-[#F5F5F2]"
              >
                <span className="truncate">{page.url}</span>
                <ExternalLink className="h-2.5 w-2.5 shrink-0" />
              </a>
            </section>

            {/* Primary Action Area */}
            <section className="space-y-2">
              {savedSourceId ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D7FF75]/35 bg-[#D7FF75]/10 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D7FF75]" />
                    <div className="min-w-0 leading-tight">
                      <p className="text-[11px] font-semibold text-[#D7FF75]">Saved to Knowledge</p>
                      <p className="text-[10px] text-[#A2A2AA]">Source #{savedSourceId}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => void refreshContext()}
                    className="shrink-0 rounded-lg border border-[#33333B] bg-[#1B1B20] px-2 py-1 text-[10px] font-medium text-[#F5F5F2] transition hover:border-[#D7FF75]/50"
                  >
                    Refresh
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => void handleSave('webpage')}
                  disabled={savingMode !== null}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7965F5] px-3.5 py-2.5 text-xs font-semibold text-white shadow-[0_2px_0_#D7FF75,0_8px_22px_rgba(121,101,245,0.32)] transition hover:bg-[#6A55E8] disabled:opacity-60"
                >
                  {savingMode === 'webpage' ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Saving to Knowledge…
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-3.5 w-3.5" />
                      Save to Knowledge
                    </>
                  )}
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => void handleSummarize()}
                  disabled={!savedSourceId || summarizing}
                  title={!savedSourceId ? 'Save this page first to summarize' : 'Summarize page'}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#33333B] bg-[#1B1B20] px-2.5 py-2 text-[11px] font-medium text-[#F5F5F2] transition hover:border-[#7965F5] hover:bg-[#23232A] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {summarizing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7965F5]" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#D7FF75]" />
                  )}
                  {summarizing ? 'Summarizing…' : 'Summarize'}
                </button>

                <button
                  onClick={() => void handleExplain()}
                  disabled={!savedSourceId || !page.selectedText || explaining}
                  title={
                    !savedSourceId
                      ? 'Save this page first'
                      : !page.selectedText
                        ? 'Highlight text on the page and refresh'
                        : 'Explain selected text'
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#33333B] bg-[#1B1B20] px-2.5 py-2 text-[11px] font-medium text-[#F5F5F2] transition hover:border-[#7965F5] hover:bg-[#23232A] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {explaining ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7965F5]" />
                  ) : (
                    <Quote className="h-3.5 w-3.5 text-[#7965F5]" />
                  )}
                  {explaining ? 'Explaining…' : 'Explain Text'}
                </button>
              </div>
            </section>

            {/* AI Error */}
            {aiError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                <span>{aiError}</span>
              </div>
            )}

            {/* Summary View */}
            {summary && (
              <section className="overflow-hidden rounded-xl border border-[#33333B] bg-[#1B1B20]">
                <button
                  onClick={() => setSummaryExpanded((v) => !v)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition hover:bg-[#23232A]"
                >
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-[#D7FF75]" />
                    <span className="font-display text-xs font-bold text-[#F5F5F2]">
                      Page Summary
                    </span>
                  </div>
                  {summaryExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5 text-[#A2A2AA]" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-[#A2A2AA]" />
                  )}
                </button>

                {summaryExpanded && (
                  <div className="space-y-3 border-t border-[#33333B] px-3.5 py-3 text-[11.5px] leading-relaxed">
                    <p className="text-[#E4E4E7]">{summary.summary}</p>

                    {summary.key_takeaways.length > 0 && (
                      <div className="space-y-1.5 border-t border-[#33333B] pt-2.5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#A2A2AA]">
                          Key Takeaways
                        </p>
                        <ol className="space-y-1.5">
                          {summary.key_takeaways.map((point, idx) => (
                            <li key={idx} className="flex items-start gap-2 text-[#D4D4D8]">
                              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#7965F5]/25 text-[9px] font-bold text-[#C7BFFF]">
                                {idx + 1}
                              </span>
                              <span>{point}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {summary.main_topics.length > 0 && (
                      <div className="flex flex-wrap gap-1 border-t border-[#33333B] pt-2.5">
                        {summary.main_topics.map((topic, idx) => (
                          <span
                            key={idx}
                            className="rounded-full border border-[#33333B] bg-[#111113] px-2 py-0.5 text-[10px] font-medium text-[#D7FF75]"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Selected Text Panel */}
            <section className="rounded-xl border border-[#33333B] bg-[#1B1B20] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Quote className="h-3.5 w-3.5 text-[#7965F5]" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#A2A2AA]">
                    Selected Text
                  </span>
                </div>
                {page.selectedText && (
                  <button
                    onClick={() => void handleSave('selection')}
                    disabled={savingMode !== null}
                    className="text-[10px] font-semibold text-[#D7FF75] transition hover:underline disabled:opacity-50"
                  >
                    Save snippet
                  </button>
                )}
              </div>

              {page.selectedText ? (
                <div className="mt-2.5 space-y-2.5">
                  <blockquote className="max-h-24 overflow-y-auto rounded-r-lg border-l-2 border-[#7965F5] bg-[#111113]/70 py-2 pl-2.5 pr-2 text-[11px] italic leading-relaxed text-[#D4D4D8]">
                    “{page.selectedText}”
                  </blockquote>

                  {savedSourceId && (
                    <div className="flex gap-1.5">
                      <select
                        value={explainLevel}
                        onChange={(e) => setExplainLevel(e.target.value as ExplanationLevel)}
                        className="rounded-lg border border-[#33333B] bg-[#111113] px-2 py-1.5 text-[10px] font-medium text-[#F5F5F2] focus:border-[#7965F5] focus:outline-none"
                      >
                        <option value="beginner">Beginner</option>
                        <option value="intermediate">Intermediate</option>
                        <option value="advanced">Advanced</option>
                      </select>
                      <button
                        onClick={() => void handleExplain()}
                        disabled={explaining}
                        className="flex-1 rounded-lg bg-[#7965F5] px-2.5 py-1.5 text-[10px] font-semibold text-white transition hover:bg-[#6A55E8] disabled:opacity-50"
                      >
                        {explaining ? 'Explaining…' : 'Explain selection'}
                      </button>
                    </div>
                  )}

                  {explanation && (
                    <div className="space-y-1.5 rounded-lg border border-[#33333B] bg-[#111113] p-2.5 text-[11px] leading-relaxed text-[#E4E4E7]">
                      <p>{explanation.explanation}</p>
                      {explanation.example && (
                        <p className="border-t border-[#23232A] pt-1.5 text-[#A2A2AA]">
                          <strong className="font-semibold text-[#D7FF75]">Example: </strong>
                          {explanation.example}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-1.5 text-[11px] text-[#7E7E8A]">
                  Highlight any passage on this webpage and tap Refresh to analyze or save it.
                </p>
              )}
            </section>

            {/* Glassmorphic AI Assistant Panel */}
            <section className="rounded-xl border border-[#33333B] bg-[#1B1B20]/75 p-3.5 backdrop-blur-md">
              <div className="flex items-center justify-between gap-2 border-b border-[#33333B] pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#7965F5] text-white shadow-[0_0_16px_rgba(121,101,245,0.45)]">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                  <div className="leading-tight">
                    <h2 className="font-display text-xs font-bold text-[#F5F5F2]">AI Assistant</h2>
                    <p className="text-[10px] text-[#A2A2AA]">Understanding this page</p>
                  </div>
                </div>
                {!savedSourceId && (
                  <span className="rounded-full border border-[#33333B] bg-[#111113] px-2 py-0.5 text-[9px] font-medium text-[#A2A2AA]">
                    Save first
                  </span>
                )}
              </div>

              <div className="mt-3 space-y-2">
                {messages.length === 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTED_PROMPTS.map((p) => (
                      <button
                        key={p}
                        onClick={() => void handleSendChat(p)}
                        disabled={!savedSourceId || chatting}
                        className="rounded-full border border-[#33333B] bg-[#111113]/80 px-2.5 py-1 text-[10px] text-[#D4D4D8] transition hover:border-[#7965F5] hover:text-[#F5F5F2] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="max-h-56 space-y-2 overflow-y-auto pr-0.5 text-[11px]">
                    {messages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`rounded-xl px-3 py-2 leading-relaxed ${
                          msg.role === 'user'
                            ? 'ml-6 bg-[#7965F5] text-white'
                            : 'mr-2 border border-[#33333B] bg-[#111113]/90 text-[#E4E4E7]'
                        }`}
                      >
                        {msg.role === 'assistant' ? (
                          <RichText text={msg.content} />
                        ) : (
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        )}
                        {msg.role === 'assistant' && msg.grounded === false && (
                          <p className="mt-1 text-[10px] text-amber-300">
                            Not directly covered by this page.
                          </p>
                        )}
                      </div>
                    ))}
                    {chatting && (
                      <div className="mr-8 inline-flex items-center gap-1.5 rounded-xl border border-[#33333B] bg-[#111113]/90 px-3 py-2 text-[10px] text-[#A2A2AA]">
                        <Loader2 className="h-3 w-3 animate-spin text-[#7965F5]" />
                        Thinking…
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-1.5 border-t border-[#33333B] pt-2.5">
                  <input
                    type="text"
                    value={question}
                    disabled={!savedSourceId}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !chatting) void handleSendChat()
                    }}
                    placeholder={savedSourceId ? 'Ask about this page…' : 'Save page to start chatting…'}
                    className="min-w-0 flex-1 rounded-lg border border-[#33333B] bg-[#111113] px-2.5 py-2 text-[11px] text-[#F5F5F2] placeholder-[#6E6E78] focus:border-[#7965F5] focus:outline-none disabled:opacity-50"
                  />
                  <button
                    onClick={() => void handleSendChat()}
                    disabled={!savedSourceId || chatting || !question.trim()}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#7965F5] text-white transition hover:bg-[#6A55E8] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </section>

            {/* Collapsible Extracted Content Preview */}
            <section className="overflow-hidden rounded-xl border border-[#33333B] bg-[#1B1B20]">
              <button
                onClick={() => setPreviewExpanded((prev) => !prev)}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition hover:bg-[#23232A]"
              >
                <div className="flex items-center gap-2">
                  <FileText className="h-3.5 w-3.5 text-[#A2A2AA]" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#A2A2AA]">
                    Extracted Preview
                  </span>
                  <span className="rounded bg-[#111113] px-1.5 py-0.5 text-[9px] text-[#7E7E8A]">
                    {page.content.length.toLocaleString()} chars
                  </span>
                </div>
                {previewExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5 text-[#A2A2AA]" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-[#A2A2AA]" />
                )}
              </button>

              {previewExpanded && (
                <div className="border-t border-[#33333B] px-3.5 py-3">
                  <p className="max-h-48 overflow-y-auto whitespace-pre-wrap text-[11px] leading-[1.65] text-[#A2A2AA]">
                    {page.content.slice(0, PREVIEW_CHARS).trim()}
                    {page.content.length > PREVIEW_CHARS ? '…' : ''}
                  </p>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-3 left-3 right-3 z-50 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-medium shadow-lg backdrop-blur-md ${
            toast.kind === 'error'
              ? 'border-rose-500/40 bg-[#1B1B20]/95 text-rose-200'
              : 'border-[#D7FF75]/40 bg-[#1B1B20]/95 text-[#D7FF75]'
          }`}
        >
          <span className="flex items-center gap-2 truncate">
            {toast.kind === 'error' ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">{toast.text}</span>
          </span>
          <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  )
}
