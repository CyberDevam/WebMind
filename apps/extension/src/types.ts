export interface ExtractedPage {
  title: string
  url: string
  description: string
  content: string
  selectedText: string
  capturedAt: string
}

export interface SaveSourcePayload {
  title: string
  url: string
  content: string
  description?: string
  selected_text?: string
  source_type: 'webpage' | 'selection'
  captured_at?: string
}

export interface SaveSourceResult {
  status: 'saved' | 'duplicate'
  id?: number
  message: string
}

export type ExplanationLevel = 'beginner' | 'intermediate' | 'advanced'

export interface SummaryResult {
  source_id: number
  summary: string
  key_takeaways: string[]
  main_topics: string[]
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  grounded?: boolean
}

export interface ChatResult {
  source_id: number
  answer: string
  grounded: boolean
}

export interface ExplainResult {
  explanation: string
  example: string
}

export interface AuthUser {
  id: number
  email: string
  full_name: string | null
  created_at: string
}

export interface AuthTokenResponse {
  access_token: string
  token_type: string
  user: AuthUser
}
