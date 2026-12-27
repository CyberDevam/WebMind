import type {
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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  })
  if (response.status === 204) return undefined as T

  const body = await response.json().catch(() => null)
  if (!response.ok) {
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
  getHealth: () => request<HealthResponse>('/api/health'),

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
