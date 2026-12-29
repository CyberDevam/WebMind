import { ArrowUpRight, BookOpen, LayoutGrid, List, Search, Trash2 } from 'lucide-react'
import { EmptyState, StatusBadge } from '../components/ui'
import type { Source } from '../types'
import { formatExcerpt, formatShortDate, getDomain } from '../utils/format'

interface LibraryPageProps {
  sources: Source[]
  query: string
  onQueryChange: (v: string) => void
  status: string
  onStatusChange: (v: string) => void
  sort: 'newest' | 'oldest'
  onSortChange: (v: 'newest' | 'oldest') => void
  view: 'list' | 'grid'
  onViewChange: (v: 'list' | 'grid') => void
  onOpenSource: (id: number) => void
  onDeleteSource: (id: number) => void
}

export function LibraryPage({
  sources,
  query,
  onQueryChange,
  status,
  onStatusChange,
  sort,
  onSortChange,
  view,
  onViewChange,
  onOpenSource,
  onDeleteSource,
}: LibraryPageProps) {
  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-8">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-[#E4E4DE] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6755E8]">
            Research Archive
          </p>
          <h1 className="font-display mt-1 text-3xl font-extrabold text-[#171717]">
            Knowledge Library
          </h1>
          <p className="mt-1 text-xs text-[#777777]">
            {sources.length} {sources.length === 1 ? 'source' : 'sources'} matching your filters
          </p>
        </div>

        <div className="inline-flex self-start rounded-xl border border-[#E4E4DE] bg-white p-1">
          <button
            onClick={() => onViewChange('grid')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              view === 'grid' ? 'bg-[#171717] text-white' : 'text-[#777777] hover:text-[#171717]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Grid
          </button>
          <button
            onClick={() => onViewChange('list')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              view === 'list' ? 'bg-[#171717] text-white' : 'text-[#777777] hover:text-[#171717]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            List
          </button>
        </div>
      </header>

      {/* Controls */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Filter by title or URL…"
            className="w-full rounded-xl border border-[#E4E4DE] bg-white py-2.5 pl-10 pr-4 text-sm text-[#171717] placeholder-[#888880] focus:border-[#6755E8] focus:outline-none focus:ring-2 focus:ring-[#E8E2FF]"
          />
        </div>
        <select
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
          className="rounded-xl border border-[#E4E4DE] bg-white px-3.5 py-2.5 pr-8 text-xs font-medium text-[#171717] focus:border-[#6755E8] focus:outline-none"
        >
          <option value="all">All statuses</option>
          <option value="completed">Indexed</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="failed">Failed</option>
        </select>
        <select
          value={sort}
          onChange={(e) => onSortChange(e.target.value as 'newest' | 'oldest')}
          className="rounded-xl border border-[#E4E4DE] bg-white px-3.5 py-2.5 pr-8 text-xs font-medium text-[#171717] focus:border-[#6755E8] focus:outline-none"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>

      {/* Results */}
      {sources.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No matching sources found"
          description="Try clearing your search or status filter, or capture a new webpage with the WebMind extension."
        />
      ) : view === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sources.map((src) => (
            <article
              key={src.id}
              className="group flex flex-col justify-between rounded-2xl border border-[#E4E4DE] bg-white p-5 transition hover:border-[#171717] hover:shadow-brutal-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6755E8]">
                    {getDomain(src.url)}
                  </span>
                  <StatusBadge status={src.ingestion_status} />
                </div>

                <button
                  onClick={() => onOpenSource(src.id)}
                  className="font-display mt-3 line-clamp-2 text-left text-[16px] font-bold leading-snug text-[#171717] transition group-hover:text-[#6755E8]"
                >
                  {src.title}
                </button>

                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#666660]">
                  {formatExcerpt(src.description || src.content, 200)}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#EFEFE8] pt-3 text-[11px] text-[#777777]">
                <div className="flex items-center gap-2">
                  <span>{formatShortDate(src.created_at)}</span>
                  <span>·</span>
                  <span>{src.total_chunks} chunks</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    title="Open original webpage"
                    className="rounded-lg p-1.5 text-[#555550] transition hover:bg-[#F6F6F2] hover:text-[#171717]"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <button
                    onClick={() => onDeleteSource(src.id)}
                    title="Delete source"
                    className="rounded-lg p-1.5 text-[#777777] transition hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E4E4DE] bg-white">
          <div className="hidden grid-cols-12 border-b border-[#E4E4DE] bg-[#FBFBF9] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#777777] sm:grid">
            <div className="col-span-5">Source</div>
            <div className="col-span-2">Domain</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-1 text-right">Chunks</div>
            <div className="col-span-2 text-right">Actions</div>
          </div>
          <div className="divide-y divide-[#EFEFE8]">
            {sources.map((src) => (
              <div
                key={src.id}
                className="group grid grid-cols-1 items-center gap-2 px-5 py-3.5 text-sm transition hover:bg-[#F6F6F2]/70 sm:grid-cols-12"
              >
                <div className="col-span-5 min-w-0">
                  <button
                    onClick={() => onOpenSource(src.id)}
                    className="block truncate text-left font-semibold text-[#171717] transition group-hover:text-[#6755E8]"
                  >
                    {src.title}
                  </button>
                  <span className="text-[11px] text-[#777777] sm:hidden">
                    {getDomain(src.url)} · {formatShortDate(src.created_at)}
                  </span>
                </div>
                <span className="col-span-2 hidden truncate text-xs text-[#666660] sm:block">
                  {getDomain(src.url)}
                </span>
                <div className="col-span-2">
                  <StatusBadge status={src.ingestion_status} />
                </div>
                <span className="col-span-1 hidden text-right text-xs text-[#666660] sm:block">
                  {src.total_chunks}
                </span>
                <div className="col-span-2 flex justify-end gap-2">
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E4E4DE] bg-white px-2.5 py-1 text-xs font-medium text-[#171717] transition hover:border-[#171717]"
                  >
                    Open
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                  <button
                    onClick={() => onDeleteSource(src.id)}
                    title="Delete source"
                    className="rounded-lg border border-transparent p-1.5 text-[#777777] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
