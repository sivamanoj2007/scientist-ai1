import type {
  OrchestratorResult,
  ConversationWithMessages,
  MemoryPackage,
  MemoryType,
  MemoryAction,
} from '@/types';
import { getApiClient } from '@/api/client';
import { createLogger } from '@/lib/logger';

const logger = createLogger('MemoryOrchestrator');

// ─── Memory Orchestrator Interface ────────────────────────────────────────
// Contract that the Memory Orchestrator implementation must fulfill.
// ChatService depends only on this interface — the implementation is swappable.

export interface IMemoryOrchestrator {
  /**
   * Analyzes the latest conversation turn and returns Memory Packages.
   * Delegates to the memory-orchestrator Edge Function.
   * Never throws — returns empty packages on any failure (graceful degradation).
   */
  process(
    conversation: ConversationWithMessages,
    latestAssistantMessage: string
  ): Promise<OrchestratorResult>;
}

// ─── Backend Response Types ────────────────────────────────────────────────
// Mirrors OrchestratorOutput from the Edge Function.
// The backend returns ONE package per turn (single object, not array).

interface BackendPackage {
  action: MemoryAction;
  memory_type?: MemoryType;
  content?: string;
  metadata?: {
    subcategory: string;
    importance: 'high' | 'medium' | 'low';
    project: string;
    tags: string[];
    summary?: string;
    status?: string;
  };
  update_target_id?: string;
}

interface BackendOrchestratorResponse {
  package: BackendPackage;
  action_taken: 'stored' | 'ignored' | 'error';
  processing_time_ms: number;
  error?: string;
}

// ─── Memory Orchestrator ───────────────────────────────────────────────────
// Thin API client. All classification logic lives in the Edge Function.
// Handles: serialization, error recovery, single→array response mapping.

export class MemoryOrchestrator implements IMemoryOrchestrator {
  private static readonly MAX_CONTEXT_MESSAGES = 10;

  constructor() {
    logger.info('MemoryOrchestrator initialized (backend-delegated)');
  }

  async process(
    conversation: ConversationWithMessages,
    latestAssistantMessage: string
  ): Promise<OrchestratorResult> {
    const startTime = performance.now();

    logger.debug('Delegating analysis to memory-orchestrator Edge Function', {
      conversation_id: conversation.id,
      message_count: conversation.messages.length,
    });

    try {
      const api = getApiClient();

      const recentMessages = conversation.messages
        .slice(-MemoryOrchestrator.MAX_CONTEXT_MESSAGES)
        .map((m) => ({ role: m.role, content: m.content }));

      const response = await api.post<BackendOrchestratorResponse>(
        '/memory-orchestrator',
        {
          conversation_id: conversation.id,
          project: {
            id: conversation.project_id,
            name: conversation.project_id, // enriched downstream
          },
          messages: recentMessages,
          latest_assistant_message: latestAssistantMessage,
        }
      );

      if (!response.success) {
        logger.warn('memory-orchestrator returned API error', {
          error: 'error' in response ? response.error : 'unknown error',
          conversation_id: conversation.id,
        });
        return this.emptyResult(performance.now() - startTime);
      }

      const data = response.data;

      if (data.action_taken !== 'ignored') {
        logger.info('Memory analysis complete', {
          conversation_id: conversation.id,
          action: data.action_taken,
          memory_type: data.package.memory_type,
          processing_ms: data.processing_time_ms,
        });
      }

      // Convert single backend package → MemoryPackage[] (application contract)
      const packages = this.mapPackage(data.package);

      return {
        packages,
        processing_time_ms: data.processing_time_ms,
        input_tokens_estimated: this.estimateTokens(conversation, latestAssistantMessage),
      };

    } catch (error) {
      // Graceful degradation: memory failures must never break the chat flow.
      logger.error('Memory orchestration failed — continuing without memory', error, {
        conversation_id: conversation.id,
      });
      return this.emptyResult(performance.now() - startTime);
    }
  }

  // ── Private Helpers ────────────────────────────────────────────────────

  /**
   * Maps a single backend package to an array of MemoryPackage.
   * Returns empty array for IGNORE — callers check packages.length > 0.
   */
  private mapPackage(pkg: BackendPackage): MemoryPackage[] {
    if (
      pkg.action === 'IGNORE' ||
      !pkg.memory_type ||
      !pkg.content ||
      !pkg.metadata
    ) {
      return [];
    }

    const mapped: MemoryPackage = {
      action: pkg.action,
      memory_type: pkg.memory_type,
      content: pkg.content,
      metadata: {
        subcategory: pkg.metadata.subcategory,
        importance: pkg.metadata.importance,
        project: pkg.metadata.project,
        tags: pkg.metadata.tags,
        timestamp: new Date().toISOString(),
      },
    };

    if (pkg.update_target_id) {
      mapped.update_target_id = pkg.update_target_id;
    }

    return [mapped];
  }

  private emptyResult(elapsedMs: number): OrchestratorResult {
    return {
      packages: [],
      processing_time_ms: Math.round(elapsedMs),
      input_tokens_estimated: 0,
    };
  }

  private estimateTokens(
    conversation: ConversationWithMessages,
    latestMessage: string
  ): number {
    const allText = conversation.messages.map((m) => m.content).join(' ') + latestMessage;
    return Math.ceil(allText.length / 4);
  }
}
