// ─── Edge Function Shared Types ───────────────────────────────────────────
// Mirrors src/types/ for the Deno Edge Function environment.
// Deno cannot import from the frontend src/ tree.

export type MemoryType = 'knowledge' | 'bug' | 'task' | 'state';
export type MemoryAction = 'CREATE' | 'UPDATE' | 'IGNORE';

export interface MemoryMetadata {
  subcategory: string;
  importance: 'low' | 'medium' | 'high' | 'critical';
  project: string;
  tags: string[];
  source_message_id?: string;
  source_conversation_id?: string;
  timestamp: string;
}

export interface MemoryPackage {
  action: MemoryAction;
  memory_type: MemoryType;
  content: string;
  metadata: MemoryMetadata;
  update_target_id?: string;
}

export interface ChatRequest {
  message: string;
  conversation_id: string;
  project_id: string;
  /**
   * Pre-retrieved memories from the Retrieval Intelligence Engine.
   * Injected into the LLM system prompt before generation.
   * Empty array when retrieval was skipped (general conversation intent).
   */
  retrieved_memories?: Array<{ text: string; memoryType: string }>;
}

export interface AuthenticatedRequest {
  user_id: string;
  req: Request;
}

// ─── Auth Helper ──────────────────────────────────────────────────────────
// Validates the Supabase JWT and returns the authenticated user ID.

export async function authenticateRequest(
  req: Request,
  supabaseUrl: string,
  supabaseServiceKey: string
): Promise<string | null> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;

  const token = authHeader.replace('Bearer ', '');

  try {
    // Validate JWT against Supabase auth
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseServiceKey,
      },
    });

    if (!response.ok) return null;

    const user = await response.json();
    return user.id ?? null;
  } catch {
    return null;
  }
}

// ─── JSON Response Helper ─────────────────────────────────────────────────

export function jsonResponse(
  data: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  });
}
