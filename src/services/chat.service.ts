import { ConversationRepository } from '@/database/repositories/conversation.repository';
import { MessageRepository } from '@/database/repositories/message.repository';
import type { IMemoryOrchestrator } from '@/memory/engine/memory.orchestrator';
import type { IHindsightAdapter } from '@/memory/adapter/hindsight.adapter';
import type { IRetrievalEngine } from '@/memory/retrieval/retrieval.engine';
import { ApiClient } from '@/api/client';
import { createLogger } from '@/lib/logger';
import { ValidationError } from '@/lib/errors';
import type {
  ChatTurn,
  ChatTurnResult,
  Conversation,
  ConversationCreate,
  ConversationWithMessages,
  StreamEvent,
  UIMemoryEvent,
} from '@/types';

const logger = createLogger('ChatService');

// ─── Chat Service ─────────────────────────────────────────────────────────
// Orchestrates the complete chat turn pipeline:
//
//   1. Persist user message
//   2. Stream LLM response — yield token events to caller
//   3. Persist assistant message
//   4. Increment conversation message count
//   5. Yield `done` — user sees the response immediately
//   6. Fire background memory processing (never blocks the UI)
//
// Memory processing pipeline (runs in background after `done`):
//   Conversation → Memory Orchestrator → MemoryPackage → HindsightAdapter → Hindsight
//   DB memory status updated on success.
//   Any failure is logged and silently absorbed — never affects the chat user.

export class ChatService {
  // Persistent SSE buffer — handles partial chunks across read() calls
  private _sseBuffer = '';

  constructor(
    private readonly conversations: ConversationRepository,
    private readonly messages: MessageRepository,
    private readonly orchestrator: IMemoryOrchestrator,
    private readonly hindsight: IHindsightAdapter,
    private readonly api: ApiClient,
    private readonly retrievalEngine: IRetrievalEngine | null = null,
    private readonly onMemoryEvent?: (event: UIMemoryEvent) => void
  ) {}

  // ── Conversation Helpers ───────────────────────────────────────────────

  async createConversation(
    userId: string,
    input: ConversationCreate
  ): Promise<Conversation> {
    return this.conversations.create(userId, input);
  }

  async getConversation(
    id: string,
    userId: string
  ): Promise<ConversationWithMessages> {
    return this.conversations.findWithMessages(id, userId);
  }

  async listConversations(projectId: string, userId: string): Promise<Conversation[]> {
    return this.conversations.findAllByProject(projectId, userId);
  }

  // ── Streaming Chat Turn ────────────────────────────────────────────────
  // Returns an async generator of StreamEvents.
  // The caller (UI hook) iterates over events and renders incrementally.
  //
  // IMPORTANT: `done` is yielded BEFORE memory processing starts.
  // Memory processing runs in the background — the user never waits for it.

