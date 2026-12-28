import type {
  AuthTokenResponse,
  AuthUser,
  ChatMessage,
  ChatResult,
  ExplainResult,
  ExplanationLevel,
  SaveSourcePayload,
  SaveSourceResult,
  SummaryResult,
} from '../types'

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:8000'

const TOKEN_STORAGE_KEY = 'webmind_auth_token'

export async function getStoredToken(): Promise<string | null> {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const result = await chrome.storage.local.get(TOKEN_STORAGE_KEY)
      const val = result[TOKEN_STORAGE_KEY]
      return typeof val === 'string' && val.length > 0 ? val : null
    }
  } catch {
    // Fallback to localStorage outside extension context.
  }
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export async function setStoredToken(token: string | null): Promise<void> {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      if (token) {
        await chrome.storage.local.set({ [TOKEN_STORAGE_KEY]: token })
      } else {
        await chrome.storage.local.remove(TOKEN_STORAGE_KEY)
      }
      return
    }
  } catch {
    // Fallback below.
  }
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore restricted storage.
  }
}

let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

async function authHeaders(): Promise<Record<string, string>> {
  const token = await getStoredToken()
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  return headers
}

async function postJson<T>(
  path: string,
  payload: unknown,
  options?: { skipAuthRedirect?: boolean },
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: await authHeaders(),
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error(`Backend unavailable at ${API_BASE_URL}. Make sure FastAPI is running.`)
  }

  let body: Record<string, unknown> | null = null
  try {
    body = (await response.json()) as Record<string, unknown>
  } catch {
    body = null
  }

  if (!response.ok) {
    if (response.status === 401 && !options?.skipAuthRedirect) {
      await setStoredToken(null)
      unauthorizedHandler?.()
    }
    const detail =
      typeof body?.detail === 'string'
        ? body.detail
        : `Request failed (HTTP ${response.status}).`
    throw new Error(detail)
  }

  return body as T
}

export async function registerUser(payload: {
  full_name: string
  email: string
  password: string
}): Promise<AuthTokenResponse> {
  return postJson<AuthTokenResponse>('/api/v1/auth/register', payload, {
    skipAuthRedirect: true,
  })
}

export async function loginUser(payload: {
  email: string
  password: string
}): Promise<AuthTokenResponse> {
  return postJson<AuthTokenResponse>('/api/v1/auth/login', payload, {
    skipAuthRedirect: true,
  })
}

export async function logoutUser(): Promise<void> {
  try {
    await fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: await authHeaders(),
    })
  } catch {
    // Best-effort server cookie clear.
  }
}

export async function fetchMe(): Promise<AuthUser> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
      method: 'GET',
      credentials: 'include',
      headers: await authHeaders(),
    })
  } catch {
    throw new Error(`Backend unavailable at ${API_BASE_URL}. Make sure FastAPI is running.`)
  }

  if (response.status === 401) {
    const err = new Error('Session expired or invalid.')
    ;(err as Error & { status?: number }).status = 401
    throw err
  }

  if (!response.ok) {
    throw new Error(`Unable to verify session (HTTP ${response.status}).`)
  }

  return (await response.json()) as AuthUser
}

export async function summarizeSource(sourceId: number): Promise<SummaryResult> {
  return postJson<SummaryResult>('/api/v1/ai/summarize', { source_id: sourceId })
}

export async function chatWithSource(
  sourceId: number,
  message: string,
  conversationHistory: ChatMessage[],
): Promise<ChatResult> {
  const history = conversationHistory.map(({ role, content }) => ({ role, content }))
  return postJson<ChatResult>('/api/v1/ai/chat', {
    source_id: sourceId,
    message,
    conversation_history: history,
  })
}

export async function explainSelectedText(
  sourceId: number,
  selectedText: string,
  explanationLevel: ExplanationLevel,
): Promise<ExplainResult> {
  return postJson<ExplainResult>('/api/v1/ai/explain', {
    source_id: sourceId,
    selected_text: selectedText,
    explanation_level: explanationLevel,
  })
}

export async function saveSource(payload: SaveSourcePayload): Promise<SaveSourceResult> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/sources`, {
      method: 'POST',
      credentials: 'include',
      headers: await authHeaders(),
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error(`Backend unavailable at ${API_BASE_URL}. Make sure FastAPI is running.`)
  }

  let body: Record<string, unknown> | null = null
  try {
    body = (await response.json()) as Record<string, unknown>
  } catch {
    body = null
  }

  if (response.status === 401) {
    await setStoredToken(null)
    unauthorizedHandler?.()
    throw new Error('Authentication required. Please sign in again.')
  }

  if (response.status === 201) {
    const id = typeof body?.id === 'number' ? body.id : undefined
    return {
      status: 'saved',
      id,
      message: id ? `Saved to WebMind (ID #${id}).` : 'Saved to WebMind.',
    }
  }

  if (response.status === 409) {
    const detail = body?.detail as Record<string, unknown> | undefined
    const existingId =
      typeof detail?.existing_source_id === 'number' ? detail.existing_source_id : undefined
    return {
      status: 'duplicate',
      id: existingId,
      message: existingId
        ? `Already saved in WebMind (ID #${existingId}).`
        : 'This URL has already been saved to WebMind.',
    }
  }

  const detailText =
    typeof body?.detail === 'string'
      ? body.detail
      : `Unexpected backend response (HTTP ${response.status}).`
  throw new Error(detailText)
}
