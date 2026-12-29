import React, { useState } from 'react'
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react'
import { loginUser, registerUser, setSessionMeta, setStoredToken } from '../services/api'
import type { AuthUser } from '../types'

interface AuthViewProps {
  onAuthenticated: (user: AuthUser) => void
}

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const switchMode = (next: 'login' | 'register') => {
    setMode(next)
    setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter a valid email address.')
      return
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setError('Enter your full name.')
        return
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.')
        return
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }
    } else if (!password) {
      setError('Enter your password.')
      return
    }

    setLoading(true)
    try {
      const res =
        mode === 'register'
          ? await registerUser({ full_name: fullName.trim(), email: trimmedEmail, password })
          : await loginUser({ email: trimmedEmail, password })

      await setStoredToken(res.access_token)
      await setSessionMeta({
        user: res.user,
        expiresAt: Date.now() + 86400 * 1000,
      })
      onAuthenticated(res.user)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : mode === 'register'
            ? 'Unable to create account.'
            : 'Invalid email or password.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-center overflow-hidden bg-[#0D0D10] px-4 py-8 text-[#F5F5F2]">
      {/* Subtle violet ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[22%] h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-90 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(121,101,245,0.28) 0%, rgba(121,101,245,0.06) 50%, transparent 75%)',
        }}
      />

      {/* Brand */}
      <div className="relative mb-6 flex flex-col items-center text-center">
        <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#7965F5]/55 bg-[#1B1B22] text-lg font-extrabold text-[#D7FF75] shadow-[0_0_28px_rgba(121,101,245,0.38)]">
          W
        </div>
        <h1 className="font-display text-lg font-extrabold tracking-[0.06em] text-[#F5F5F2]">
          WEBMIND
        </h1>
        <p className="mt-1 text-[11px] text-[#A2A2AA]">Your Personal Intelligence Layer.</p>
        <p className="font-display mt-3 text-[21px] font-bold tracking-tight text-[#F5F5F2]">
          Your knowledge starts here.
        </p>
      </div>

      {/* Auth Card */}
      <div className="relative rounded-2xl border border-[#2D2D38] bg-[#16161B]/90 p-4 shadow-[0_14px_40px_rgba(0,0,0,0.45)] backdrop-blur-md">
        <div className="mb-4 grid grid-cols-2 rounded-xl border border-[#2D2D38] bg-[#0F0F13] p-1">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`rounded-lg py-2 text-[11px] font-semibold transition ${
              mode === 'login'
                ? 'bg-[#7965F5] text-white shadow-[0_0_16px_rgba(121,101,245,0.45)]'
                : 'text-[#A2A2AA] hover:text-[#F5F5F2]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`rounded-lg py-2 text-[11px] font-semibold transition ${
              mode === 'register'
                ? 'bg-[#7965F5] text-white shadow-[0_0_16px_rgba(121,101,245,0.45)]'
                : 'text-[#A2A2AA] hover:text-[#F5F5F2]'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#A2A2AA]">Full name</label>
              <input
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-[#33333B] bg-[#111113] px-3 py-2 text-xs text-[#F5F5F2] placeholder-[#6E6E78] focus:border-[#7965F5] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#A2A2AA]">Email</label>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#33333B] bg-[#111113] px-3 py-2 text-xs text-[#F5F5F2] placeholder-[#6E6E78] focus:border-[#7965F5] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#A2A2AA]">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter password'}
                className="w-full rounded-xl border border-[#33333B] bg-[#111113] py-2 pl-3 pr-9 text-xs text-[#F5F5F2] placeholder-[#6E6E78] focus:border-[#7965F5] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A2A2AA] hover:text-[#F5F5F2]"
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#A2A2AA]">
                Confirm password
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-xl border border-[#33333B] bg-[#111113] px-3 py-2 text-xs text-[#F5F5F2] placeholder-[#6E6E78] focus:border-[#7965F5] focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#7965F5] px-3.5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(121,101,245,0.45)] transition hover:bg-[#6A55E8] disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {mode === 'register' ? 'Creating account…' : 'Signing in…'}
              </>
            ) : (
              <>
                {mode === 'register' ? 'Create Account' : 'Sign In'}
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </form>
      </div>

      <p className="mt-4 text-center text-[10px] text-[#7E7E8A]">
        Uses the same account as your WebMind dashboard.
      </p>
    </div>
  )
}
