// ─── Retrieval Intelligence Engine ────────────────────────────────────────
// Orchestrates the full retrieval pipeline for ScientistAI.
//
// Pipeline:
//   1. Intent Detection   — classify the user query (intent.detector.ts)
//   2. Strategy Building  — map intent to retrieval parameters (strategy.builder.ts)
//   3. Request Building   — translate strategy to a neutral RetrievalRequest
//   4. Hindsight Recall   — delegate to IHindsightAdapter.recall()
//   5. Memory Ranking     — re-rank and deduplicate results (ranking.engine.ts)
//
// Invariants:
// - Never calls the Hindsight SDK directly. Communicates only via IHindsightAdapter.
// - Never throws. Always returns a RetrievalResult (skipped or populated).
// - Completely independent from the Memory Orchestrator and UI.
// - Unit-testable: all dependencies are injected through the constructor.
//
// Integration:
//   const engine = createRetrievalEngine(hindsightAdapter);
//   const result = await engine.retrieve(bankId, query, context);
//   if (!result.skipped) injectIntoLLMContext(result.memories);

import { createLogger } from '@/lib/logger';
import type { IHindsightAdapter } from '@/memory/adapter/hindsight.adapter';
import type { HindsightRecallOptions } from '@/types/hindsight.types';
import { detectIntent } from './intent.detector';
import { buildStrategy } from './strategy.builder';
import { rankMemories } from './ranking.engine';
import type {
  ConversationContext,
  QueryIntent,
  RetrievalRequest,
  RetrievalResult,
  RetrievalSummary,
} from './types';

const logger = createLogger('RetrievalEngine');

// ─── Interface ─────────────────────────────────────────────────────────────

export interface IRetrievalEngine {
  /**
   * Executes the full retrieval pipeline for a user query.
   *
   * Returns skipped=true (with empty memories) when retrieval is
   * intentionally unnecessary (e.g. general conversation).
   *
   * Never throws — all errors are caught and logged.
   */
  retrieve(
    bankId: string,
    query: string,
    context?: ConversationContext
  ): Promise<RetrievalResult>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────

/**
 * Builds HindsightRecallOptions from a neutral RetrievalRequest.
 * This is the only place where MetadataFilters are translated into
 * Hindsight-compatible parameters.
 */
function buildRecallOptions(request: RetrievalRequest): HindsightRecallOptions {
  const tags: string[] = [];
  const { filters } = request;

  if (filters.subcategory) tags.push(`subcategory:${filters.subcategory}`);
  if (filters.importance) tags.push(`importance:${filters.importance}`);
  if (filters.status) tags.push(`status:${filters.status}`);

  return {
    budget: request.budget,
    // Pass memory types as filter strings only when specified
    types: request.memoryTypes.length > 0
      ? (request.memoryTypes as string[]) as HindsightRecallOptions['types']
      : undefined,
    maxTokens: 2000,
    ...(tags.length > 0
      ? { tags, tags_match: 'any' as const }
      : {}),
  };
}

/**
 * Extracts a short context string from recent conversation messages.
 * Only the last 2 turns are used to avoid intent drift from old context.
 */
function summarizeContext(context?: ConversationContext): string {
  if (!context?.recentMessages?.length) return '';
  return context.recentMessages
    .slice(-2)
    .map((m) => m.content.slice(0, 200))
    .join(' ');
}

// ─── Result Builders ──────────────────────────────────────────────────────

function makeSkippedResult(
  intent: QueryIntent,
  confidence: number,
  reason: string,
  processingTimeMs: number
): RetrievalResult {
  const summary: RetrievalSummary = {
    intent,
    confidence,
    strategy: 'No retrieval',
    selectedMemories: 0,
    retrievedMemories: 0,
    reason,
    processingTimeMs,
  };
  return { request: null, memories: [], summary, skipped: true };
}

function makeErrorResult(
  errorMessage: string,
  processingTimeMs: number
): RetrievalResult {
  const summary: RetrievalSummary = {
    intent: 'unknown',
    confidence: 0,
    strategy: 'Error',
    selectedMemories: 0,
    retrievedMemories: 0,
    reason: `Retrieval failed: ${errorMessage}`,
    processingTimeMs,
  };
  return { request: null, memories: [], summary, skipped: false };
}

// ─── Retrieval Engine ─────────────────────────────────────────────────────

export class RetrievalEngine implements IRetrievalEngine {
  private readonly adapter: IHindsightAdapter;

