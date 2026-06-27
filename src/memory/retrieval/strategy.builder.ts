// ─── Retrieval Strategy Builder ───────────────────────────────────────────
// Maps a detected QueryIntent to a concrete RetrievalStrategy.
//
// Design:
// - Pure function: buildStrategy(intent) → RetrievalStrategy.
// - No side effects. No external dependencies. No LLM calls.
// - Deterministic — same intent always produces the same strategy.
// - All strategies are defined in the STRATEGIES map for full visibility.
//
// To add a strategy:
//   1. Add the intent to types.ts + signals to intent.detector.ts.
//   2. Add the strategy object to STRATEGIES below.

import type { QueryIntent, RetrievalStrategy } from './types';
import type { MemoryType } from '@/types/memory.types';

// ─── Strategy Map ─────────────────────────────────────────────────────────

const STRATEGIES: Record<QueryIntent, RetrievalStrategy> = {

  // ── Architecture Question → Knowledge / Architecture ──────────────────
  architecture_question: {
    shouldRetrieve: true,
    memoryTypes: ['knowledge'] as MemoryType[],
    filters: { subcategory: 'architecture' },
    budget: 'mid',
    maxResults: 5,
    strategyLabel: 'Knowledge + Architecture',
    reason:
      'Architecture questions benefit from knowledge memories that are tagged with the architecture subcategory.',
  },

  // ── Bug Investigation → Bug memories (broad) ──────────────────────────
  bug_investigation: {
    shouldRetrieve: true,
    memoryTypes: ['bug'] as MemoryType[],
    filters: {},
    budget: 'high',
    maxResults: 8,
    strategyLabel: 'Bug memories (full recall)',
    reason:
      'Bug investigations require full recall of all bug memories to surface root causes and related errors.',
  },

  // ── Task Status → Task memories (incomplete only) ─────────────────────
  task_status: {
    shouldRetrieve: true,
    memoryTypes: ['task'] as MemoryType[],
    filters: {},
    budget: 'mid',
    maxResults: 6,
    strategyLabel: 'Task memories',
    reason:
      'Task status queries need current task memories to report pending and in-progress work.',
  },

  // ── Project Progress → State memories ────────────────────────────────
  project_progress: {
    shouldRetrieve: true,
    memoryTypes: ['state'] as MemoryType[],
    filters: {},
    budget: 'mid',
    maxResults: 4,
    strategyLabel: 'State memories',
    reason:
      'Project progress queries benefit from state memories that track research phases, milestones, and overall status.',
  },

  // ── Research Question → Knowledge + State (broad) ─────────────────────
  research_question: {
    shouldRetrieve: true,
    memoryTypes: ['knowledge', 'state'] as MemoryType[],
    filters: {},
    budget: 'high',
    maxResults: 8,
    strategyLabel: 'Knowledge + State',
    reason:
      'Research questions need broad recall across knowledge (findings, methods) and state (phase, context) memories.',
  },

  // ── Code Question → Knowledge / Implementation + Bug ─────────────────
  code_question: {
    shouldRetrieve: true,
    memoryTypes: ['knowledge', 'bug'] as MemoryType[],
    filters: { subcategory: 'implementation' },
    budget: 'mid',
    maxResults: 5,
    strategyLabel: 'Knowledge (implementation) + Bug',
    reason:
      'Code questions benefit from implementation knowledge and bug memories that may contain relevant code context.',
  },

  // ── Comparative Analysis → Knowledge + State (widest recall) ──────────
  comparative_analysis: {
    shouldRetrieve: true,
    memoryTypes: ['knowledge', 'state'] as MemoryType[],
    filters: {},
    budget: 'high',
    maxResults: 10,
    strategyLabel: 'Knowledge + State (broad comparison)',
    reason:
      'Comparative queries need the widest possible context across knowledge and state memories to compare options.',
  },

  // ── User Preference → Knowledge / Preference ──────────────────────────
  user_preference: {
    shouldRetrieve: true,
    memoryTypes: ['knowledge'] as MemoryType[],
    filters: { subcategory: 'preference' },
    budget: 'low',
    maxResults: 3,
    strategyLabel: 'Knowledge (preferences)',
    reason:
      'User preference queries need minimal, targeted recall of preference-tagged knowledge memories.',
  },

  // ── General Conversation → No retrieval ───────────────────────────────
  general_conversation: {
    shouldRetrieve: false,
    memoryTypes: [] as MemoryType[],
    filters: {},
    budget: 'low',
    maxResults: 0,
    strategyLabel: 'No retrieval',
    reason:
      'General conversational messages do not require memory retrieval — responding directly is more efficient.',
  },

  // ── Unknown → Broad fallback ───────────────────────────────────────────
  unknown: {
    shouldRetrieve: true,
    memoryTypes: ['knowledge', 'bug', 'task', 'state'] as MemoryType[],
    filters: {},
    budget: 'mid',
    maxResults: 5,
    strategyLabel: 'Broad fallback (all types)',
    reason:
      'Intent could not be determined. Falling back to broad retrieval across all memory types.',
  },
};

// ─── Strategy Builder ─────────────────────────────────────────────────────

/**
 * Returns the retrieval strategy for a given intent.
 *
 * Pure function — no side effects, no external dependencies.
 * Same intent always returns the same strategy.
 *
 * @param intent - Detected query intent from the IntentDetector.
 * @returns RetrievalStrategy describing how to retrieve memories.
 */
export function buildStrategy(intent: QueryIntent): RetrievalStrategy {
  return STRATEGIES[intent] ?? STRATEGIES['unknown'];
}

/**
 * Returns all registered strategies.
 * Useful for unit tests, documentation, and admin tooling.
 */
export function getAllStrategies(): Record<QueryIntent, RetrievalStrategy> {
  return { ...STRATEGIES };
}

/**
 * Returns only strategies where retrieval is enabled.
 * Useful for verifying coverage in tests.
 */
export function getActiveStrategies(): Partial<Record<QueryIntent, RetrievalStrategy>> {
  return Object.fromEntries(
    Object.entries(STRATEGIES).filter(([, s]) => s.shouldRetrieve)
  ) as Partial<Record<QueryIntent, RetrievalStrategy>>;
}
