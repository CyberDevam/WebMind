import { useEffect, useRef, useState } from 'react'
import { LogOut } from 'lucide-react'
import type { AuthUser } from '../types'

interface ProfileMenuProps {
  user: AuthUser
  onSignOut: () => void
}

export function ProfileMenu({ user, onSignOut }: ProfileMenuProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const closeTimerRef = useRef<number | null>(null)

  const displayName = user.full_name?.trim() || user.email.split('@')[0]
  const initial = displayName.charAt(0).toUpperCase()

  const cancelClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  const handleMouseEnter = () => {
    cancelClose()
    setOpen(true)
  }

  const handleMouseLeave = () => {
    cancelClose()
    closeTimerRef.current = window.setTimeout(() => setOpen(false), 150)
  }

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      cancelClose()
      document.removeEventListener('mousedown', onClickOutside)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full border border-[#E4E4DE] bg-white py-1 pl-1 pr-3 text-xs font-semibold text-[#171717] transition hover:border-[#171717]"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#171717] text-[11px] font-bold text-[#D7FF75]">
          {initial}
        </span>
        <span className="max-w-[120px] truncate">{displayName}</span>
      </button>

      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 pt-2">
          <div className="w-64 rounded-2xl border border-[#171717] bg-white p-4 shadow-brutal-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#777777]">
              WebMind Account
            </p>

            <div className="mt-3 flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#171717] bg-[#171717] text-sm font-bold text-[#D7FF75]">
                {initial}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#171717]">{displayName}</p>
                <p className="truncate text-[11px] text-[#777777]">{user.email}</p>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-1.5 border-y border-[#EFEFE8] py-2 text-[11px] font-medium text-[#171717]">
              <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
              Authenticated
            </div>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onSignOut()
              }}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3 py-2 text-xs font-semibold text-[#171717] transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
