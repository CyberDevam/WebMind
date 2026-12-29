import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api, setStoredToken, setUnauthorizedHandler } from '../services/api'
import type { AuthUser } from '../types'

export type AuthStatus =
  | 'INITIALIZING'
  | 'AUTHENTICATED'
  | 'UNAUTHENTICATED'
  | 'REFRESHING'
  | 'ERROR'

interface SessionMeta {
  user: AuthUser
  expiresAt: number
}

const SESSION_META_KEY = 'webmind_dashboard_session_meta'
const REFRESH_BUFFER_MS = 5 * 60 * 1000 // Refresh if < 5 minutes remaining

function readSessionMeta(): SessionMeta | null {
  try {
    const raw = window.localStorage.getItem(SESSION_META_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as SessionMeta
    if (!parsed?.user?.id || typeof parsed.expiresAt !== 'number') return null
    return parsed
  } catch {
    return null
  }
}

function writeSessionMeta(meta: SessionMeta | null): void {
  try {
    if (meta) {
      window.localStorage.setItem(SESSION_META_KEY, JSON.stringify(meta))
    } else {
      window.localStorage.removeItem(SESSION_META_KEY)
    }
  } catch {
    // Ignore storage errors.
  }
}

interface AuthContextValue {
  status: AuthStatus
  user: AuthUser | null
  error: string | null
  setAuthenticated: (user: AuthUser, expiresInSeconds?: number) => void
  signOut: () => void
  retry: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('INITIALIZING')
  const [user, setUser] = useState<AuthUser | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inFlightRefresh = useRef<Promise<void> | null>(null)

  const clearLocalSession = useCallback(() => {
    setStoredToken(null)
    writeSessionMeta(null)
    setUser(null)
    setError(null)
    setStatus('UNAUTHENTICATED')
  }, [])

  const setAuthenticated = useCallback((nextUser: AuthUser, expiresInSeconds = 86400) => {
    const meta: SessionMeta = {
      user: nextUser,
      expiresAt: Date.now() + expiresInSeconds * 1000,
    }
    writeSessionMeta(meta)
    setUser(nextUser)
    setError(null)
    setStatus('AUTHENTICATED')
  }, [])

  const signOut = useCallback(() => {
    // Clears only the dashboard's HttpOnly cookie session (independent of extension Bearer session).
    void api.logout().catch(() => undefined)
    clearLocalSession()
  }, [clearLocalSession])

  const revalidateSingleFlight = useCallback(
    async (needsRefresh: boolean, hadCachedSession: boolean) => {
      if (inFlightRefresh.current) return inFlightRefresh.current

      const task = (async () => {
        try {
          if (needsRefresh) {
            if (!hadCachedSession) setStatus('REFRESHING')
            const refreshed = await api.refresh()
            setStoredToken(refreshed.access_token)
            setAuthenticated(refreshed.user, refreshed.expires_in)
          } else {
            const me = await api.me()
            const meta = readSessionMeta()
            writeSessionMeta({
              user: me,
              expiresAt: meta?.expiresAt ?? Date.now() + 86400 * 1000,
            })
            setUser(me)
            setStatus('AUTHENTICATED')
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Session verification failed.'
          const isUnauthorized =
            message.includes('401') ||
            message.toLowerCase().includes('unauthorized') ||
            message.toLowerCase().includes('authentication required') ||
            message.toLowerCase().includes('expired') ||
            message.toLowerCase().includes('invalid token')

          if (isUnauthorized) {
            clearLocalSession()
          } else if (!hadCachedSession) {
            setError(message)
            setStatus('ERROR')
          }
        } finally {
          inFlightRefresh.current = null
        }
      })()

      inFlightRefresh.current = task
      return task
    },
    [clearLocalSession, setAuthenticated],
  )

  const initialize = useCallback(() => {
    setError(null)
    const meta = readSessionMeta()
    const now = Date.now()

    // Fast path: hydrate UI immediately from non-sensitive cached identity
    if (meta && meta.expiresAt > now) {
      setUser(meta.user)
      setStatus('AUTHENTICATED')
      const needsRefresh = meta.expiresAt - now < REFRESH_BUFFER_MS
      void revalidateSingleFlight(needsRefresh, true)
      return
    }

    // No valid local metadata — check HttpOnly cookie with backend
    setStatus('INITIALIZING')
    void revalidateSingleFlight(false, false)
  }, [revalidateSingleFlight])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearLocalSession()
    })
    return () => setUnauthorizedHandler(null)
  }, [clearLocalSession])

  useEffect(() => {
    initialize()
  }, [initialize])

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        error,
        setAuthenticated,
        signOut,
        retry: initialize,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
