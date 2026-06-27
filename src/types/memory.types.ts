// ─── Memory Types ──────────────────────────────────────────────────────────
// Canonical memory type taxonomy for ScientistAI.
// Four types only. Use metadata.subcategory for finer classification.

export const MEMORY_TYPES = ['knowledge', 'bug', 'task', 'state'] as const;
export type MemoryType = (typeof MEMORY_TYPES)[number];

// ─── Memory Actions ────────────────────────────────────────────────────────
// The only three actions the Memory Orchestrator may produce.

export const MEMORY_ACTIONS = ['CREATE', 'UPDATE', 'IGNORE'] as const;
export type MemoryAction = (typeof MEMORY_ACTIONS)[number];

// ─── Memory Metadata ───────────────────────────────────────────────────────
// Structured metadata attached to every Memory Package.
// Hindsight Adapter maps this into Hindsight retain() tags + metadata.

export interface MemoryMetadata {
  subcategory: string;
  importance: 'low' | 'medium' | 'high' | 'critical';
  project: string;
  tags: string[];
  source_message_id?: string;
  source_conversation_id?: string;
  timestamp: string; // ISO 8601
}

// ─── Memory Package ────────────────────────────────────────────────────────
// Neutral JSON contract between the Memory Orchestrator and the Hindsight Adapter.
// This object must remain independent from any Hindsight SDK specifics.

export interface MemoryPackage {
  action: MemoryAction;
  memory_type: MemoryType;
  content: string;
  metadata: MemoryMetadata;
  // Present only when action = UPDATE.
  // Contains the Hindsight documentId of the memory to update.
  update_target_id?: string;
}

// ─── Orchestrator Result ───────────────────────────────────────────────────
// Returned by the Memory Orchestrator after processing a conversation turn.

export interface OrchestratorResult {
  packages: MemoryPackage[];
  processing_time_ms: number;
  input_tokens_estimated: number;
}

// ─── Adapter Result ────────────────────────────────────────────────────────
// Returned by the Hindsight Adapter after sending packages to Hindsight.
// ChatService consumes: success, hindsight_document_ids, failed_packages, error.
// Additional fields (provider, retryable) are typed per the integration spec.

export interface AdapterResult {
  success: boolean;
  hindsight_document_ids: string[];
  failed_packages: MemoryPackage[];
  error?: string;
  // Integration-typed fields
  provider?: 'hindsight';
  retryable?: boolean;
}
