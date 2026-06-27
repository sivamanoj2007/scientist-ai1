// ─── Memory Orchestrator — Core Logic ────────────────────────────────────
// Analyzes a conversation turn and produces a single Memory Package.
// NEVER calls Hindsight directly. Returns a neutral ValidatedMemoryPackage.
//
// LLM Provider: OpenAI-compatible (configured via env vars)
// Output format: single JSON object per the memory_understanding.md prompt
// Validation: Zod schema with safe IGNORE fallback

import { loadPrompt } from './prompt.loader.ts';
import {
  validateLLMResponse,
  SAFE_IGNORE_PACKAGE,
  type ValidatedMemoryPackage,
} from './validator.ts';
import { createLogger } from '../_shared/logger.ts';

const logger = createLogger('memory-orchestrator:core');

// ─── Types ─────────────────────────────────────────────────────────────────

export interface ConversationMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface OrchestratorInput {
  conversation_id: string;
  project: {
    id: string;
    name: string;
  };
  messages: ConversationMessage[];
  latest_assistant_message: string;
}

export interface OrchestratorOutput {
  package: ValidatedMemoryPackage;
  action_taken: 'stored' | 'ignored' | 'error';
  processing_time_ms: number;
  error?: string;
}

// ─── Configuration ──────────────────────────────────────────────────────────

const MAX_CONTEXT_MESSAGES = 10;
const MAX_CONTEXT_CHARS = 6000;
const MAX_CONTENT_CHARS = 2000;
const AI_API_TOKEN = Deno.env.get('AI_API_TOKEN_4bc9c391c306')!;
const ORCHESTRATOR_MODEL = Deno.env.get('ORCHESTRATOR_MODEL') ?? 'anthropic/claude-haiku-3.5';

// ─── Memory Orchestrator ────────────────────────────────────────────────────

export class MemoryOrchestrator {
  async analyzeConversation(input: OrchestratorInput): Promise<OrchestratorOutput> {
    const startTime = performance.now();

    logger.debug('Analyzing conversation', {
      conversation_id: input.conversation_id,
      message_count: input.messages.length,
      project: input.project.name,
    });

    // Fast heuristic gate — skip LLM call for clearly unworthy turns
    if (!this.shouldStore(input.messages, input.latest_assistant_message)) {
      logger.debug('Heuristic gate: turn skipped', { conversation_id: input.conversation_id });
      return this.buildOutput(SAFE_IGNORE_PACKAGE, startTime, 'ignored');
    }

    // Load prompt (cached after first call)
    let systemPrompt: string;
    try {
      systemPrompt = await loadPrompt();
    } catch (err) {
      logger.error('Failed to load prompt', err);
      return this.buildOutput(SAFE_IGNORE_PACKAGE, startTime, 'error', 'prompt_load_failed');
    }

    // Build context string for the prompt
    const contextBlock = this.buildContext(input);

    // Call LLM
    let rawText: string;
    try {
      rawText = await this.callLLM(systemPrompt, contextBlock);
    } catch (err) {
      logger.error('LLM call failed', err);
      return this.buildOutput(SAFE_IGNORE_PACKAGE, startTime, 'error', 'llm_call_failed');
    }

    // Parse JSON response (single object)
    const parsed = this.parseJSON(rawText);
    if (!parsed.ok) {
      logger.warn('LLM returned non-JSON response', { raw: rawText.slice(0, 200) });
      return this.buildOutput(SAFE_IGNORE_PACKAGE, startTime, 'error', 'json_parse_failed');
    }

    // Validate against schema
    const validation = validateLLMResponse(parsed.value);
    if (!validation.success) {
      logger.warn('LLM response failed schema validation', { errors: validation.errors });
      return this.buildOutput(SAFE_IGNORE_PACKAGE, startTime, 'error', 'schema_validation_failed');
    }

    // Enrich with project name if missing
    const enriched = this.enrichPackage(validation.package, input);

    const actionTaken = enriched.action === 'IGNORE' ? 'ignored' : 'stored';

    logger.info('Analysis complete', {
      conversation_id: input.conversation_id,
      action: enriched.action,
      memory_type: enriched.memory_type,
      processing_ms: Math.round(performance.now() - startTime),
    });

    return this.buildOutput(enriched, startTime, actionTaken);
  }

  // ── Private Methods ───────────────────────────────────────────────────────
  // All are independently testable via direct instantiation.

  /**
   * Heuristic gate. Returns false for turns that are clearly not worth storing.
   * Prevents unnecessary LLM calls for greetings, one-word replies, etc.
   */
  shouldStore(messages: ConversationMessage[], latestAssistant: string): boolean {
    if (!latestAssistant?.trim() || latestAssistant.trim().length < 15) return false;
    if (latestAssistant.trim().split(/\s+/).length < 5) return false;

    const lastUserMessage = [...messages]
      .reverse()
      .find((m) => m.role === 'user')?.content ?? '';

    const greetingPatterns = [
      /^(hi|hello|hey|good morning|good evening|greetings)[!.,]?$/i,
      /^(bye|goodbye|see you|later|thanks|thank you|thx)[!.,]?$/i,
      /^(ok|okay|sure|got it|understood|sounds good)[!.,]?$/i,
      /^(yes|no|yep|nope|yeah|nah)[!.,]?$/i,
    ];

    if (greetingPatterns.some((p) => p.test(lastUserMessage.trim()))) return false;
    return true;
  }

