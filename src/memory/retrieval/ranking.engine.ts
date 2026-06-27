// ─── Ranking Engine ───────────────────────────────────────────────────────
// Re-ranks Hindsight recall results using a weighted composite score.
//
// Design:
// - Pure function: rankMemories(items, intent, maxResults) → RankedMemory[].
// - Does NOT implement semantic search — Hindsight already does that.
// - Only re-weights the returned results based on available signals.
// - Removes near-duplicate memories using Jaccard similarity.
// - Target: < 5ms for up to 20 items.
//
// Ranking formula:
//   rankScore = (semanticScore   × 0.50)
//             + (importanceBoost × 0.20)
//             + (recencyBoost    × 0.15)
//             + (intentMatch     × 0.15)

import type { HindsightRecallItem } from '@/types/hindsight.types';
import type { MemoryType } from '@/types/memory.types';
import type { QueryIntent, RankedMemory, RankingDetails } from './types';

// ─── Weights ──────────────────────────────────────────────────────────────

const W_SEMANTIC = 0.50;
const W_IMPORTANCE = 0.20;
const W_RECENCY = 0.15;
const W_INTENT_MATCH = 0.15;

// ─── Intent → Memory Type Affinity ────────────────────────────────────────
// Memories whose type strongly matches the intent receive a full intentMatchBoost.
// All others receive a partial boost (preventing hard exclusions).

const INTENT_TYPE_AFFINITY: Partial<Record<QueryIntent, MemoryType[]>> = {
  architecture_question: ['knowledge'],
  bug_investigation: ['bug'],
  task_status: ['task'],
  project_progress: ['state'],
  research_question: ['knowledge', 'state'],
  code_question: ['knowledge', 'bug'],
  comparative_analysis: ['knowledge', 'state'],
  user_preference: ['knowledge'],
};

// ─── Scoring Helpers ──────────────────────────────────────────────────────

const IMPORTANCE_MAP: Record<string, number> = {
  critical: 1.0,
  high: 1.0,
  medium: 0.5,
  low: 0.1,
};

function scoreImportance(metadata?: Record<string, string>): number {
  return IMPORTANCE_MAP[metadata?.importance ?? 'medium'] ?? 0.5;
}

function scoreRecency(metadata?: Record<string, string>): number {
  const tsStr = metadata?.timestamp;
  if (!tsStr) return 0.5; // unknown timestamp → neutral

  const tsMs = Date.parse(tsStr);
  if (isNaN(tsMs)) return 0.5;

  const ageDays = (Date.now() - tsMs) / 86_400_000;
  if (ageDays < 1) return 1.0;
  if (ageDays < 3) return 0.8;
  if (ageDays < 7) return 0.6;
  if (ageDays < 30) return 0.35;
  return 0.15;
}

function scoreIntentMatch(memoryType: MemoryType | undefined, intent: QueryIntent): number {
  const affinityTypes = INTENT_TYPE_AFFINITY[intent];
  if (!affinityTypes || !memoryType) return 0.3; // no strong affinity known
  return affinityTypes.includes(memoryType) ? 1.0 : 0.3;
}

/**
 * Extracts the ScientistAI MemoryType from Hindsight metadata.
 * Hindsight stores it as metadata.memory_type (set during retain()).
 */
function extractMemoryType(metadata?: Record<string, string>): MemoryType | undefined {
  const raw = metadata?.memory_type?.toLowerCase();
  if (!raw) return undefined;
  const VALID: MemoryType[] = ['knowledge', 'bug', 'task', 'state'];
  return VALID.includes(raw as MemoryType) ? (raw as MemoryType) : undefined;
}

// ─── Duplicate Detection ──────────────────────────────────────────────────

/**
 * Jaccard similarity on the word sets of the first `sliceLen` characters.
 * Returns 0.0 (no overlap) to 1.0 (identical).
 * Used for near-duplicate detection — not semantic search.
 */
function jaccardSimilarity(a: string, b: string, sliceLen = 150): number {
  const tokenize = (s: string) =>
    new Set(
      s.slice(0, sliceLen)
        .toLowerCase()
        .split(/[\s,.:;!?()[\]{}"`']+/)
        .filter((w) => w.length > 2)
    );

  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersectionSize = 0;
  for (const word of setA) {
    if (setB.has(word)) intersectionSize++;
  }

  return intersectionSize / (setA.size + setB.size - intersectionSize);
}

/** Similarity threshold above which two memories are considered duplicates. */
const DUPLICATE_THRESHOLD = 0.72;

// ─── Ranking Engine ───────────────────────────────────────────────────────

/**
 * Re-ranks Hindsight recall results using a weighted composite score.
 *
 * Steps:
 * 1. Score every item (semantic + importance + recency + intent match).
 * 2. Sort by composite rankScore descending.
 * 3. Remove near-duplicates (Jaccard ≥ 0.72 on the first 150 chars).
 * 4. Return at most `maxResults` items.
 *
 * @param items - Raw recall results from HindsightAdapter.recall().
 * @param intent - Detected query intent for intentMatchBoost.
 * @param maxResults - Maximum number of ranked memories to return.
 * @returns Ranked and deduplicated memories in descending rankScore order.
 */
export function rankMemories(
  items: HindsightRecallItem[],
  intent: QueryIntent,
  maxResults: number
): RankedMemory[] {
  if (items.length === 0) return [];

  // ── Step 1: Score ──────────────────────────────────────────────────────
  const scored: RankedMemory[] = items.map((item) => {
    const memoryType = extractMemoryType(item.metadata);

    const semanticScore = item.score ?? 0.5;
    const importanceBoost = scoreImportance(item.metadata);
    const recencyBoost = scoreRecency(item.metadata);
    const intentMatchBoost = scoreIntentMatch(memoryType, intent);

    const rankScore =
      semanticScore * W_SEMANTIC +
      importanceBoost * W_IMPORTANCE +
      recencyBoost * W_RECENCY +
      intentMatchBoost * W_INTENT_MATCH;

    const rankingDetails: RankingDetails = {
      semanticScore,
      importanceBoost,
      recencyBoost,
      intentMatchBoost,
    };

    return {
      id: item.id,
      text: item.text,
      factType: item.type,
      memoryType,
      rankScore: Math.round(rankScore * 1000) / 1000, // 3 decimal places
      hindsightScore: semanticScore,
      metadata: item.metadata,
      rankingDetails,
    };
  });

  // ── Step 2: Sort ───────────────────────────────────────────────────────
  scored.sort((a, b) => b.rankScore - a.rankScore);

  // ── Step 3: Deduplicate ────────────────────────────────────────────────
  const accepted: RankedMemory[] = [];
  for (const candidate of scored) {
    const isDuplicate = accepted.some(
      (prior) => jaccardSimilarity(candidate.text, prior.text) >= DUPLICATE_THRESHOLD
    );
    if (!isDuplicate) {
      accepted.push(candidate);
    }
  }

  // ── Step 4: Truncate ───────────────────────────────────────────────────
  return accepted.slice(0, maxResults);
}
