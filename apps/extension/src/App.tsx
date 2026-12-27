import { useEffect, useState } from 'react'
import {
  chatWithSource,
  explainSelectedText,
  saveSource,
  summarizeSource,
} from './services/api'
import type {
  ChatMessage,
  ExplainResult,
  ExplanationLevel,
  ExtractedPage,
  SummaryResult,
} from './types'
import { captureActiveTab } from './utils/extractPage'

type Notice = {
  kind: 'success' | 'saved' | 'error'
  text: string
} | null

const EXCERPT_LIMIT = 800

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

const SUGGESTED_PROMPTS = [
  'Explain this page simply.',
  'Key takeaways?',
  'What should I remember?',
]

export default function App() {
  const [page, setPage] = useState<ExtractedPage | null>(null)
  const [extractStatus, setExtractStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [extractError, setExtractError] = useState<string | null>(null)
  const [savingMode, setSavingMode] = useState<'webpage' | 'selection' | null>(null)
  const [savedSourceId, setSavedSourceId] = useState<number | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [previewExpanded, setPreviewExpanded] = useState(false)

  const [summary, setSummary] = useState<SummaryResult | null>(null)
  const [summarizing, setSummarizing] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)

  const [explainLevel, setExplainLevel] = useState<ExplanationLevel>('beginner')
  const [explaining, setExplaining] = useState(false)
  const [explanation, setExplanation] = useState<ExplainResult | null>(null)

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [question, setQuestion] = useState('')
  const [chatting, setChatting] = useState(false)

  const refreshContext = async () => {
    setExtractStatus('loading')
    setExtractError(null)
    setNotice(null)
    setAiError(null)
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
      setExtractError(err instanceof Error ? err.message : 'Extraction failed.')
    }
  }

  useEffect(() => {
    void refreshContext()
  }, [])

  const handleSave = async (mode: 'webpage' | 'selection') => {
    if (!page) return
    const contentToSave = mode === 'selection' ? page.selectedText : page.content
    if (!contentToSave) {
      setNotice({
        kind: 'error',
        text: mode === 'selection' ? 'No text selected on the page.' : 'No readable content found.',
      })
      return
    }

    setSavingMode(mode)
    setNotice(null)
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
      setNotice({
        kind: result.status === 'saved' ? 'success' : 'saved',
        text:
          result.status === 'saved'
            ? `Saved to library · #${result.id}`
            : `Already in library · #${result.id}`,
      })
    } catch (err) {
      setNotice({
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

  const statusDot =
    extractStatus === 'ready'
      ? 'bg-emerald-500'
      : extractStatus === 'loading'
        ? 'bg-indigo-500 animate-pulse'
        : extractStatus === 'error'
          ? 'bg-rose-500'
          : 'bg-slate-300'

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFA] text-slate-900">
      {/* Translucent Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/85 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-600 text-xs font-semibold text-white">
            W
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900">WebMind</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600">
          <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
          <span className="capitalize">{extractStatus === 'ready' ? 'Ready' : extractStatus}</span>
        </div>
      </header>

      <main className="flex-1 space-y-3 p-3.5">
        {notice && (
          <div
            className={`rounded-lg border px-3 py-2 text-xs font-medium ${
              notice.kind === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="grid grid-cols-5 gap-2">
          <button
            onClick={() => void handleSave('webpage')}
            disabled={!page || savingMode !== null}
            className="col-span-3 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {savingMode === 'webpage'
              ? 'Saving…'
              : savedSourceId
                ? `Saved · #${savedSourceId}`
                : 'Save to Knowledge'}
          </button>
          <button
            onClick={() => void refreshContext()}
            disabled={extractStatus === 'loading'}
            className="col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          >
            {extractStatus === 'loading' ? 'Reading…' : 'Refresh'}
          </button>
        </div>

        {extractError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            {extractError}
          </div>
        )}

        {page && (
          <>
            {/* Page Context */}
            <section className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm">
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                <span className="font-medium text-indigo-600">{getDomain(page.url)}</span>
                <span>{page.content.length.toLocaleString()} chars</span>
              </div>
              <h2 className="mt-1.5 text-sm font-semibold leading-snug text-slate-900">
                {page.title}
              </h2>
              {page.description && (
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                  {page.description}
                </p>
              )}
            </section>

            {/* AI Companion */}
            {savedSourceId && (
              <section className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">AI Assistant</span>
                  <button
                    onClick={() => void handleSummarize()}
                    disabled={summarizing}
                    className="rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-indigo-600 disabled:opacity-50"
                  >
                    {summarizing ? 'Thinking…' : 'Summarize'}
                  </button>
                </div>

                {aiError && (
                  <div className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
                    {aiError}
                  </div>
                )}

                {summary && (
                  <div className="space-y-1.5 rounded-md border border-slate-100 bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-700">
                    <p>{summary.summary}</p>
                    {summary.key_takeaways.length > 0 && (
                      <ul className="list-disc space-y-0.5 border-t border-slate-200 pt-1.5 pl-4 text-slate-600">
                        {summary.key_takeaways.map((point, idx) => (
                          <li key={idx}>{point}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div className="space-y-2 border-t border-slate-100 pt-2">
                  {messages.length === 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {SUGGESTED_PROMPTS.map((p) => (
                        <button
                          key={p}
                          onClick={() => void handleSendChat(p)}
                          disabled={chatting}
                          className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="max-h-44 space-y-1.5 overflow-y-auto text-[11px]">
                      {messages.map((msg, idx) => (
                        <div
                          key={idx}
                          className={`rounded-md px-2.5 py-1.5 leading-relaxed ${
                            msg.role === 'user'
                              ? 'ml-4 bg-indigo-600 text-white'
                              : 'mr-2 border border-slate-200 bg-slate-50 text-slate-800'
                          }`}
                        >
                          {msg.content}
                          {msg.role === 'assistant' && msg.grounded === false && (
                            <p className="mt-1 text-[10px] text-amber-600">
                              Not directly covered by this page.
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !chatting) void handleSendChat()
                      }}
                      placeholder="Ask this page…"
                      className="flex-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-[11px] focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      onClick={() => void handleSendChat()}
                      disabled={chatting || !question.trim()}
                      className="rounded-md bg-indigo-600 px-3 py-1.5 text-[11px] font-medium text-white disabled:opacity-50"
                    >
                      Send
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Selected Text */}
            <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Selected text
                </span>
                {page.selectedText && (
                  <button
                    onClick={() => void handleSave('selection')}
                    disabled={savingMode !== null}
                    className="text-[10px] font-medium text-indigo-600 hover:underline disabled:opacity-50"
                  >
                    Save snippet
                  </button>
                )}
              </div>
              {page.selectedText ? (
                <>
                  <blockquote className="mt-1.5 max-h-20 overflow-y-auto border-l-2 border-indigo-400 pl-2 text-[11px] leading-relaxed text-slate-700">
                    {page.selectedText}
                  </blockquote>
                  {savedSourceId && (
                    <div className="mt-2 flex gap-1.5">
                      <select
                        value={explainLevel}
                        onChange={(e) => setExplainLevel(e.target.value as ExplanationLevel)}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] text-slate-700"
                      >
                        <option value="beginner">Beginner</option>
                        <option value="intermediate">Intermediate</option>
                        <option value="advanced">Advanced</option>
                      </select>
                      <button
                        onClick={() => void handleExplain()}
                        disabled={explaining}
                        className="flex-1 rounded-md border border-slate-200 bg-slate-900 px-2 py-1 text-[10px] font-medium text-white hover:bg-indigo-600 disabled:opacity-50"
                      >
                        {explaining ? 'Explaining…' : 'Explain'}
                      </button>
                    </div>
                  )}
                  {explanation && (
                    <div className="mt-2 rounded-md border border-slate-100 bg-slate-50 p-2 text-[11px] text-slate-700">
                      <p>{explanation.explanation}</p>
                      {explanation.example && (
                        <p className="mt-1 text-slate-500">
                          <strong className="text-indigo-600">Example: </strong>
                          {explanation.example}
                        </p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="mt-1 text-[11px] text-slate-400">
                  Highlight text on the page and click Refresh.
                </p>
              )}
            </section>

            {/* Collapsible Extracted Excerpt (500–800 chars) */}
            <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
              <button
                onClick={() => setPreviewExpanded((prev) => !prev)}
                className="flex w-full items-center justify-between text-left"
              >
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Extracted excerpt
                </span>
                <span className="text-[11px] font-medium text-indigo-600">
                  {previewExpanded ? 'Hide' : 'Show'}
                </span>
              </button>
              {previewExpanded && (
                <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] leading-relaxed text-slate-600">
                  {page.content.slice(0, EXCERPT_LIMIT).trim()}
                  {page.content.length > EXCERPT_LIMIT ? '…' : ''}
                </p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}
