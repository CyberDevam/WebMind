import {
  BookOpen,
  Download,
  FolderKanban,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
} from 'lucide-react'

export type Page = 'overview' | 'library' | 'detail' | 'collections' | 'search' | 'assistant' | 'extension' | 'settings'

interface SidebarProps {
  page: Page
  onNavigate: (page: Page) => void
  onOpenCmd: () => void
  onRefresh: () => void
  loading: boolean
  collapsed: boolean
  onToggleCollapse: () => void
  counts: { sources: number; collections: number }
}

const NAV_ITEMS: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'library', label: 'Knowledge Library', icon: BookOpen },
  { id: 'collections', label: 'Collections', icon: FolderKanban },
  { id: 'search', label: 'Smart Search', icon: Search },
  { id: 'assistant', label: 'AI Assistant', icon: Sparkles },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function Sidebar({
  page,
  onNavigate,
  onOpenCmd,
  onRefresh,
  loading,
  collapsed,
  onToggleCollapse,
  counts,
}: SidebarProps) {
  return (
    <aside
      className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#E4E4DE] bg-[#FBFBF9] transition-all duration-200 md:flex ${
        collapsed ? 'w-[68px]' : 'w-[260px]'
      }`}
    >
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-[#E4E4DE] px-4">
        <button
          onClick={() => onNavigate('overview')}
          className="flex items-center gap-2.5 overflow-hidden text-left"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#171717] bg-[#171717] text-xs font-extrabold text-[#D7FF75] shadow-[2px_2px_0px_#6755E8]">
            W
          </div>
          {!collapsed && (
            <div className="truncate">
              <span className="font-display block text-[15px] font-bold tracking-tight text-[#171717]">
                WebMind
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.08em] text-[#777777]">
                Knowledge OS
              </span>
            </div>
          )}
        </button>
        {!collapsed && (
          <button
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            className="rounded-lg p-1.5 text-[#777777] transition hover:bg-[#ECECE6] hover:text-[#171717]"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Cmd+K Search Trigger */}
      <div className="px-3 pt-3">
        <button
          onClick={onOpenCmd}
          title="Quick jump (⌘K)"
          className={`flex w-full items-center rounded-xl border border-[#E4E4DE] bg-white px-2.5 py-2 text-xs text-[#777777] transition hover:border-[#171717]/30 hover:text-[#171717] ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Jump to…</span>}
          </span>
          {!collapsed && (
            <kbd className="rounded-md border border-[#E4E4DE] bg-[#F6F6F2] px-1.5 py-0.5 font-mono text-[10px] text-[#777777]">
              ⌘K
            </kbd>
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = page === item.id || (page === 'detail' && item.id === 'library')
          const count =
            item.id === 'library'
              ? counts.sources
              : item.id === 'collections'
                ? counts.collections
                : undefined

          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              title={collapsed ? item.label : undefined}
              className={`group flex w-full items-center rounded-xl px-2.5 py-2 text-[13px] font-medium transition-all duration-150 ${
                collapsed ? 'justify-center' : 'justify-between'
              } ${
                active
                  ? 'border border-[#171717] bg-[#171717] text-white shadow-[2px_2px_0px_#6755E8]'
                  : 'border border-transparent text-[#555550] hover:bg-[#ECECE6]/70 hover:text-[#171717]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-[#D7FF75]' : 'text-[#777777] group-hover:text-[#171717]'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>
              {!collapsed && typeof count === 'number' && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    active ? 'bg-white/15 text-[#D7FF75]' : 'bg-[#ECECE6] text-[#666660]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="space-y-2 border-t border-[#E4E4DE] p-3">
        {collapsed && (
          <button
            onClick={onToggleCollapse}
            title="Expand sidebar"
            className="flex w-full items-center justify-center rounded-xl border border-[#E4E4DE] bg-white p-2 text-[#777777] transition hover:text-[#171717]"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}
        <button
          onClick={() => onNavigate('extension')}
          title="Download Chrome Extension"
          className={`flex w-full items-center gap-2 rounded-xl border border-[#171717] bg-[#D7FF75] px-2.5 py-2 text-xs font-semibold text-[#171717] transition hover:bg-[#c8f55e] ${
            collapsed ? 'justify-center' : 'justify-center'
          }`}
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          {!collapsed && <span>Get Extension</span>}
        </button>
        <button
          onClick={onRefresh}
          title="Refresh workspace data"
          className={`flex w-full items-center gap-2 rounded-xl border border-[#E4E4DE] bg-white px-2.5 py-2 text-xs font-medium text-[#555550] transition hover:border-[#171717]/30 hover:text-[#171717] ${
            collapsed ? 'justify-center' : 'justify-center'
          }`}
        >
          <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${loading ? 'animate-spin text-[#6755E8]' : ''}`} />
          {!collapsed && <span>{loading ? 'Syncing…' : 'Sync workspace'}</span>}
        </button>
      </div>
    </aside>
  )
}

export function MobileNav({
  page,
  onNavigate,
  onOpenCmd,
}: {
  page: Page
  onNavigate: (page: Page) => void
  onOpenCmd: () => void
}) {
  return (
    <div className="sticky top-0 z-30 border-b border-[#E4E4DE] bg-[#FBFBF9]/90 px-4 py-3 backdrop-blur-md md:hidden">
      <div className="flex items-center justify-between">
        <button onClick={() => onNavigate('overview')} className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#171717] bg-[#171717] text-[11px] font-extrabold text-[#D7FF75]">
            W
          </div>
          <span className="font-display text-sm font-bold text-[#171717]">WebMind</span>
        </button>
        <button
          onClick={onOpenCmd}
          className="flex items-center gap-1.5 rounded-lg border border-[#E4E4DE] bg-white px-2.5 py-1.5 text-xs text-[#777777]"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Jump</span>
        </button>
      </div>
      <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
        {NAV_ITEMS.map((item) => {
          const active = page === item.id || (page === 'detail' && item.id === 'library')
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                active
                  ? 'border-[#171717] bg-[#171717] text-white'
                  : 'border-[#E4E4DE] bg-white text-[#555550]'
              }`}
            >
              {item.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
