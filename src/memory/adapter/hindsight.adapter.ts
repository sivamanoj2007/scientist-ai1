// ─── Hindsight Adapter ────────────────────────────────────────────────────
// The ONLY module in ScientistAI that calls the Hindsight SDK directly.
// All other modules are SDK-agnostic — they work only with MemoryPackage.
//
// SDK: @vectorize-io/hindsight-client@0.8.x
// Docs: https://hindsight.vectorize.io/sdks/nodejs
//
// ── Supported Operations ──────────────────────────────────────────────────
// CREATE  → client.retain(bankId, content, options)
// UPDATE  → client.retain(bankId, newContent, options)
//           The SDK has no content-update-by-ID method.
//           updateDocument(bankId, docId, { tags }) updates tags only.
//           The official approach: retain() the updated content — Hindsight's
//           normalization layer reconciles updated facts automatically via its
//           entity graph. update_target_id is logged for audit only.
// IGNORE  → no-op, skipped before reaching the adapter.

import type {
  MemoryPackage,
  AdapterResult,
} from '@/types';
import type {
  HindsightAdapterConfig,
  HindsightRecallOptions,
  HindsightRecallResult,
  HindsightBudget,
} from '@/types/hindsight.types';
import { createLogger } from '@/lib/logger';

const logger = createLogger('HindsightAdapter');

// ─── Adapter Interface ─────────────────────────────────────────────────────

export interface IHindsightAdapter {
  /**
   * Converts a MemoryPackage to a Hindsight retain() call and executes it.
   * Supports CREATE and UPDATE actions. IGNORE packages must be filtered before calling.
   * Never throws — always returns a typed AdapterResult.
   */
  store(bankId: string, packages: MemoryPackage[]): Promise<AdapterResult>;

  /**
   * Executes semantic recall against a Hindsight bank.
   * Called by the Retrieval Intelligence Layer (future implementation).
   */
  recall(
    bankId: string,
    query: string,
    options?: HindsightRecallOptions
  ): Promise<HindsightRecallResult>;

  /**
   * Requests a reflective synthesis from Hindsight.
   * Returns plain text for context injection.
   */
  reflect(bankId: string, query: string, budget?: HindsightBudget): Promise<string>;
}

// ─── SDK Client Contract ───────────────────────────────────────────────────
// Minimal interface matching the official Hindsight SDK methods used here.
// Using positional arguments as per official documentation.
// The actual HindsightClient from @vectorize-io/hindsight-client satisfies this.

export interface HindsightSdkClient {
  /**
   * Store information in Hindsight.
   * Official signature: client.retain(bankId, content, options?)
   * Options: context, metadata, timestamp, async
   * NOTE: No 'tags' parameter — use metadata for filtering context.
   */
  retain(
    bankId: string,
    content: string,
    options?: {
      context?: string;
      metadata?: Record<string, string>;
      timestamp?: Date;
      async?: boolean;
    }
  ): Promise<unknown>;

  /**
   * Retrieve memories matching a query.
   * Official signature: client.recall(bankId, query, options?)
   * Official response: { results: Array<{ id, text, type, ... }> }
   * NOTE: response field is .results[].text NOT .facts[].content
   */
  recall(
    bankId: string,
    query: string,
    options?: {
      budget?: 'low' | 'mid' | 'high';
      types?: string[];
      maxTokens?: number;
      tags?: string[];
      tags_match?: string;
    }
  ): Promise<{
    results: Array<{
      id: string;
      text: string;
      type: string;
      score?: number;
      context?: string;
      entities?: string[];
      metadata?: Record<string, string>;
    }>;
  }>;

  /**
   * Generate a contextual answer using Hindsight's reflection engine.
   * Official signature: client.reflect(bankId, query, options?)
   * Official response: { text: string }
   * NOTE: response field is .text NOT .synthesis
   */
  reflect(
    bankId: string,
    query: string,
    options?: {
      budget?: 'low' | 'mid' | 'high';
      context?: string;
    }
  ): Promise<{ text: string }>;
}

