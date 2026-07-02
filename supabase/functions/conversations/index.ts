// @ts-nocheck
// ─── Conversations Edge Function (Self-Contained) ─────────────────────────
// Routes:
//   GET    /functions/v1/conversations?project_id=:id  → list conversations
//   POST   /functions/v1/conversations                  → create conversation
//   GET    /functions/v1/conversations/:id              → get with messages
//   DELETE /functions/v1/conversations/:id              → archive

import { createClient } from 'npm:@supabase/supabase-js@2';

// ─── Config ────────────────────────────────────────────────────────────────
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// ─── CORS ──────────────────────────────────────────────────────────────────
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-session-id',
  'Access-Control-Max-Age': '86400',
};

const respond = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// ─── Auth ──────────────────────────────────────────────────────────────────
async function getAuthUserId(req: Request): Promise<string | null> {
  const auth = req.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  const token = auth.slice(7);
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: SUPABASE_SERVICE_KEY },
    });
    if (!res.ok) return null;
    const { id } = await res.json();
    return id ?? null;
  } catch { return null; }
}

// ─── Logger ────────────────────────────────────────────────────────────────
const log = {
  info: (msg: string, ctx?: unknown) => console.log(JSON.stringify({ level: 'info', msg, ...ctx })),
  error: (msg: string, err?: unknown) => console.error(JSON.stringify({ level: 'error', msg, error: err instanceof Error ? err.message : String(err) })),
};

// ─── Handler ───────────────────────────────────────────────────────────────
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

  const userId = await getAuthUserId(req);
  if (!userId) return respond({ error: 'Unauthorized' }, 401);

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
  const url = new URL(req.url);
  const pathParts = url.pathname.split('/').filter(Boolean);
  const lastSegment = pathParts[pathParts.length - 1];
  const conversationId = lastSegment !== 'conversations' ? lastSegment : null;

  try {
    // GET /conversations?project_id=:id
    if (req.method === 'GET' && !conversationId) {
      const projectId = url.searchParams.get('project_id');
      if (!projectId) return respond({ error: 'project_id query param required' }, 400);

      const { data, error } = await supabase
        .from('conversations')
        .select('*')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .eq('status', 'active')
        .order('last_message_at', { ascending: false, nullsFirst: false });

      if (error) return respond({ error: error.message }, 500);
      return respond(data, 200);
    }

    // GET /conversations/:id (with messages)
    if (req.method === 'GET' && conversationId) {
      const { data, error } = await supabase
        .from('conversations')
        .select(`
          *,
          messages (
            id, conversation_id, role, content,
            token_count, memory_stored, hindsight_document_ids, created_at
          )
        `)
        .eq('id', conversationId)
        .eq('user_id', userId)
        .order('created_at', { ascending: true, referencedTable: 'messages' })
        .single();

      if (error || !data) return respond({ error: 'Conversation not found' }, 404);
      return respond(data, 200);
    }

    // POST /conversations
    if (req.method === 'POST') {
      const body = await req.json();
      if (!body.project_id) return respond({ error: 'project_id is required' }, 400);

      const title = body.title?.trim() || `Research Session ${new Date().toLocaleDateString()}`;

      const { data, error } = await supabase
        .from('conversations')
        .insert({ project_id: body.project_id, user_id: userId, title, status: 'active' })
        .select()
        .single();

      if (error) return respond({ error: error.message }, 500);

      // Increment project conversation count
      await supabase.rpc('increment_project_conversations', { project_id: body.project_id });

      log.info('Conversation created', { conversation_id: data.id, user_id: userId });
      return respond(data, 201);
    }

    // DELETE /conversations/:id (soft delete → archive)
    if (req.method === 'DELETE' && conversationId) {
      const { error } = await supabase
        .from('conversations')
        .update({ status: 'archived', updated_at: new Date().toISOString() })
        .eq('id', conversationId)
        .eq('user_id', userId);

      if (error) return respond({ error: error.message }, 500);
      return respond({ archived: true }, 200);
    }

    return new Response('Method not allowed', { status: 405, headers: CORS });
  } catch (error) {
    log.error('Conversations function failed', error);
    return respond({ error: error instanceof Error ? error.message : 'Internal server error' }, 500);
  }
});