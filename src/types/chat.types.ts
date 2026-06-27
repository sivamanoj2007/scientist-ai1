// ─── Message ───────────────────────────────────────────────────────────────

export const MESSAGE_ROLES = ['user', 'assistant', 'system'] as const;
export type MessageRole = (typeof MESSAGE_ROLES)[number];

export interface Message {
  id: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  created_at: string;
  // Token count for cost tracking
  token_count?: number;
  // Whether memories were stored after this turn
  memory_stored: boolean;
  // IDs of Hindsight documents created from this message
  hindsight_document_ids?: string[];
}

export interface MessageCreate {
  conversation_id: string;
  role: MessageRole;
  content: string;
  token_count?: number;
  memory_stored?: boolean;
  hindsight_document_ids?: string[];
}

// ─── Conversation ─────────────────────────────────────────────────────────

export const CONVERSATION_STATUSES = ['active', 'archived'] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

export interface Conversation {
  id: string;
  project_id: string;
  user_id: string;
  title: string;
  status: ConversationStatus;
  message_count: number;
  created_at: string;
  updated_at: string;
  last_message_at: string | null;
}

export interface ConversationCreate {
  project_id: string;
  title?: string;
}

export interface ConversationWithMessages extends Conversation {
  messages: Message[];
}

// ─── Chat Turn ─────────────────────────────────────────────────────────────
// Represents one request-response cycle in the chat interface.

export interface ChatTurn {
  user_message: string;
  conversation_id: string;
  project_id: string;
  user_id: string;
  /** Project's hindsight_bank_id — passed by the caller, used by HindsightAdapter. */
  bank_id: string;
}

// ─── UI Memory Event ───────────────────────────────────────────────────────
// Emitted by ChatService._processMemoryInBackground() after a memory is
// successfully stored in Hindsight. Consumed by the Memory Activity Panel.

import type { MemoryType, MemoryAction } from '@/types/memory.types';

export interface UIMemoryEvent {
  id: string;
  type: MemoryType;
  action: MemoryAction;
  summary: string;
  project: string;
  timestamp: Date;
}

export interface ChatTurnResult {
  assistant_message: string;
  message_id: string;
  memory_stored: boolean;
  hindsight_document_ids: string[];
}

// ─── Stream Events ─────────────────────────────────────────────────────────
// SSE event types emitted during streaming chat.

export type StreamEventType =
  | 'token'
  | 'memory_processing'
  | 'memory_stored'
  | 'done'
  | 'error';

export interface StreamEvent {
  type: StreamEventType;
  data: StreamTokenEvent | StreamMemoryEvent | StreamDoneEvent | StreamErrorEvent;
}

export interface StreamTokenEvent {
  token: string;
}

export interface StreamMemoryEvent {
  packages_count: number;
  action: string;
}

export interface StreamDoneEvent {
  message_id: string;
  total_tokens: number;
  memory_stored: boolean;
}

export interface StreamErrorEvent {
  code: string;
  message: string;
}
