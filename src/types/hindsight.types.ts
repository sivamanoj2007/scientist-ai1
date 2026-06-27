// ─── Hindsight Types ───────────────────────────────────────────────────────
// These types mirror the official Hindsight SDK response shapes.
// Source: https://hindsight.vectorize.io/sdks/nodejs
//
// All Hindsight SDK imports are isolated to the HindsightAdapter factory.
// The rest of the application imports from here — never from the SDK directly.

// Hindsight fact types as defined in the official SDK
export const HINDSIGHT_FACT_TYPES = ['world', 'experience', 'observation'] as const;
export type HindsightFactType = (typeof HINDSIGHT_FACT_TYPES)[number];

// Hindsight retrieval budget levels (official SDK: 'low' | 'mid' | 'high')
export const HINDSIGHT_BUDGETS = ['low', 'mid', 'high'] as const;
export type HindsightBudget = (typeof HINDSIGHT_BUDGETS)[number];

// ─── Hindsight Adapter Config ──────────────────────────────────────────────
// Configuration passed to the HindsightAdapter on construction.

export interface HindsightAdapterConfig {
  api_url: string;
  retain_async: boolean;
  recall_budget: HindsightBudget;
  reflect_budget: HindsightBudget;
  app_tags: string[]; // e.g. ['app:scientistai', 'env:prod'] — stored in metadata
}

// ─── Hindsight Retain Options ─────────────────────────────────────────────
// Matches the official SDK retain() options (positional args: bankId, content, options).
// Source: client.retain(bankId, content, { context, metadata, timestamp, async })

export interface HindsightRetainOptions {
  context?: string;                     // Categorization hint (e.g. "knowledge/architecture")
  metadata?: Record<string, string>;    // Key-value pairs stored with the memory
  timestamp?: Date;                     // Temporal anchor for the memory
  async?: boolean;                      // Background processing (default: false)
}

// ─── Hindsight Recall Options ─────────────────────────────────────────────
// Matches official SDK recall() options (positional args: bankId, query, options).
// Source: client.recall(bankId, query, { budget, types, maxTokens, tags, tags_match })

export interface HindsightRecallOptions {
  budget?: HindsightBudget;
  types?: HindsightFactType[];
  maxTokens?: number;
  tags?: string[];
  tags_match?: 'any' | 'all' | 'any_strict' | 'all_strict' | 'exact';
}

// ─── Hindsight Recall Result ───────────────────────────────────────────────
// Matches official SDK recall() response shape: { results: RecallResult[] }
// Source: response.results[].text (NOT response.facts[].content)

export interface HindsightRecallItem {
  id: string;
  text: string;             // Official field: .text (NOT .content)
  type: HindsightFactType;
  score?: number;
  context?: string;
  entities?: string[];
  metadata?: Record<string, string>;
}

export interface HindsightRecallResult {
  results: HindsightRecallItem[];    // Official field: .results (NOT .facts)
  total_tokens: number;
  bank_id: string;
}

// ─── Hindsight Reflect Options ────────────────────────────────────────────
// Matches official SDK reflect() options (positional args: bankId, query, options).
// Source: client.reflect(bankId, query, { budget, context })

export interface HindsightReflectOptions {
  budget?: HindsightBudget;
  context?: string;
}

// ─── Hindsight Reflect Result ─────────────────────────────────────────────
// Official response: { text: string } (NOT { synthesis: string })

export interface HindsightReflectResult {
  text: string;    // Official field: .text (NOT .synthesis)
}
