import { ArrowRight, BookOpen, FileText, FolderKanban, LayoutDashboard, Search, Settings, Sparkles } from 'lucide-react'
import type { Source } from '../types'
import { getDomain } from '../utils/format'
import type { Page } from './Sidebar'

const QUICK_PAGES: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'library', label: 'Knowledge Library', icon: BookOpen },
  { id: 'collections', label: 'Collections', icon: FolderKanban },
  { id: 'search', label: 'Smart Search', icon: Search },
  { id: 'assistant', label: 'AI Assistant', icon: Sparkles },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function CommandPalette({
  open,
  query,
  onQueryChange,
  onClose,
  onNavigate,
  onOpenSource,
  sources,
}: {
  open: boolean
  query: string
  onQueryChange: (q: string) => void
  onClose: () => void
  onNavigate: (page: Page) => void
  onOpenSource: (id: number) => void
  sources: Source[]
}) {
  if (!open) return null

  const q = query.trim().toLowerCase()
  const matchedPages = QUICK_PAGES.filter((p) => !q || p.label.toLowerCase().includes(q))
  const matchedSources = sources
    .filter((s) => !q || s.title.toLowerCase().includes(q) || s.url.toLowerCase().includes(q))
    .slice(0, 6)

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#171717]/35 px-4 pt-20 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#171717] bg-white/95 shadow-brutal backdrop-blur-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[#E4E4DE] px-4 py-3.5">
          <Search className="h-4 w-4 text-[#6755E8]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Jump to a page or search saved sources…"
            className="w-full bg-transparent text-sm text-[#171717] placeholder-[#999990] focus:outline-none"
          />
          <kbd className="rounded border border-[#E4E4DE] bg-[#F6F6F2] px-1.5 py-0.5 font-mono text-[10px] text-[#777777]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {matchedPages.length > 0 && (
            <div>
              <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#777777]">
                Workspace
              </p>
              {matchedPages.map((p) => {
                const Icon = p.icon
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      onNavigate(p.id)
                      onClose()
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#171717] transition hover:bg-[#E8E2FF]/60"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-3.5 w-3.5 text-[#777777]" />
                      {p.label}
                    </span>
                    <ArrowRight className="h-3 w-3 text-[#777777]" />
                  </button>
                )
              })}
            </div>
          )}

          {matchedSources.length > 0 && (
            <div className="mt-2">
              <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#777777]">
                Saved sources
              </p>
              {matchedSources.map((src) => (
                <button
                  key={src.id}
                  onClick={() => onOpenSource(src.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-xs transition hover:bg-[#F6F6F2]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-[#6755E8]" />
                    <span className="truncate font-medium text-[#171717]">{src.title}</span>
                  </span>
                  <span className="shrink-0 text-[10px] text-[#777777]">{getDomain(src.url)}</span>
                </button>
              ))}
            </div>
          )}

          {matchedPages.length === 0 && matchedSources.length === 0 && (
            <p className="py-8 text-center text-xs text-[#777777]">No matching pages or sources.</p>
          )}
        </div>
      </div>
    </div>
  )
}