  /**
   * Validates the action field. Returns IGNORE for unrecognized values.
   */
  detectAction(raw: unknown): 'CREATE' | 'UPDATE' | 'IGNORE' {
    if (raw === 'CREATE' || raw === 'UPDATE' || raw === 'IGNORE') return raw;
    return 'IGNORE';
  }

  /**
   * Validates and normalizes the memory_type field.
   * Handles capitalized LLM output ("Knowledge" → "knowledge").
   */
  detectMemoryType(raw: unknown): 'knowledge' | 'bug' | 'task' | 'state' {
    if (typeof raw !== 'string') return 'knowledge';
    const lower = raw.toLowerCase();
    if (lower === 'knowledge' || lower === 'bug' || lower === 'task' || lower === 'state') {
      return lower as 'knowledge' | 'bug' | 'task' | 'state';
    }
    return 'knowledge';
  }

  /**
   * Fills missing metadata fields using context from the input.
   * Called after schema validation succeeds.
   */
  generateMetadata(
    pkg: ValidatedMemoryPackage,
    input: OrchestratorInput
  ): ValidatedMemoryPackage['metadata'] {
    if (!pkg.metadata) return undefined;
    return {
      ...pkg.metadata,
      project: pkg.metadata.project === 'unknown' ? input.project.name : pkg.metadata.project,
    };
  }

  /**
   * Builds the final MemoryPackage from a validated result.
   * Returns the IGNORE package unchanged.
   */
  buildMemoryPackage(
    pkg: ValidatedMemoryPackage,
    input: OrchestratorInput
  ): ValidatedMemoryPackage {
    if (pkg.action === 'IGNORE') return pkg;
    return { ...pkg, metadata: this.generateMetadata(pkg, input) };
  }

  /**
   * Formats the conversation history into a context block for the LLM user message.
   * Limited to MAX_CONTEXT_MESSAGES and MAX_CONTEXT_CHARS.
   */
  buildContext(input: OrchestratorInput): string {
    const recentMessages = input.messages
      .slice(-MAX_CONTEXT_MESSAGES)
      .filter((m) => m.role !== 'system');

    let contextLines = recentMessages
      .map((m) => `[${m.role.toUpperCase()}]: ${m.content}`)
      .join('\n\n');

    if (contextLines.length > MAX_CONTEXT_CHARS) {
      contextLines = contextLines.slice(-MAX_CONTEXT_CHARS);
    }

    const latestTruncated =
      input.latest_assistant_message.length > MAX_CONTENT_CHARS
        ? input.latest_assistant_message.slice(0, MAX_CONTENT_CHARS) + '...'
        : input.latest_assistant_message;

    return [
      `Project: ${input.project.name}`,
      '',
      `Conversation (last ${MAX_CONTEXT_MESSAGES} messages):`,
      contextLines,
      '',
      `Latest assistant response:`,
      latestTruncated,
    ].join('\n');
  }

  // ── Private Helpers ─────────────────────────────────────────────────────

  private async callLLM(systemPrompt: string, userContent: string): Promise<string> {
    const response = await fetch('https://api.enter.pro/code/api/v1/ai/messages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${AI_API_TOKEN}`,
        'Content-Type': 'application/json',
        'X-Session-ID': crypto.randomUUID(),
      },
      body: JSON.stringify({
        model: ORCHESTRATOR_MODEL,
        system: systemPrompt,
        messages: [{ role: 'user', content: userContent }],
        stream: false,
        max_tokens: 800,
        temperature: 0.1,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`LLM API error ${response.status}: ${text.slice(0, 200)}`);
    }

    const data = await response.json();
    return data.content?.[0]?.text ?? '';
  }

  private parseJSON(text: string): { ok: true; value: unknown } | { ok: false } {
    // Strip markdown code fences if the LLM adds them despite instructions
    const cleaned = text
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    try {
      return { ok: true, value: JSON.parse(cleaned) };
    } catch {
      // Try extracting a JSON object from mixed text
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          return { ok: true, value: JSON.parse(jsonMatch[0]) };
        } catch {
          return { ok: false };
        }
      }
      return { ok: false };
    }
  }

  private enrichPackage(
    pkg: ValidatedMemoryPackage,
    input: OrchestratorInput
  ): ValidatedMemoryPackage {
    return this.buildMemoryPackage(pkg, input);
  }

  private buildOutput(
    pkg: ValidatedMemoryPackage,
    startTime: number,
    actionTaken: OrchestratorOutput['action_taken'],
    error?: string
  ): OrchestratorOutput {
    return {
      package: pkg,
      action_taken: actionTaken,
      processing_time_ms: Math.round(performance.now() - startTime),
      ...(error ? { error } : {}),
    };
  }
}
