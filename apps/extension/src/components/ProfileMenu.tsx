import { useEffect, useRef, useState } from 'react'
import { LogOut, LayoutDashboard } from 'lucide-react'
import type { AuthUser } from '../types'

interface ProfileMenuProps {
  user: AuthUser
  onSignOut: () => void
}

export function ProfileMenu({ user, onSignOut }: ProfileMenuProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const displayName = user.full_name?.trim() || user.email.split('@')[0]
  const initial = displayName.charAt(0).toUpperCase()

  const dashboardUrl = import.meta.env.VITE_API_DASHBOARD_URL

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onKey)

    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={displayName}
        className="flex h-7 items-center gap-1.5 rounded-lg border border-[#33333B] bg-[#1B1B20] pl-1 pr-2 text-[10px] font-semibold text-[#F5F5F2] transition hover:border-[#7965F5]"
      >
        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#7965F5] text-[10px] font-bold text-white">
          {initial}
        </span>
        <span className="max-w-[68px] truncate">{displayName}</span>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-40 mt-1.5 w-52 rounded-xl border border-[#33333B] bg-[#1B1B20] p-3 shadow-xl">
          <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[#7E7E8A]">
            WebMind Account
          </p>

          <p className="mt-1.5 truncate text-xs font-bold text-[#F5F5F2]">
            {displayName}
          </p>

          <p className="truncate text-[10px] text-[#A2A2AA]">
            {user.email}
          </p>

          <div className="mt-2 flex items-center gap-1.5 border-y border-[#33333B] py-1.5 text-[10px] text-[#D7FF75]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D7FF75]" />
            Authenticated
          </div>

          {/* Dashboard Button */}
          <button
            type="button"
            onClick={() => {
              if (!dashboardUrl) {
                console.error('VITE_API_DASHBOARD_URL is not configured')
                return
              }

              window.open(dashboardUrl, '_blank', 'noopener,noreferrer')
              setOpen(false)
            }}
            disabled={!dashboardUrl}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#7965F5]/40 bg-[#7965F5]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#F5F5F2] transition hover:bg-[#7965F5]/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LayoutDashboard className="h-3 w-3" />
            Dashboard
          </button>
          {/* Sign Out Button */}
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onSignOut()
            }}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#33333B] bg-[#111113] px-2.5 py-1.5 text-[11px] font-medium text-[#F5F5F2] transition hover:border-rose-500/40 hover:text-rose-300"
          >
            <LogOut className="h-3 w-3" />
            Sign Out
          </button>
        </div>
      )}
    </div>
  )
}
