import { ArrowUpRight, Search, Sparkles } from 'lucide-react'
import { Button, EmptyState, ErrorBanner } from '../components/ui'
import type { RetrievalResult } from '../types'
import { formatExcerpt, getDomain } from '../utils/format'

const SUGGESTED_SEARCHES = [
  'Main architecture decisions',
  'Performance optimization techniques',
  'Key takeaways from recent articles',
]

interface SearchPageProps {
  query: string
  results: RetrievalResult[]
  loading: boolean
  error: string | null
  onQueryChange: (v: string) => void
  onSearch: (override?: string) => void
  onOpenSource: (id: number) => void
}

export function SearchPage({
  query,
  results,
  loading,
  error,
  onQueryChange,
  onSearch,
  onOpenSource,
}: SearchPageProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <header className="border-b border-[#E4E4DE] pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6755E8]">
          Semantic Retrieval
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-[#171717]">Smart Search</h1>
        <p className="mt-1 text-xs text-[#777777]">
          Find concepts and relevant passages across every indexed webpage in your library.
        </p>
      </header>

      {/* Large Search Input */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6755E8]" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !loading) onSearch()
            }}
            placeholder="Search concepts, ideas, or phrases…"
            className="w-full rounded-2xl border border-[#171717] bg-white py-3.5 pl-12 pr-4 text-sm text-[#171717] placeholder-[#888880] shadow-brutal-sm focus:border-[#6755E8] focus:outline-none"
          />
        </div>
        <Button
          variant="primary"
          onClick={() => onSearch()}
          disabled={loading || !query.trim()}
          className="rounded-2xl px-6 py-3.5"
        >
          {loading ? 'Searching…' : 'Search'}
        </Button>
      </div>

      {/* Suggested Searches */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium text-[#777777]">Try:</span>
        {SUGGESTED_SEARCHES.map((s) => (
          <button
            key={s}
            onClick={() => {
              onQueryChange(s)
              onSearch(s)
            }}
            className="inline-flex items-center gap-1 rounded-full border border-[#E4E4DE] bg-white px-3 py-1 text-xs font-medium text-[#555550] transition hover:border-[#6755E8] hover:bg-[#E8E2FF]/50 hover:text-[#171717]"
          >
            <Sparkles className="h-3 w-3 text-[#6755E8]" />
            {s}
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} />}

      {/* Results */}
      {results.length === 0 && !loading && !error ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="Search your indexed knowledge"
          description="Enter a natural-language query above to retrieve the most semantically relevant chunks from your saved sources."
        />
      ) : (
        <div className="space-y-3">
          {results.map((r) => (
            <article
              key={r.chunk_id}
              className="rounded-2xl border border-[#E4E4DE] bg-white p-5 transition hover:border-[#171717]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6755E8]">
                    {getDomain(r.source_url)}
                  </span>
                  <button
                    onClick={() => onOpenSource(r.source_id)}
                    className="font-display mt-0.5 block text-left text-base font-bold text-[#171717] transition hover:text-[#6755E8]"
                  >
                    {r.source_title}
                  </button>
                </div>
                <span className="shrink-0 rounded-full border border-[#171717]/15 bg-[#D7FF75]/65 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#171717]">
                  {(r.score * 100).toFixed(0)}% match
                </span>
              </div>

              <p className="mt-2.5 text-sm leading-relaxed text-[#444440]">
                {formatExcerpt(r.content, 380)}
              </p>

              <div className="mt-3.5 flex items-center justify-between border-t border-[#EFEFE8] pt-3 text-xs">
                <span className="text-[#888880]">Chunk #{r.chunk_index + 1}</span>
                <a
                  href={r.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#6755E8] hover:underline"
                >
                  Open original webpage
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
