import { ArrowRight, ArrowUpRight, BookOpen, FolderKanban, Layers, Search, Sparkles } from 'lucide-react'
import type { Page } from '../components/Sidebar'
import { EmptyState, StatusBadge } from '../components/ui'
import type { Source } from '../types'
import { formatShortDate, getDomain } from '../utils/format'

interface OverviewPageProps {
  heroQuestion: string
  onHeroQuestionChange: (v: string) => void
  onSubmitHeroAsk: () => void
  stats: {
    totalSources: number
    processedSources: number
    totalChunks: number
    totalCollections: number
  }
  sources: Source[]
  onOpenSource: (id: number) => void
  onNavigate: (page: Page) => void
  loading: boolean
}

export function OverviewPage({
  heroQuestion,
  onHeroQuestionChange,
  onSubmitHeroAsk,
  stats,
  sources,
  onOpenSource,
  onNavigate,
  loading,
}: OverviewPageProps) {
  const indexRate =
    stats.totalSources > 0 ? Math.round((stats.processedSources / stats.totalSources) * 100) : 0

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      {/* Editorial Hero */}
      <header className="flex flex-col justify-between gap-4 border-b border-[#E4E4DE] pb-6 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#171717]/15 bg-[#E8E2FF] px-3 py-1 text-[11px] font-semibold text-[#4B3AC4]">
            <Sparkles className="h-3 w-3" />
            AI Knowledge Workspace
          </span>
          <h1 className="font-display mt-3 text-4xl font-extrabold leading-[1.08] tracking-[-0.035em] text-[#171717] sm:text-5xl">
            Your knowledge, connected.
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#666660]">
            Everything you discover on the internet, organized and ready to understand.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate('search')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E4DE] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] transition hover:border-[#171717]"
          >
            <Search className="h-3.5 w-3.5 text-[#777777]" />
            Smart Search
          </button>
          <button
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#171717] bg-[#D7FF75] px-3.5 py-2 text-xs font-semibold text-[#171717] shadow-brutal-sm transition hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Browse Library
          </button>
        </div>
      </header>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Large Panel: Ask Your Knowledge */}
        <section className="flex flex-col justify-between rounded-2xl border border-[#171717] bg-white p-6 shadow-brutal lg:col-span-8">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6755E8]">
                Ask your knowledge
              </span>
              <span className="rounded-full bg-[#F6F6F2] px-2.5 py-0.5 text-[11px] font-medium text-[#777777]">
                Grounded RAG
              </span>
            </div>
            <h2 className="font-display mt-2 text-xl font-bold text-[#171717]">
              Query across {stats.totalSources} saved{' '}
              {stats.totalSources === 1 ? 'webpage' : 'webpages'}
            </h2>
            <p className="mt-1 text-xs text-[#777777]">
              Ask a question and get synthesized answers with verifiable source citations.
            </p>
          </div>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Sparkles className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6755E8]" />
              <input
                type="text"
                value={heroQuestion}
                onChange={(e) => onHeroQuestionChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSubmitHeroAsk()
                }}
                placeholder="What are the key ideas in my saved articles?"
                className="w-full rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] py-3 pl-10 pr-4 text-sm text-[#171717] placeholder-[#888880] transition focus:border-[#6755E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8E2FF]"
              />
            </div>
            <button
              onClick={onSubmitHeroAsk}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#171717] bg-[#6755E8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#5745D6]"
            >
              Ask AI
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Dark Stat Panel: Saved Sources */}
        <button
          onClick={() => onNavigate('library')}
          className="group flex flex-col justify-between rounded-2xl border border-[#171717] bg-[#171717] p-6 text-left text-white transition hover:bg-[#222222] lg:col-span-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#A8A8A0]">
              Saved sources
            </span>
            <ArrowUpRight className="h-4 w-4 text-[#D7FF75] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <div className="mt-6">
            <p className="font-display text-5xl font-extrabold tracking-tight text-white">
              {loading ? '—' : stats.totalSources}
            </p>
            <p className="mt-2 text-xs text-[#A8A8A0]">
              {stats.totalChunks.toLocaleString()} semantic chunks indexed
            </p>
          </div>
        </button>

        {/* Medium Lime Panel: Processed Sources */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#171717]/20 bg-[#D7FF75] p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#171717]/70">
              Processed
            </span>
            <Layers className="h-4 w-4 text-[#171717]" />
          </div>
          <div className="mt-5">
            <div className="flex items-baseline gap-2">
              <p className="font-display text-3xl font-extrabold text-[#171717]">
                {loading ? '—' : stats.processedSources}
              </p>
              <span className="text-xs font-semibold text-[#171717]/65">
                {indexRate}% ready for RAG
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#171717]/15">
              <div
                className="h-full rounded-full bg-[#171717] transition-all duration-500"
                style={{ width: `${indexRate}%` }}
              />
            </div>
          </div>
        </div>

        {/* Small Panel: Collections */}
        <button
          onClick={() => onNavigate('collections')}
          className="group flex flex-col justify-between rounded-2xl border border-[#E4E4DE] bg-[#E8E2FF]/55 p-5 text-left transition hover:border-[#6755E8] lg:col-span-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4B3AC4]">
              Collections
            </span>
            <FolderKanban className="h-4 w-4 text-[#6755E8]" />
          </div>
          <div className="mt-5">
            <p className="font-display text-3xl font-extrabold text-[#171717]">
              {loading ? '—' : stats.totalCollections}
            </p>
            <p className="mt-1 text-xs text-[#555550]">Curated research topics</p>
          </div>
        </button>

        {/* Quick Actions Panel */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E4E4DE] bg-white p-5 lg:col-span-5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#777777]">
            Quick actions
          </span>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              onClick={() => onNavigate('assistant')}
              className="flex items-center justify-between rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3.5 py-2.5 text-xs font-semibold text-[#171717] transition hover:border-[#6755E8] hover:bg-[#E8E2FF]/40"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-[#6755E8]" />
                AI Assistant
              </span>
              <ArrowRight className="h-3 w-3 text-[#777777]" />
            </button>
            <button
              onClick={() => onNavigate('collections')}
              className="flex items-center justify-between rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3.5 py-2.5 text-xs font-semibold text-[#171717] transition hover:border-[#171717] hover:bg-white"
            >
              <span className="flex items-center gap-2">
                <FolderKanban className="h-3.5 w-3.5 text-[#171717]" />
                New Collection
              </span>
              <ArrowRight className="h-3 w-3 text-[#777777]" />
            </button>
          </div>
        </div>

        {/* Wide Panel: Recently Saved Webpages */}
        <section className="overflow-hidden rounded-2xl border border-[#E4E4DE] bg-white lg:col-span-12">
          <div className="flex items-center justify-between border-b border-[#E4E4DE] px-6 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#171717]">
                Recently saved webpages
              </h2>
              <p className="text-xs text-[#777777]">Your latest captured research and articles</p>
            </div>
            <button
              onClick={() => onNavigate('library')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6755E8] hover:underline"
            >
              View library
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {sources.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="No webpages saved yet"
                description="Capture your first article or documentation page using the WebMind Chrome extension to start building your knowledge base."
              />
            </div>
          ) : (
            <div className="divide-y divide-[#EFEFE8]">
              {sources.slice(0, 6).map((src) => (
                <div
                  key={src.id}
                  className="group flex flex-col justify-between gap-3 px-6 py-3.5 transition hover:bg-[#F6F6F2]/70 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <button
                      onClick={() => onOpenSource(src.id)}
                      className="block truncate text-left text-sm font-semibold text-[#171717] transition group-hover:text-[#6755E8]"
                    >
                      {src.title}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#777777]">
                      <span className="font-medium text-[#555550]">{getDomain(src.url)}</span>
                      <span>·</span>
                      <span>{formatShortDate(src.created_at)}</span>
                      <span>·</span>
                      <span>{src.total_chunks} chunks</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <StatusBadge status={src.ingestion_status} />
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      title="Open original webpage"
                      className="rounded-lg border border-transparent p-1.5 text-[#777777] transition hover:border-[#E4E4DE] hover:bg-white hover:text-[#171717]"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
