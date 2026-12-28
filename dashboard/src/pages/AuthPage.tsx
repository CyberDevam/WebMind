import React, { useState } from 'react'
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react'
import { api, setStoredToken } from '../services/api'
import type { AuthUser } from '../types'

interface AuthPageProps {
  onAuthenticated: (user: AuthUser) => void
}

export function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const switchMode = (next: 'login' | 'register') => {
    setMode(next)
    setError(null)
    setSuccess(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.')
      return
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setError('Please enter your full name.')
        return
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.')
        return
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }
    } else if (!password) {
      setError('Please enter your password.')
      return
    }

    setLoading(true)
    try {
      const res =
        mode === 'register'
          ? await api.register({
              full_name: fullName.trim(),
              email: trimmedEmail,
              password,
            })
          : await api.login({ email: trimmedEmail, password })

      setStoredToken(res.access_token)
      setSuccess(
        mode === 'register'
          ? 'Account created! Redirecting to your workspace…'
          : 'Signed in! Loading your workspace…',
      )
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F6F2] px-4 py-10 text-[#171717]">
      <div className="w-full max-w-[440px]">
        {/* Brand Header */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#171717] bg-[#171717] text-base font-extrabold text-[#D7FF75] shadow-[2.5px_2.5px_0px_#6755E8]">
              W
            </div>
            <span className="font-display text-lg font-extrabold tracking-[0.06em] text-[#171717]">
              WEBMIND
            </span>
          </div>
          <h1 className="font-display text-3xl font-extrabold leading-[1.12] tracking-[-0.03em] text-[#171717] sm:text-4xl">
            Your knowledge deserves a home.
          </h1>
          <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#666660]">
            Sign in to access your personal intelligence workspace.
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl border border-[#171717] bg-white/95 p-6 shadow-brutal backdrop-blur-md sm:p-7">
          {/* Mode Toggle */}
          <div className="mb-6 grid grid-cols-2 rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'login'
                  ? 'border border-[#171717] bg-[#171717] text-white'
                  : 'text-[#666660] hover:text-[#171717]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'register'
                  ? 'border border-[#171717] bg-[#171717] text-white'
                  : 'text-[#666660] hover:text-[#171717]'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Alerts */}
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#171717]/20 bg-[#D7FF75]/60 px-3.5 py-2.5 text-xs font-medium text-[#171717]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="mb-1.5 block text-xs font-semibold text-[#171717]"
                >
                  Full name
                </label>
                <input
                  id="auth-full-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Devam Gandhi"
                  className="w-full rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3.5 py-2.5 text-sm text-[#171717] placeholder-[#888880] transition focus:border-[#6755E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8E2FF]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-semibold text-[#171717]"
              >
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3.5 py-2.5 text-sm text-[#171717] placeholder-[#888880] transition focus:border-[#6755E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8E2FF]"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-xs font-semibold text-[#171717]"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                  className="w-full rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] py-2.5 pl-3.5 pr-10 text-sm text-[#171717] placeholder-[#888880] transition focus:border-[#6755E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8E2FF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777777] transition hover:text-[#171717]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="mb-1.5 block text-xs font-semibold text-[#171717]"
                >
                  Confirm password
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3.5 py-2.5 text-sm text-[#171717] placeholder-[#888880] transition focus:border-[#6755E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8E2FF]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-[#171717] bg-[#6755E8] px-4 py-3 text-sm font-semibold text-white shadow-brutal-sm transition hover:bg-[#5745D6] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {mode === 'register' ? 'Creating account…' : 'Signing in…'}
                </>
              ) : (
                <>
                  {mode === 'register' ? 'Create Account' : 'Sign In'}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-[11px] text-[#777777]">
          Protected workspace · Authentication required to access saved knowledge.
        </p>
      </div>
    </div>
  )
}
