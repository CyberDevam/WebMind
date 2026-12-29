export interface HealthResponse {
  status: 'ok' | 'degraded'
  service: string
  environment: string
  timestamp: string
  database: {
    configured: boolean
    status: 'connected' | 'not_configured' | 'error'
    detail: string
  }
}

export interface Source {
  id: number
  title: string
  url: string
  content: string
  description: string | null
  selected_text: string | null
  source_type: string
  captured_at: string | null
  ingestion_status: string
  ingestion_error: string | null
  embedding_model: string | null
  embedding_dimensions: number | null
  total_chunks: number
  total_tokens: number
  ingested_at: string | null
  created_at: string
  updated_at: string
}

export interface Collection {
  id: number
  name: string
  description: string | null
  source_count: number
  created_at: string
  updated_at: string
}

export interface CollectionDetail extends Collection {
  sources: Source[]
}

export interface SummaryResult {
  source_id: number
  summary: string
  key_takeaways: string[]
  main_topics: string[]
}

export interface RetrievalResult {
  chunk_id: number
  source_id: number
  content: string
  source_title: string
  source_url: string
  chunk_index: number
  score: number
}

export interface Citation {
  citation_number: number
  source_id: number
  source_title: string
  source_url: string
  chunk_id: number
  excerpt: string
  score: number
}

export interface RagAskResponse {
  question: string
  answer: string
  citations: Citation[]
  retrieved_chunks: number
  grounded: boolean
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
  expires_in?: number
  user: AuthUser
}

export interface AIProviderConfig {
  id: number
  provider: 'gemini' | 'groq' | 'openrouter' | 'custom'
  label: string
  model: string
  base_url: string | null
  key_hint: string
  is_active: boolean
  last_test_status: string | null
  last_test_error: string | null
  last_tested_at: string | null
  created_at: string
  updated_at: string
}

export interface AIProviderTestResult {
  provider_id: number
  status: 'ok' | 'error'
  message: string
  latency_ms: number | null
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  citations?: Citation[]
}
