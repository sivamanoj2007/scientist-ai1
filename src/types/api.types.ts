// ─── API Response Envelope ─────────────────────────────────────────────────

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

// ─── Pagination ────────────────────────────────────────────────────────────

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}

// ─── HTTP Client Config ────────────────────────────────────────────────────

export interface RequestConfig {
  headers?: Record<string, string>;
  timeout?: number;
  signal?: AbortSignal;
}

// ─── Chat API ──────────────────────────────────────────────────────────────

export interface ChatRequest {
  message: string;
  conversation_id: string;
  project_id: string;
}

export interface ChatResponse {
  message_id: string;
  content: string;
  memory_stored: boolean;
  hindsight_document_ids: string[];
}
