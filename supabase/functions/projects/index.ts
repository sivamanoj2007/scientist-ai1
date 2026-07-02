// @ts-nocheck
// ─── Projects Edge Function (Self-Contained) ──────────────────────────────
// Routes:
//   GET    /functions/v1/projects          → list user's projects
//   POST   /functions/v1/projects          → create project
//   GET    /functions/v1/projects/:id      → get project
//   PATCH  /functions/v1/projects/:id      → update project
//   DELETE /functions/v1/projects/:id      → archive project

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
  const projectId = lastSegment !== 'projects' ? lastSegment : null;

  try {
    // GET /projects
    if (req.method === 'GET' && !projectId) {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('user_id', userId)
        .neq('status', 'archived')
        .order('updated_at', { ascending: false });

      if (error) return respond({ error: error.message }, 500);
      return respond(data, 200);
    }

    // GET /projects/:id
    if (req.method === 'GET' && projectId) {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .eq('user_id', userId)
        .single();

      if (error || !data) return respond({ error: 'Project not found' }, 404);
      return respond(data, 200);
    }

    // POST /projects
    if (req.method === 'POST') {
      const body = await req.json();
      if (!body.name?.trim()) return respond({ error: 'name is required' }, 400);

      const bankId = `${userId}::${crypto.randomUUID()}`;

      const { data, error } = await supabase
        .from('projects')
        .insert({
          user_id: userId,
          name: body.name.trim(),
          description: body.description ?? null,
          tech_stack: body.tech_stack ?? [],
          status: 'active',
          hindsight_bank_id: bankId,
        })
        .select()
        .single();

      if (error) return respond({ error: error.message }, 500);

      log.info('Project created', { project_id: data.id, user_id: userId });
      return respond(data, 201);
    }

    // PATCH /projects/:id
    if (req.method === 'PATCH' && projectId) {
      const body = await req.json();
      const updates: Record<string, unknown> = {};

      if (body.name !== undefined) updates.name = body.name;
      if (body.description !== undefined) updates.description = body.description;
      if (body.tech_stack !== undefined) updates.tech_stack = body.tech_stack;
      if (body.status !== undefined) updates.status = body.status;
      updates.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from('projects')
        .update(updates)
        .eq('id', projectId)
        .eq('user_id', userId)
        .select()
        .single();

      if (error || !data) return respond({ error: 'Project not found' }, 404);
      return respond(data, 200);
    }

    // DELETE /projects/:id (soft delete → archive)
    if (req.method === 'DELETE' && projectId) {
      const { error } = await supabase
        .from('projects')
        .update({ status: 'archived', updated_at: new Date().toISOString() })
        .eq('id', projectId)
        .eq('user_id', userId);

      if (error) return respond({ error: error.message }, 500);
      return respond({ archived: true }, 200);
    }

    return new Response('Method not allowed', { status: 405, headers: CORS });
  } catch (error) {
    log.error('Projects function failed', error);
    return respond({ error: error instanceof Error ? error.message : 'Internal server error' }, 500);
  }
});