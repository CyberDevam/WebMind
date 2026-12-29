import { ArrowLeft, ArrowUpRight, RefreshCw, Send, Sparkles, Trash2 } from 'lucide-react'
import { RichText } from '../components/RichText'
import { Button, ErrorBanner, StatusBadge } from '../components/ui'
import type { ChatMessage, Source, SummaryResult } from '../types'
import { formatShortDate, getDomain } from '../utils/format'

interface SourceDetailPageProps {
  source: Source
  summary: SummaryResult | null
  summaryLoading: boolean
  ingestLoading: boolean
  error: string | null
  chat: ChatMessage[]
  question: string
  chatLoading: boolean
  onBack: () => void
  onIngest: (force: boolean) => void
  onDelete: (id: number) => void
  onGenerateSummary: () => void
  onQuestionChange: (v: string) => void
  onAskSource: () => void
}

export function SourceDetailPage({
  source,
  summary,
  summaryLoading,
  ingestLoading,
  error,
  chat,
  question,
  chatLoading,
  onBack,
  onIngest,
  onDelete,
  onGenerateSummary,
  onQuestionChange,
  onAskSource,
}: SourceDetailPageProps) {
  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-10">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777777] transition hover:text-[#171717]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Knowledge Library
      </button>

      {error && <ErrorBanner message={error} />}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Editorial Reading Column */}
        <article className="space-y-6 lg:col-span-7">
          <header className="rounded-2xl border border-[#E4E4DE] bg-white p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6755E8]">
                {getDomain(source.url)}
              </span>
              <StatusBadge status={source.ingestion_status} />
            </div>

            <h1 className="font-display mt-3 text-2xl font-extrabold leading-tight text-[#171717] sm:text-3xl">
              {source.title}
            </h1>

            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex max-w-full items-center gap-1 break-all text-xs font-medium text-[#6755E8] hover:underline"
            >
              {source.url}
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
            </a>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#EFEFE8] pt-4 text-xs text-[#777777]">
              <span>
                Saved <strong className="font-semibold text-[#171717]">{formatShortDate(source.created_at)}</strong>
              </span>
              <span>
                Chunks <strong className="font-semibold text-[#171717]">{source.total_chunks}</strong>
              </span>
              <span>
                Tokens <strong className="font-semibold text-[#171717]">{source.total_tokens.toLocaleString()}</strong>
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onIngest(source.ingestion_status === 'completed')}
                disabled={ingestLoading}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${ingestLoading ? 'animate-spin' : ''}`} />
                {ingestLoading
                  ? 'Processing…'
                  : source.ingestion_status === 'completed'
                    ? 'Reprocess for RAG'
                    : 'Process for RAG'}
              </Button>
              <Button variant="danger" size="sm" onClick={() => onDelete(source.id)}>
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            </div>
          </header>

          {/* Summary & Takeaways (only shown when real summary data is loaded) */}
          {summary && (
            <section className="space-y-4 rounded-2xl border border-[#171717] bg-[#FBFBF9] p-7 shadow-brutal-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#171717]">Executive Summary</h2>
                <span className="rounded-full bg-[#D7FF75] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#171717]">
                  AI Generated
                </span>
              </div>
              <p className="max-w-[65ch] text-sm leading-relaxed text-[#333330]">
                {summary.summary}
              </p>

              {summary.key_takeaways.length > 0 && (
                <div className="border-t border-[#E4E4DE] pt-4">
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#777777]">
                    Key Takeaways
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-[#333330]">
                    {summary.key_takeaways.map((t, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6755E8]" />
                        <span className="leading-relaxed">{t}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {summary.main_topics.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-[#E4E4DE] pt-4">
                  {summary.main_topics.map((topic, i) => (
                    <span
                      key={i}
                      className="rounded-full border border-[#6755E8]/20 bg-[#E8E2FF] px-2.5 py-0.5 text-[11px] font-medium text-[#4B3AC4]"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Extracted Content */}
          <section className="rounded-2xl border border-[#E4E4DE] bg-white p-7">
            <div className="flex items-center justify-between border-b border-[#EFEFE8] pb-3">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#777777]">
                Extracted Content
              </h2>
              <span className="text-[11px] text-[#888880]">
                {source.content.length.toLocaleString()} characters
              </span>
            </div>
            <div className="mt-5 max-w-[68ch] whitespace-pre-wrap text-[14px] leading-[1.75] text-[#2B2B28]">
              {source.content.slice(0,200).trim()}...
            </div>
          </section>
        </article>

        {/* Right Sticky Research Panel */}
        <aside className="space-y-4 lg:col-span-5">
          <div className="sticky top-6 space-y-4">
            {/* Summary Action Card */}
            <div className="rounded-2xl border border-[#E4E4DE] bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-bold text-[#171717]">Source Summary</h2>
                  <p className="text-[11px] text-[#777777]">
                    Distill key takeaways and main topics
                  </p>
                </div>
                <Button
                  variant={summary ? 'secondary' : 'primary'}
                  size="sm"
                  onClick={onGenerateSummary}
                  disabled={summaryLoading}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {summaryLoading ? 'Generating…' : summary ? 'Regenerate' : 'Summarize'}
                </Button>
              </div>
            </div>

            {/* Ask AI About This Source */}
            <div className="flex flex-col rounded-2xl border border-[#E4E4DE] bg-white p-5">
              <div className="flex items-center gap-2 border-b border-[#EFEFE8] pb-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8E2FF] text-[#6755E8]">
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-[#171717]">
                    Ask AI about this source
                  </h2>
                  <p className="text-[11px] text-[#777777]">Grounded strictly in this webpage</p>
                </div>
              </div>

              <div className="mt-4 max-h-80 min-h-[160px] space-y-2.5 overflow-y-auto pr-1">
                {chat.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#888880]">
                    Ask a question to explore ideas, definitions, or arguments in this source.
                  </p>
                ) : (
                  chat.map((m, i) => (
                    <div
                      key={i}
                      className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.role === 'user'
                          ? 'ml-8 bg-[#171717] text-white'
                          : 'mr-4 border border-[#E4E4DE] bg-[#F6F6F2] text-[#171717]'
                      }`}
                    >
                      {m.role === 'assistant' ? (
                        <RichText text={m.content} />
                      ) : (
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      )}
                    </div>
                  ))
                )}
                {chatLoading && (
                  <div className="mr-8 rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3.5 py-2.5 text-xs text-[#777777]">
                    Thinking…
                  </div>
                )}
              </div>

              <div className="mt-4 flex gap-2 border-t border-[#EFEFE8] pt-3">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => onQuestionChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !chatLoading) onAskSource()
                  }}
                  placeholder="Ask about this page…"
                  className="flex-1 rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3 py-2 text-xs text-[#171717] placeholder-[#888880] focus:border-[#6755E8] focus:bg-white focus:outline-none"
                />
                <Button
                  variant="primary"
                  size="sm"
                  onClick={onAskSource}
                  disabled={chatLoading || !question.trim()}
                >
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
