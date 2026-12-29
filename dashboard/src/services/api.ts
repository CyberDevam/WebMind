import type {
  AIProviderConfig,
  AIProviderTestResult,
  AuthTokenResponse,
  AuthUser,
  Collection,
  CollectionDetail,
  HealthResponse,
  RagAskResponse,
  RetrievalResult,
  Source,
  SummaryResult,
} from '../types'

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:8000'

const TOKEN_STORAGE_KEY = 'webmind_auth_token'

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

async function request<T>(path: string, init?: RequestInit, skipAuthRedirect = false): Promise<T> {
  const token = getStoredToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string> | undefined) || {}),
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  })
  if (response.status === 204) return undefined as T

  const body = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect) {
      setStoredToken(null)
      unauthorizedHandler?.()
    }
    const detail =
      typeof body?.detail === 'string'
        ? body.detail
        : typeof body?.detail?.message === 'string'
          ? body.detail.message
          : `Request failed (HTTP ${response.status})`
    throw new Error(detail)
  }
  return body as T
}

export const api = {
  getHealth: () => request<HealthResponse>('/api/health', undefined, true),

  // Authentication
  register: (payload: { full_name: string; email: string; password: string }) =>
    request<AuthTokenResponse>(
      '/api/v1/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      true,
    ),

  login: (payload: { email: string; password: string }) =>
    request<AuthTokenResponse>(
      '/api/v1/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      true,
    ),

  refresh: () => request<AuthTokenResponse>('/api/v1/auth/refresh', { method: 'POST' }, true),

  logout: () => request<void>('/api/v1/auth/logout', { method: 'POST' }, true),

  me: () => request<AuthUser>('/api/v1/auth/me', undefined, true),

  listSources: () => request<Source[]>('/api/v1/sources'),
  getSource: (id: number) => request<Source>(`/api/v1/sources/${id}`),
  deleteSource: (id: number) => request<void>(`/api/v1/sources/${id}`, { method: 'DELETE' }),

  ingestSource: (id: number, force = false) =>
    request<{ status: string; total_chunks: number; total_tokens: number; skipped: boolean }>(
      `/api/v1/ingestion/${id}?force=${force}`,
      { method: 'POST' },
    ),

  summarizeSource: (sourceId: number) =>
    request<SummaryResult>('/api/v1/ai/summarize', {
      method: 'POST',
      body: JSON.stringify({ source_id: sourceId }),
    }),

  chatSource: (
    sourceId: number,
    message: string,
    conversation_history: { role: 'user' | 'assistant'; content: string }[],
  ) =>
    request<{ source_id: number; answer: string; grounded: boolean }>('/api/v1/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ source_id: sourceId, message, conversation_history }),
    }),

  listCollections: () => request<Collection[]>('/api/v1/collections'),
  getCollection: (id: number) => request<CollectionDetail>(`/api/v1/collections/${id}`),
  createCollection: (name: string, description?: string) =>
    request<Collection>('/api/v1/collections', {
      method: 'POST',
      body: JSON.stringify({ name, description: description || null }),
    }),
  updateCollection: (id: number, name: string, description?: string) =>
    request<Collection>(`/api/v1/collections/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name, description: description || null }),
    }),
  deleteCollection: (id: number) =>
    request<void>(`/api/v1/collections/${id}`, { method: 'DELETE' }),
  addSourceToCollection: (collectionId: number, sourceId: number) =>
    request<CollectionDetail>(`/api/v1/collections/${collectionId}/sources/${sourceId}`, {
      method: 'POST',
    }),
  removeSourceFromCollection: (collectionId: number, sourceId: number) =>
    request<CollectionDetail>(`/api/v1/collections/${collectionId}/sources/${sourceId}`, {
      method: 'DELETE',
    }),

  // BYOK AI Providers
  getAISelectionMode: () =>
    request<{ mode: 'manual' | 'failover' | 'random' }>('/api/v1/ai-providers/mode'),
  setAISelectionMode: (mode: 'manual' | 'failover' | 'random') =>
    request<{ mode: 'manual' | 'failover' | 'random' }>('/api/v1/ai-providers/mode', {
      method: 'PATCH',
      body: JSON.stringify({ mode }),
    }),
  listAIProviders: () => request<AIProviderConfig[]>('/api/v1/ai-providers'),
  createAIProvider: (payload: {
    provider: 'gemini' | 'groq' | 'openrouter' | 'custom'
    label: string
    model: string
    api_key: string
    base_url?: string | null
    is_active?: boolean
  }) =>
    request<AIProviderConfig>('/api/v1/ai-providers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  activateAIProvider: (id: number) =>
    request<AIProviderConfig>(`/api/v1/ai-providers/${id}/activate`, { method: 'POST' }),
  testAIProvider: (id: number) =>
    request<AIProviderTestResult>(`/api/v1/ai-providers/${id}/test`, { method: 'POST' }),
  deleteAIProvider: (id: number) =>
    request<void>(`/api/v1/ai-providers/${id}`, { method: 'DELETE' }),

  ragSearch: (query: string, top_k = 8) =>
    request<{ query: string; results: RetrievalResult[] }>('/api/v1/rag/search', {
      method: 'POST',
      body: JSON.stringify({ query, top_k }),
    }),

  ragAsk: (question: string, top_k = 5) =>
    request<RagAskResponse>('/api/v1/rag/ask', {
      method: 'POST',
      body: JSON.stringify({ question, top_k }),
    }),
}
