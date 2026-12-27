import type {
  ChatMessage,
  ChatResult,
  ExplainResult,
  ExplanationLevel,
  SaveSourcePayload,
  SaveSourceResult,
  SummaryResult,
} from '../types'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:8000'

async function postJson<T>(path: string, payload: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    const detail =
      typeof body?.detail === 'string'
        ? body.detail
        : `Request failed (HTTP ${response.status}).`
    throw new Error(detail)
  }

  return body as T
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
      headers: { 'Content-Type': 'application/json' },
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