// ─── Hindsight Adapter ─────────────────────────────────────────────────────

export class HindsightAdapter implements IHindsightAdapter {
  private readonly config: HindsightAdapterConfig;
  private readonly client: HindsightSdkClient;

  constructor(config: HindsightAdapterConfig, client: HindsightSdkClient) {
    this.config = config;
    this.client = client;
    logger.info('HindsightAdapter initialized', {
      api_url: config.api_url,
      retain_async: config.retain_async,
    });
  }

  // ── store() ───────────────────────────────────────────────────────────────

  async store(bankId: string, packages: MemoryPackage[]): Promise<AdapterResult> {
    const actionable = packages.filter((p) => p.action !== 'IGNORE');

    if (actionable.length === 0) {
      return {
        success: true,
        hindsight_document_ids: [],
        failed_packages: [],
        provider: 'hindsight',
      };
    }

    const documentIds: string[] = [];
    const failedPackages: MemoryPackage[] = [];

    for (const pkg of actionable) {
      try {
        const docId = await this._executeRetain(bankId, pkg);
        if (docId) documentIds.push(docId);
      } catch (error) {
        const isNetwork =
          error instanceof Error &&
          (error.message.includes('fetch') || error.message.includes('network') ||
           error.message.includes('ECONNREFUSED') || error.message.includes('timeout'));

        logger.error('Failed to retain memory package', error, {
          memory_type: pkg.memory_type,
          action: pkg.action,
          bank_id: bankId,
          retryable: isNetwork,
        });

        failedPackages.push(pkg);
      }
    }

    const success = failedPackages.length === 0;
    const retryable = failedPackages.length > 0;

    logger.info('Store operation complete', {
      bank_id: bankId,
      stored: documentIds.length,
      failed: failedPackages.length,
    });

    if (!success) {
      return {
        success: false,
        hindsight_document_ids: documentIds,
        failed_packages: failedPackages,
        error: `${failedPackages.length} package(s) failed to store`,
        provider: 'hindsight',
        retryable,
      };
    }

    return {
      success: true,
      hindsight_document_ids: documentIds,
      failed_packages: [],
      provider: 'hindsight',
    };
  }

  // ── recall() ──────────────────────────────────────────────────────────────

  async recall(
    bankId: string,
    query: string,
    options: HindsightRecallOptions = {}
  ): Promise<HindsightRecallResult> {
    logger.debug('Executing Hindsight recall', { bank_id: bankId, query });

    // Official SDK signature: client.recall(bankId, query, options?)
    const response = await this.client.recall(bankId, query, {
      budget: options.budget ?? this.config.recall_budget,
      types: options.types as string[] | undefined,
      maxTokens: options.maxTokens,
      tags: options.tags,
      tags_match: options.tags_match,
    });

    // Official response shape: response.results[].text (NOT response.facts[].content)
    logger.debug('Recall complete', {
      bank_id: bankId,
      results_count: response.results?.length ?? 0,
    });

    return {
      results: (response.results ?? []).map((r) => ({
        id: r.id,
        text: r.text,
        type: r.type as import('@/types/hindsight.types').HindsightFactType,
        score: r.score,
        context: r.context,
        entities: r.entities,
        metadata: r.metadata,
      })),
      total_tokens: 0, // Not returned by SDK recall — will be known after billing integration
      bank_id: bankId,
    };
  }

  // ── reflect() ─────────────────────────────────────────────────────────────

  async reflect(bankId: string, query: string, budget?: HindsightBudget): Promise<string> {
    logger.debug('Executing Hindsight reflect', { bank_id: bankId });

    // Official SDK signature: client.reflect(bankId, query, options?)
    // Official response: { text: string }  (NOT { synthesis: string })
    const result = await this.client.reflect(bankId, query, {
      budget: budget ?? this.config.reflect_budget,
    });

    return result.text ?? '';
  }