  async *streamChatTurn(
    turn: ChatTurn
  ): AsyncGenerator<StreamEvent, ChatTurnResult, void> {
    this._validateTurn(turn);
    this._sseBuffer = ''; // Reset SSE buffer for this turn

    // ── Step 1: Persist user message ──────────────────────────────────────
    const userMessage = await this.messages.create({
      conversation_id: turn.conversation_id,
      role: 'user',
      content: turn.user_message,
      memory_stored: false,
    });

    logger.debug('User message persisted', {
      message_id: userMessage.id,
      conversation_id: turn.conversation_id,
    });

    // ── Step 2: Open streaming request to the chat Edge Function ──────────
    // If a RetrievalEngine is configured, run pre-retrieval first so the
    // Edge Function can inject relevant memories into the LLM system prompt.
    let retrievedMemories: Array<{ text: string; memoryType: string }> = [];

    if (this.retrievalEngine) {
      try {
        const retrieval = await this.retrievalEngine.retrieve(
          turn.bank_id,
          turn.user_message
        );
        if (!retrieval.skipped && retrieval.memories.length > 0) {
          retrievedMemories = retrieval.memories.map((m) => ({
            text: m.text,
            memoryType: m.memoryType ?? 'knowledge',
          }));
          logger.debug('Pre-retrieval complete', {
            intent: retrieval.summary.intent,
            memories: retrieval.memories.length,
          });
        }
      } catch (err) {
        // Retrieval failure must never block the chat response
        logger.warn('Pre-retrieval failed — continuing without context', err);
      }
    }

    let fullAssistantResponse = '';
    let streamError: Error | null = null;

    const stream = await this.api.stream('/chat', {
      message: turn.user_message,
      conversation_id: turn.conversation_id,
      project_id: turn.project_id,
      retrieved_memories: retrievedMemories,
    });

    // ── Step 3: Iterate SSE stream — yield token events ───────────────────
    const reader = stream.getReader();
    const decoder = new TextDecoder();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const events = this._parseSseChunk(chunk);

        for (const event of events) {
          if (event.type === 'token') {
            fullAssistantResponse += (event.data as { token: string }).token;
            yield event;
          } else if (event.type === 'error') {
            streamError = new Error((event.data as { message: string }).message);
          }
          // Other event types from the Edge Function are intentionally ignored here —
          // the pipeline controls its own event emission lifecycle.
        }
      }
    } finally {
      reader.releaseLock();
    }

    if (streamError) throw streamError;

    // ── Step 4: Persist the complete assistant message ─────────────────────
    const assistantMessage = await this.messages.create({
      conversation_id: turn.conversation_id,
      role: 'assistant',
      content: fullAssistantResponse,
      memory_stored: false,
    });

    // ── Step 5: Increment conversation message count ───────────────────────
    // Two messages were added this turn (user + assistant).
    await this.conversations.incrementMessageCount(turn.conversation_id);

    logger.info('Chat turn streamed', {
      conversation_id: turn.conversation_id,
      message_id: assistantMessage.id,
      response_length: fullAssistantResponse.length,
    });

    // ── Step 6: Yield `done` — user sees the response immediately ──────────
    // Memory processing has NOT started yet. `memory_stored` is false here;
    // the DB is updated asynchronously after the background job completes.
    yield {
      type: 'done',
      data: {
        message_id: assistantMessage.id,
        total_tokens: this._estimateTokens(turn.user_message, fullAssistantResponse),
        memory_stored: false,
      },
    };

    // ── Step 7: Fire background memory processing — never blocks the UI ────
    this._processMemoryInBackground(turn, fullAssistantResponse, assistantMessage.id);

    return {
      assistant_message: fullAssistantResponse,
      message_id: assistantMessage.id,
      memory_stored: false, // Updated asynchronously — caller should not depend on this
      hindsight_document_ids: [],
    };
  }

  // ── Background Memory Processing ──────────────────────────────────────
  // Fire-and-forget: this method returns immediately.
  // The internal Promise runs to completion in the background.
  // Any error is logged and swallowed — the chat experience is never affected.

  private _processMemoryInBackground(
    turn: ChatTurn,
    assistantResponse: string,
    assistantMessageId: string
  ): void {
    Promise.resolve()
      .then(async () => {
        logger.debug('Background memory processing started', {
          conversation_id: turn.conversation_id,
        });

        // Fetch the full conversation for the Memory Orchestrator context
        const conversation = await this.conversations.findWithMessages(
          turn.conversation_id,
          turn.user_id
        );

        // Run Memory Orchestrator
        // Returns IGNORE automatically on any internal failure
        const result = await this.orchestrator.process(conversation, assistantResponse);

        if (result.packages.length === 0) {
          logger.debug('Memory orchestrator: IGNORE — nothing to store', {
            conversation_id: turn.conversation_id,
          });
          return;
        }

        // Send MemoryPackage to HindsightAdapter
        // bank_id is the project's hindsight_bank_id — passed in ChatTurn by the caller
        const adapterResult = await this.hindsight.store(turn.bank_id, result.packages);

        if (adapterResult.success && adapterResult.hindsight_document_ids.length > 0) {
          // Update the assistant message row with memory metadata
          await this.messages.updateMemoryStatus(
            assistantMessageId,
            true,
            adapterResult.hindsight_document_ids
          );

          // Notify the UI about the stored memory event
          if (this.onMemoryEvent && result.packages[0]) {
            const pkg = result.packages[0];
            this.onMemoryEvent({
              id: crypto.randomUUID(),
              type: pkg.memory_type,
              action: pkg.action,
              summary: pkg.content.slice(0, 100),
              project: pkg.metadata.project,
              timestamp: new Date(),
            });
          }

          logger.info('Memory stored in Hindsight', {
            conversation_id: turn.conversation_id,
            documents_stored: adapterResult.hindsight_document_ids.length,
            provider: adapterResult.provider,
            memory_type: result.packages[0]?.memory_type,
            action: result.packages[0]?.action,
          });
        } else if (!adapterResult.success) {
          logger.warn('Hindsight store partially or fully failed', {
            conversation_id: turn.conversation_id,
            error: adapterResult.error,
            retryable: adapterResult.retryable,
            failed_packages: adapterResult.failed_packages.length,
          });
          // No retry — Hindsight failures are non-blocking by design
        }
      })
      .catch((error) => {
        // Final safety net — catches any unhandled error in the chain above
        logger.error('Background memory processing failed unexpectedly', error, {
          conversation_id: turn.conversation_id,
          assistant_message_id: assistantMessageId,
        });
      });
  }

  // ── Private: Validation ────────────────────────────────────────────────

  private _validateTurn(turn: ChatTurn): void {
    if (!turn.user_message?.trim()) {
      throw new ValidationError('Message cannot be empty');
    }
    if (turn.user_message.length > 32_000) {
      throw new ValidationError('Message exceeds maximum length of 32,000 characters');
    }
    if (!turn.conversation_id) {
      throw new ValidationError('conversation_id is required');
    }
    if (!turn.project_id) {
      throw new ValidationError('project_id is required');
    }
    if (!turn.bank_id) {
      throw new ValidationError('bank_id is required');
    }
  }

  // ── Private: SSE Parser ────────────────────────────────────────────────
  // Parses raw SSE text chunks from the chat Edge Function into StreamEvents.
  //
  // Uses a persistent buffer (`this._sseBuffer`) to handle partial chunks —
  // SSE events can span multiple read() calls.
  //
  // Expected SSE format from the Edge Function:
  //   event: token
  //   data: {"token": "Hello"}
  //
  //   event: error
  //   data: {"code": "...", "message": "..."}
  //

  private _parseSseChunk(chunk: string): StreamEvent[] {
    // Append the new chunk to the persistent buffer
    this._sseBuffer += chunk;

    const events: StreamEvent[] = [];

    // SSE events are delimited by double newlines (\n\n)
    const parts = this._sseBuffer.split('\n\n');

    // The last part may be incomplete — hold it in the buffer
    this._sseBuffer = parts.pop() ?? '';

    for (const part of parts) {
      if (!part.trim()) continue;

      const lines = part.split('\n');
      let eventType = '';
      let dataBuffer = '';

      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventType = line.replace('event:', '').trim();
        } else if (line.startsWith('data:')) {
          dataBuffer = line.replace('data:', '').trim();
        }
      }

      if (!eventType || !dataBuffer) continue;

      try {
        events.push({
          type: eventType as StreamEvent['type'],
          data: JSON.parse(dataBuffer),
        });
      } catch {
        logger.warn('Failed to parse SSE event data', { eventType, dataBuffer });
      }
    }

    return events;
  }

  // ── Private: Token Estimation ──────────────────────────────────────────

  private _estimateTokens(userMessage: string, assistantResponse: string): number {
    return Math.ceil((userMessage.length + assistantResponse.length) / 4);
  }
}
