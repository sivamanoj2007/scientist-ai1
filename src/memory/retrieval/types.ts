// ─── Retrieval Intelligence Engine — Types ────────────────────────────────
// Domain types for the retrieval pipeline.
// Completely independent from the Memory Orchestrator, Hindsight SDK, and UI.
//
// Pipeline:
//   detectIntent() → buildStrategy() → RetrievalRequest → adapter.recall()
//                                                       → rankMemories()
//                                                       → RetrievalResult

import type { MemoryType } from '@/types/memory.types';
import type { HindsightBudget } from '@/types/hindsight.types';

// ─── Query Intent ─────────────────────────────────────────────────────────

/**
 * All supported query intents.
 * Extensible: add new values here and add matching signals + strategy.
 */
export const QUERY_INTENTS = [
  'architecture_question',
  'bug_investigation',
  'task_status',
  'project_progress',
  'research_question',
  'code_question',
  'comparative_analysis',
  'user_preference',
  'general_conversation',
  'unknown',
] as const;

export type QueryIntent = (typeof QUERY_INTENTS)[number];

// ─── Intent Detection Result ──────────────────────────────────────────────

export interface IntentDetectionResult {
  intent: QueryIntent;
  /** Confidence in [0.0, 1.0]. Low confidence → strategy degrades to broad fallback. */
  confidence: number;
  /** Human-readable signal phrases that triggered the classification. */
  signals: string[];
}

// ─── Metadata Filters ─────────────────────────────────────────────────────

/**
 * Neutral metadata filter applied to the Hindsight recall query.
 * Mapped to tags/metadata by the adapter — never tied to SDK internals.
 */
export interface MetadataFilters {
  subcategory?: string;
  importance?: 'low' | 'medium' | 'high' | 'critical';
  /** Applies to Task memories only (e.g. 'pending', 'in_progress'). */
  status?: string;
}

// ─── Retrieval Strategy ───────────────────────────────────────────────────

/**
 * Produced by the StrategyBuilder for a given intent.
 * Pure data — no methods, no SDK types.
 */
export interface RetrievalStrategy {
  /** Whether memory retrieval is necessary for this intent. */
  shouldRetrieve: boolean;
  /** Memory types to include in the search (empty = all). */
  memoryTypes: MemoryType[];
  /** Metadata filters to narrow the recall window. */
  filters: MetadataFilters;
  /** Hindsight recall budget (controls depth vs latency). */
  budget: HindsightBudget;
  /** Maximum memories to return after ranking. */
  maxResults: number;
  /** Human-readable explanation for debugging and explainability. */
  reason: string;
  /** Short label used in summaries and logs (e.g. "Knowledge + Architecture"). */
  strategyLabel: string;
}

// ─── Retrieval Request ────────────────────────────────────────────────────

/**
 * Neutral retrieval request produced by the StrategyBuilder.
 * Passed to IHindsightAdapter.recall() — never contains SDK-specific types.
 */
export interface RetrievalRequest {
  query: string;
  memoryTypes: MemoryType[];
  filters: MetadataFilters;
  budget: HindsightBudget;
  maxResults: number;
}

// ─── Ranked Memory ────────────────────────────────────────────────────────

/** Detailed scoring breakdown for explainability and debugging. */
export interface RankingDetails {
  /** Semantic similarity score from Hindsight (0.0–1.0). */
  semanticScore: number;
  /** Boost from memory importance metadata (0.0–1.0). */
  importanceBoost: number;
  /** Boost from memory recency (0.0–1.0). */
  recencyBoost: number;
  /** Boost from memory type matching the detected intent (0.0–1.0). */
  intentMatchBoost: number;
}

/** A Hindsight recall result enriched with composite ranking metadata. */
export interface RankedMemory {
  /** Hindsight document ID. */
  id: string;
  /** Memory text content (for LLM context injection). */
  text: string;
  /** Hindsight fact type (world / experience / observation). */
  factType: string;
  /** ScientistAI memory type extracted from Hindsight metadata. */
  memoryType?: MemoryType;
  /** Composite rank score (0.0–1.0). Higher = more relevant. */
  rankScore: number;
  /** Original semantic similarity score returned by Hindsight. */
  hindsightScore: number;
  /** Raw metadata from the Hindsight recall result. */
  metadata?: Record<string, string>;
  /** Explainability: how rankScore was computed. */
  rankingDetails: RankingDetails;
}

// ─── Retrieval Summary ────────────────────────────────────────────────────

/**
 * Human-readable summary of the retrieval operation.
 * Logged on every retrieval, visible in the Memory Activity panel.
 */
export interface RetrievalSummary {
  intent: QueryIntent;
  /** Confidence in [0.0, 1.0]. */
  confidence: number;
  /** Strategy label (e.g. "Knowledge + Architecture"). */
  strategy: string;
  /** Memories returned to the LLM after ranking + dedup. */
  selectedMemories: number;
  /** Raw memories returned by Hindsight before ranking. */
  retrievedMemories: number;
  /** Plain-language explanation of the retrieval decision. */
  reason: string;
  /** Total processing time in milliseconds (excludes network). */
  processingTimeMs: number;
}

// ─── Retrieval Result ─────────────────────────────────────────────────────

/**
 * Full output of the Retrieval Intelligence Engine.
 * Consumed by ChatService / Edge Functions for LLM context injection.
 */
export interface RetrievalResult {
  /** The request that was sent to the adapter. Null if skipped. */
  request: RetrievalRequest | null;
  /** Ranked and deduplicated memories, ready for LLM context injection. */
  memories: RankedMemory[];
  /** Summary for logging, debugging, and the Memory Activity panel. */
  summary: RetrievalSummary;
  /**
   * True when retrieval was intentionally skipped
   * (e.g. general conversation or low-value query).
   * `memories` will be empty when skipped.
   */
  skipped: boolean;
}

// ─── Conversation Context ─────────────────────────────────────────────────

/**
 * Optional conversation context passed to the engine to improve
 * intent detection accuracy across multi-turn sessions.
 */
export interface ConversationContext {
  /**
   * Recent conversation turns (latest last).
   * Only the last 2–3 are used to avoid context bloat.
   */
  recentMessages?: Array<{ role: 'user' | 'assistant'; content: string }>;
  /** Project name — used for metadata-scoped filtering. */
  projectName?: string;
}
