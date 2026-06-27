// ─── App Bootstrap ─────────────────────────────────────────────────────────
// Initializes all backend services as a single cohesive unit.
//
// Modes:
//   Real mode  — Enter Cloud credentials available; all services connect to backend.
//   Demo mode  — Auth fails or unexpected error; returns null; UI uses demo data.
//
// Usage (called from App.tsx useEffect):
//   const services = await bootstrapServices(onMemoryEvent);
//   initChatStore(services);

import { getSupabaseClient, SUPABASE_URL } from '@/lib/supabase';
import { initApiClient } from '@/api/client';
import { ConversationRepository } from '@/database/repositories/conversation.repository';
import { MessageRepository } from '@/database/repositories/message.repository';
import { ProjectRepository } from '@/database/repositories/project.repository';
import { MemoryOrchestrator } from '@/memory/engine/memory.orchestrator';
import { createHindsightAdapter } from '@/memory/adapter/hindsight.adapter';
import { createRetrievalEngine } from '@/memory/retrieval/retrieval.engine';
import { ChatService } from '@/services/chat.service';
import { tryGetConfig } from '@/config/app.config';
import { createLogger } from '@/lib/logger';
import type { IHindsightAdapter } from '@/memory/adapter/hindsight.adapter';
import type { IRetrievalEngine } from '@/memory/retrieval/retrieval.engine';
import type { AdapterResult, HindsightRecallResult, HindsightBudget } from '@/types';
import type { UIMemoryEvent } from '@/types';

const logger = createLogger('Bootstrap');

// ─── Bootstrapped Services ─────────────────────────────────────────────────

export interface BootstrappedServices {
  chatService: ChatService;
  retrievalEngine: IRetrievalEngine | null;
  userId: string;
  projectRepo: ProjectRepository;
  conversationRepo: ConversationRepository;
}

// ─── No-op Hindsight Adapter ───────────────────────────────────────────────
// Used when Hindsight URL is not configured.
// Allows ChatService to function without memory storage.

class NoopHindsightAdapter implements IHindsightAdapter {
  async store(): Promise<AdapterResult> {
    return { success: true, hindsight_document_ids: [], failed_packages: [] };
  }
  async recall(): Promise<HindsightRecallResult> {
    return { results: [], total_tokens: 0, bank_id: '' };
  }
  async reflect(_bankId: string, _query: string, _budget?: HindsightBudget): Promise<string> {
    return '';
  }
}

// ─── Bootstrap ─────────────────────────────────────────────────────────────

let _services: BootstrappedServices | null = null;

/**
 * Initializes all ScientistAI backend services.
 *
 * @param onMemoryEvent - Callback invoked when a memory is stored in Hindsight.
 *                        Wired to the store's addMemoryEvent() for live UI updates.
 *
 * @returns BootstrappedServices when Enter Cloud is connected, null otherwise (demo mode).
 */
export async function bootstrapServices(
  onMemoryEvent?: (event: UIMemoryEvent) => void
): Promise<BootstrappedServices | null> {
  // Return cached services if already initialized
  if (_services) return _services;

  try {
    // Step 1: Get Supabase client (credentials are hardcoded — always available)
    const supabase = getSupabaseClient();

    // Step 2: Authenticate (anonymous sign-in — no login screen needed)
    let { data: sessionData } = await supabase.auth.getSession();

    if (!sessionData.session) {
      logger.info('No active session — signing in anonymously');
      const { data: signInData, error } = await supabase.auth.signInAnonymously();
      if (error || !signInData.session) {
        logger.warn('Anonymous sign-in failed — running in demo mode', error as Record<string, unknown>);
        return null;
      }
      sessionData = { session: signInData.session };
    }

    const userId = sessionData.session.user.id;
    logger.info('Authenticated', { user_id: userId });

    // Step 3: Initialize API client (Edge Functions base URL derived from Supabase URL)
    const optionalConfig = tryGetConfig();
    const apiBaseUrl = optionalConfig?.api.base_url ?? `${SUPABASE_URL}/functions/v1`;
    const apiClient = initApiClient(apiBaseUrl, optionalConfig?.api.timeout_ms ?? 30000);

    // Step 4: Initialize repositories
    const conversationRepo = new ConversationRepository();
    const messageRepo = new MessageRepository();
    const projectRepo = new ProjectRepository();

    // Step 5: Initialize Memory Orchestrator
    const orchestrator = new MemoryOrchestrator();

    // Step 6: Initialize Hindsight Adapter (optional — noop when URL not configured)
    let hindsightAdapter: IHindsightAdapter;
    let retrievalEngine: IRetrievalEngine | null = null;

    const hindsightUrl = optionalConfig?.hindsight.api_url ?? '';

    if (hindsightUrl) {
      try {
        hindsightAdapter = await createHindsightAdapter({
          api_url: hindsightUrl,
          retain_async: optionalConfig?.memory.retain_async ?? true,
          recall_budget: optionalConfig?.memory.recall_budget ?? 'high',
          reflect_budget: optionalConfig?.memory.reflect_budget ?? 'mid',
          app_tags: optionalConfig?.memory.app_tags ?? ['app:scientistai'],
        });
        retrievalEngine = createRetrievalEngine(hindsightAdapter);
        logger.info('Hindsight adapter and RetrievalEngine initialized');
      } catch (err) {
        logger.warn('Hindsight initialization failed — memory disabled', err);
        hindsightAdapter = new NoopHindsightAdapter();
      }
    } else {
      logger.info('VITE_HINDSIGHT_API_URL not set — memory storage disabled (noop adapter)');
      hindsightAdapter = new NoopHindsightAdapter();
    }

    // Step 7: Initialize ChatService (wires everything together)
    const chatService = new ChatService(
      conversationRepo,
      messageRepo,
      orchestrator,
      hindsightAdapter,
      apiClient,
      retrievalEngine,
      onMemoryEvent
    );

    _services = {
      chatService,
      retrievalEngine,
      userId,
      projectRepo,
      conversationRepo,
    };

    logger.info('Bootstrap complete', {
      hindsight: hindsightUrl ? 'enabled' : 'disabled',
      retrieval: retrievalEngine ? 'enabled' : 'disabled',
    });

    return _services;
  } catch (error) {
    logger.error('Bootstrap failed — falling back to demo mode', error);
    return null;
  }
}

/**
 * Returns the currently bootstrapped services, or null in demo mode.
 * Must only be called after bootstrapServices() resolves.
 */
export function getServices(): BootstrappedServices | null {
  return _services;
}

/**
 * Resets the service singleton (for testing).
 */
export function resetBootstrap(): void {
  _services = null;
}