  constructor(adapter: IHindsightAdapter) {
    this.adapter = adapter;
    logger.info('RetrievalEngine initialized');
  }

  async retrieve(
    bankId: string,
    query: string,
    context?: ConversationContext
  ): Promise<RetrievalResult> {
    const startMs = Date.now();

    try {
      // ── Step 1: Intent Detection ─────────────────────────────────────
      const conversationCtx = summarizeContext(context);
      const detection = detectIntent(query, conversationCtx);

      logger.debug('Intent detected', {
        intent: detection.intent,
        confidence: detection.confidence,
        signals: detection.signals,
      });

      // ── Step 2: Build Strategy ────────────────────────────────────────
      const strategy = buildStrategy(detection.intent);

      if (!strategy.shouldRetrieve) {
        const result = makeSkippedResult(
          detection.intent,
          detection.confidence,
          strategy.reason,
          Date.now() - startMs
        );
        logger.info('Retrieval skipped', {
          intent: detection.intent,
          reason: strategy.reason,
        });
        return result;
      }

      // ── Step 3: Build Retrieval Request ───────────────────────────────
      const request: RetrievalRequest = {
        query,
        memoryTypes: strategy.memoryTypes,
        filters: strategy.filters,
        budget: strategy.budget,
        maxResults: strategy.maxResults,
      };

      logger.debug('RetrievalRequest built', {
        memoryTypes: request.memoryTypes,
        budget: request.budget,
        maxResults: request.maxResults,
        filters: request.filters,
      });

      // ── Step 4: Hindsight Recall via Adapter ──────────────────────────
      const recallOptions = buildRecallOptions(request);
      const recallResult = await this.adapter.recall(bankId, query, recallOptions);
      const retrievedCount = recallResult.results.length;

      logger.debug('Recall complete', {
        bank_id: bankId,
        retrieved: retrievedCount,
      });

      // ── Step 5: Rank and Deduplicate ──────────────────────────────────
      const ranked = rankMemories(recallResult.results, detection.intent, request.maxResults);

      const processingTimeMs = Date.now() - startMs;
      const summary: RetrievalSummary = {
        intent: detection.intent,
        confidence: detection.confidence,
        strategy: strategy.strategyLabel,
        selectedMemories: ranked.length,
        retrievedMemories: retrievedCount,
        reason: strategy.reason,
        processingTimeMs,
      };

      logger.info('Retrieval complete', {
        intent: detection.intent,
        strategy: strategy.strategyLabel,
        retrieved: retrievedCount,
        selected: ranked.length,
        processing_time_ms: processingTimeMs,
      });

      return {
        request,
        memories: ranked,
        summary,
        skipped: false,
      };

    } catch (error) {
      const processingTimeMs = Date.now() - startMs;
      const message = error instanceof Error ? error.message : 'Unknown error';

      logger.error('Retrieval pipeline failed — returning empty result', error, {
        bank_id: bankId,
        query: query.slice(0, 80),
        processing_time_ms: processingTimeMs,
      });

      return makeErrorResult(message, processingTimeMs);
    }
  }
}

// ─── Factory ───────────────────────────────────────────────────────────────

/**
 * Creates a new RetrievalEngine bound to the given HindsightAdapter.
 * This is the recommended way to instantiate the engine.
 *
 * @example
 * const adapter = await createHindsightAdapter(config);
 * const engine  = createRetrievalEngine(adapter);
 * const result  = await engine.retrieve(bankId, userQuery, ctx);
 */
export function createRetrievalEngine(adapter: IHindsightAdapter): RetrievalEngine {
  return new RetrievalEngine(adapter);
}
