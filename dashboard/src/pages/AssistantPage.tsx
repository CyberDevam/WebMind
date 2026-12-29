import { ArrowUpRight, BookOpen, CornerDownLeft, Loader2, Sparkles, Trash2 } from 'lucide-react'
import { RichText } from '../components/RichText'
import { Button, ErrorBanner } from '../components/ui'
import type { ChatMessage } from '../types'

const SUGGESTED_QUESTIONS = [
  {
    title: 'Synthesize ideas',
    prompt: 'Summarize the main ideas across my saved articles.',
  },
  {
    title: 'Spot patterns',
    prompt: 'What technical concepts appear most often in my library?',
  },
  {
    title: 'Compare sources',
    prompt: 'Compare two sources I have saved.',
  },
]

interface AssistantPageProps {
  messages: ChatMessage[]
  input: string
  loading: boolean
  error: string | null
  onInputChange: (v: string) => void
  onSend: (override?: string) => void
  onClear: () => void
  onOpenSource: (id: number) => void
}

export function AssistantPage({
  messages,
  input,
  loading,
  error,
  onInputChange,
  onSend,
  onClear,
  onOpenSource,
}: AssistantPageProps) {
  return (
    <div className="mx-auto flex h-[calc(100vh-8.5rem)] max-w-4xl flex-col">
      {/* Clean Page Header */}
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-[#E4E4DE] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#171717] bg-[#171717] text-[#D7FF75] shadow-[2px_2px_0px_#6755E8]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl font-extrabold text-[#171717]">
                AI Assistant
              </h1>
              <span className="rounded-full border border-[#6755E8]/20 bg-[#E8E2FF] px-2 py-0.5 text-[10px] font-semibold text-[#4B3AC4]">
                RAG
              </span>
            </div>
            <p className="text-xs text-[#777777]">
              Ask questions grounded in your saved knowledge library
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <Button variant="secondary" size="sm" onClick={onClear}>
            <Trash2 className="h-3.5 w-3.5" />
            Clear chat
          </Button>
        )}
      </header>

      {error && (
        <div className="mt-3 shrink-0">
          <ErrorBanner message={error} />
        </div>
      )}

      {/* Conversation Region */}
      <div className="flex-1 overflow-y-auto py-5 pr-1">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-2 py-6">
            <div className="w-full max-w-2xl text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E4E4DE] bg-white text-[#6755E8]">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#171717] sm:text-3xl">
                What do you want to explore?
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#777777]">
                Every response is synthesized from your indexed sources and paired with verifiable
                citations.
              </p>

              {/* Balanced 3-card Prompt Grid */}
              <div className="mt-8 grid gap-3 text-left sm:grid-cols-3">
                {SUGGESTED_QUESTIONS.map((item) => (
                  <button
                    key={item.title}
                    onClick={() => onSend(item.prompt)}
                    className="group flex flex-col justify-between rounded-2xl border border-[#E4E4DE] bg-white p-4 transition hover:border-[#171717] hover:shadow-brutal-sm"
                  >
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6755E8]">
                        {item.title}
                      </span>
                      <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#171717]">
                        {item.prompt}
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#777777] transition group-hover:text-[#171717]">
                      Ask prompt
                      <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-3 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#171717] bg-[#171717] text-[#D7FF75]">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                )}

                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'border border-[#171717] bg-[#171717] text-white'
                      : 'border border-[#E4E4DE] bg-white text-[#171717]'
                  }`}
                >
                  {msg.role === 'assistant' ? (
                    <RichText text={msg.content} />
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}

                  {msg.citations && msg.citations.length > 0 && (
                    <div className="mt-4 border-t border-[#EFEFE8] pt-3">
                      <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#777777]">
                        <BookOpen className="h-3 w-3 text-[#6755E8]" />
                        Sources ({msg.citations.length})
                      </p>
                      <div className="grid gap-1.5">
                        {msg.citations.map((c) => (
                          <div
                            key={c.chunk_id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[#EFEFE8] bg-[#F6F6F2] px-3 py-2 text-xs transition hover:border-[#E4E4DE]"
                          >
                            <button
                              onClick={() => onOpenSource(c.source_id)}
                              className="flex min-w-0 items-center gap-2 text-left font-medium text-[#171717] transition hover:text-[#6755E8]"
                            >
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#E8E2FF] text-[10px] font-bold text-[#4B3AC4]">
                                {c.citation_number}
                              </span>
                              <span className="truncate">{c.source_title}</span>
                            </button>
                            <a
                              href={c.source_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex shrink-0 items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#6755E8] transition hover:bg-white"
                            >
                              Open
                              <ArrowUpRight className="h-3 w-3" />
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#171717] bg-[#171717] text-[#D7FF75]">
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
                <div className="inline-flex items-center gap-2 rounded-2xl border border-[#E4E4DE] bg-white px-4 py-3 text-xs text-[#777777]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6755E8]" />
                  Searching your knowledge and drafting an answer…
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Fixed Bottom Composer */}
      <div className="shrink-0 pt-2">
        <div className="rounded-2xl border border-[#171717] bg-white/90 p-2 shadow-brutal-sm backdrop-blur-md">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !loading) onSend()
              }}
              placeholder="Ask anything about your saved webpages…"
              className="flex-1 bg-transparent px-3 py-2 text-sm text-[#171717] placeholder-[#888880] focus:outline-none"
            />
            <Button
              variant="primary"
              onClick={() => onSend()}
              disabled={loading || !input.trim()}
              className="rounded-xl px-4 py-2.5"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CornerDownLeft className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">{loading ? 'Thinking…' : 'Send'}</span>
            </Button>
          </div>
        </div>
        <p className="mt-1.5 text-center text-[10px] text-[#777777]">
          Press <span className="font-semibold text-[#171717]">Enter</span> to send · Answers are
          grounded in your indexed sources
        </p>
      </div>
    </div>
  )
}
