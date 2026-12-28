import React from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; dot: string; text: string; label: string }> = {
    completed: {
      bg: 'bg-[#D7FF75]/60 border-[#171717]/15',
      dot: 'bg-[#171717]',
      text: 'text-[#171717]',
      label: 'Indexed',
    },
    connected: {
      bg: 'bg-[#D7FF75]/60 border-[#171717]/15',
      dot: 'bg-[#171717]',
      text: 'text-[#171717]',
      label: 'Connected',
    },
    ok: {
      bg: 'bg-[#D7FF75]/60 border-[#171717]/15',
      dot: 'bg-[#171717]',
      text: 'text-[#171717]',
      label: 'Healthy',
    },
    processing: {
      bg: 'bg-[#E8E2FF] border-[#6755E8]/25',
      dot: 'bg-[#6755E8] animate-pulse',
      text: 'text-[#4B3AC4]',
      label: 'Processing',
    },
    pending: {
      bg: 'bg-[#F6F6F2] border-[#E4E4DE]',
      dot: 'bg-[#999990]',
      text: 'text-[#666660]',
      label: 'Pending',
    },
    degraded: {
      bg: 'bg-amber-50 border-amber-200',
      dot: 'bg-amber-500',
      text: 'text-amber-800',
      label: 'Degraded',
    },
    failed: {
      bg: 'bg-rose-50 border-rose-200',
      dot: 'bg-rose-500',
      text: 'text-rose-700',
      label: 'Failed',
    },
    error: {
      bg: 'bg-rose-50 border-rose-200',
      dot: 'bg-rose-500',
      text: 'text-rose-700',
      label: 'Error',
    },
    not_configured: {
      bg: 'bg-[#F6F6F2] border-[#E4E4DE]',
      dot: 'bg-[#999990]',
      text: 'text-[#666660]',
      label: 'Not configured',
    },
  }
  const style = map[status] || map.pending
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${style.bg} ${style.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  )
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'brutal' | 'danger' | 'ghost'
  size?: 'sm' | 'md'
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50'
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
  }
  const variants = {
    primary: 'bg-[#6755E8] text-white hover:bg-[#5745D6] active:translate-y-px',
    secondary:
      'border border-[#E4E4DE] bg-white text-[#171717] hover:border-[#171717]/30 hover:bg-[#FCFCFA]',
    brutal:
      'border border-[#171717] bg-[#171717] text-white shadow-brutal-sm hover:bg-[#2a2a2a] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none',
    danger:
      'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:border-rose-300',
    ghost: 'text-[#777777] hover:bg-[#ECECE6] hover:text-[#171717]',
  }
  return <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props} />
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D6D6CE] bg-white/60 px-6 py-14 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] text-[#171717]">
        {icon}
      </div>
      <h3 className="font-display text-base font-semibold text-[#171717]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#777777]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <span className="leading-relaxed">{message}</span>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="text-rose-500 hover:text-rose-800">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}

export function Toast({
  message,
  type = 'success',
  onClose,
}: {
  message: string
  type?: 'success' | 'info' | 'error'
  onClose: () => void
}) {
  const styles = {
    success: 'border-[#171717] bg-[#171717] text-white shadow-brutal-sm',
    info: 'border-[#6755E8]/30 bg-[#E8E2FF] text-[#171717]',
    error: 'border-rose-300 bg-rose-50 text-rose-900',
  }
  const Icon = type === 'success' ? CheckCircle2 : type === 'error' ? AlertCircle : Info
  return (
    <div
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs font-medium ${styles[type]}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{message}</span>
      <button onClick={onClose} className="ml-1 opacity-70 hover:opacity-100">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

export function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-[#E4E4DE] bg-white p-5">
      <div className="h-3 w-24 rounded bg-[#ECECE6]" />
      <div className="mt-3 h-5 w-3/4 rounded bg-[#ECECE6]" />
      <div className="mt-2 h-3 w-full rounded bg-[#F2F2EC]" />
      <div className="mt-1.5 h-3 w-2/3 rounded bg-[#F2F2EC]" />
    </div>
  )
}