  // ── Private: Retain Execution ─────────────────────────────────────────────

  private async _executeRetain(bankId: string, pkg: MemoryPackage): Promise<string | null> {
    if (pkg.action === 'UPDATE' && pkg.update_target_id) {
      // The SDK has no content-update-by-ID method.
      // updateDocument(bankId, docId, { tags }) updates tags only — not content.
      // Official approach: retain() the new content. Hindsight's normalization layer
      // reconciles updated facts against existing memories through its entity graph.
      logger.info('UPDATE action — retaining new content (update_target_id logged for audit)', {
        update_target_id: pkg.update_target_id,
        memory_type: pkg.memory_type,
        bank_id: bankId,
      });
    }

    // Official SDK: client.retain(bankId, content, options?)
    // Positional arguments — NOT object form.
    const retainOptions = this._buildRetainOptions(pkg);
    const response = await this.client.retain(bankId, pkg.content, retainOptions);

    // Extract ID from response if available.
    // Official SDK return type is not strictly typed — handle defensively.
    if (
      response &&
      typeof response === 'object' &&
      'id' in response &&
      typeof (response as Record<string, unknown>).id === 'string'
    ) {
      return (response as Record<string, string>).id;
    }

    return null;
  }

  // ── Private: Request Builders ─────────────────────────────────────────────

  /**
   * Builds the retain() options from a MemoryPackage.
   *
   * MemoryPackage → Hindsight retain() transformation:
   *   content  → positional arg 2 (passed directly, not in options)
   *   type + subcategory → context field (e.g. "knowledge/architecture")
   *   all metadata fields → metadata Record<string, string>
   *   timestamp from metadata → timestamp Date
   *   app_tags → metadata.app_tags (comma-joined, not an SDK tags array)
   *
   * NOTE: The official SDK retain() has NO 'tags' option.
   * All tagging is done via the metadata object for later filtering in recall().
   */
  private _buildRetainOptions(pkg: MemoryPackage): {
    context: string;
    metadata: Record<string, string>;
    timestamp: Date;
    async: boolean;
  } {
    const context = `${pkg.memory_type}/${pkg.metadata.subcategory}`;

    const metadata: Record<string, string> = {
      memory_type: pkg.memory_type,
      subcategory: pkg.metadata.subcategory,
      importance: pkg.metadata.importance,
      project: pkg.metadata.project,
      tags: pkg.metadata.tags.join(','),           // comma-joined for metadata filtering
      timestamp: pkg.metadata.timestamp,
      ...(this.config.app_tags.length > 0
        ? { app_tags: this.config.app_tags.join(',') }
        : {}),
      ...(pkg.metadata.source_message_id
        ? { source_message_id: pkg.metadata.source_message_id }
        : {}),
      ...(pkg.metadata.source_conversation_id
        ? { source_conversation_id: pkg.metadata.source_conversation_id }
        : {}),
    };

    return {
      context,
      metadata,
      timestamp: new Date(pkg.metadata.timestamp),
      async: this.config.retain_async,
    };
  }
}

// ─── Adapter Factory ───────────────────────────────────────────────────────
// The only place in the entire application where the Hindsight SDK is imported.
// All SDK knowledge is confined here. Everything else uses HindsightAdapter
// through the IHindsightAdapter interface.

export async function createHindsightAdapter(
  config: HindsightAdapterConfig
): Promise<HindsightAdapter> {
  const { HindsightClient } = await import('@vectorize-io/hindsight-client');

  // Official initialization: new HindsightClient({ baseUrl: string })
  // No API key in constructor — Hindsight is self-hosted, auth is network-level.
  const sdkClient = new HindsightClient({ baseUrl: config.api_url });

  logger.info('HindsightClient initialized', { base_url: config.api_url });

  return new HindsightAdapter(config, sdkClient as unknown as HindsightSdkClient);
}
