// ─── ScientistAI Chat Edge Function ──────────────────────────────────────
// Streams AI responses using Enter AI All (anthropic/claude-sonnet-4.5)
// via the anthropic_messages protocol.
//
// SSE output format (compatible with ChatService._parseSseChunk):
//   event: token
//   data: {"token": "..."}
//
//   event: done
//   data: {}
//
//   event: error
//   data: {"code": "...", "message": "..."}

import { createClient } from 'npm:@supabase/supabase-js@2';

// ─── Config ────────────────────────────────────────────────────────────────
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const AI_API_TOKEN = Deno.env.get('AI_API_TOKEN_4bc9c391c306')!;
const CHAT_MODEL = Deno.env.get('CHAT_MODEL') ?? 'anthropic/claude-sonnet-4.5';
const MAX_HISTORY = Number(Deno.env.get('MAX_HISTORY_MESSAGES') ?? '50');

// ─── CORS ──────────────────────────────────────────────────────────────────
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-session-id',
  'Access-Control-Max-Age': '86400',
};

// ─── System Prompt ─────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are ScientistAI, an expert AI Research Teammate.

You help researchers, engineers, and scientists:
- Understand complex technical problems
- Make and record architectural decisions
- Track bugs, fixes, and learnings
- Manage research tasks and milestones
- Build on knowledge from previous sessions

You have long-term memory. When the user asks about past decisions, bugs, or context,
draw from the pre-retrieved memories provided in this prompt (if any).

Always be precise, technical, and build upon what you know about this project.`;

// ─── SSE Helpers ───────────────────────────────────────────────────────────
const encoder = new TextEncoder();
const sseToken = (token: string): Uint8Array =>
  encoder.encode(`event: token\ndata: ${JSON.stringify({ token })}\n\n`);
const sseDone = (): Uint8Array =>
  encoder.encode(`event: done\ndata: {}\n\n`);
const sseErr = (code: string, message: string): Uint8Array =>
  encoder.encode(`event: error\ndata: ${JSON.stringify({ code, message })}\n\n`);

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
    const user = await res.json();
    return user.id ?? null;
  } catch {
    return null;
  }
}

// ─── Handler ───────────────────────────────────────────────────────────────
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  // Auth
  const userId = await getAuthUserId(req);
  if (!userId) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } }
    );
  }

  // Parse body
  let body: {
    message: string;
    conversation_id: string;
    project_id: string;
    retrieved_memories?: Array<{ text: string; memoryType: string }>;
  };
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ error: 'Invalid JSON body' }),
      { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } }
    );
  }

  if (!body.message?.trim() || !body.conversation_id || !body.project_id) {
    return new Response(
      JSON.stringify({ error: 'message, conversation_id, and project_id are required' }),
      { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } }
    );
  }

  // Fetch conversation history + project
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
  const [msgRes, projRes] = await Promise.all([
    supabase
      .from('messages')
      .select('role, content')
      .eq('conversation_id', body.conversation_id)
      .order('created_at', { ascending: true })
      .limit(MAX_HISTORY),
    supabase
      .from('projects')
      .select('hindsight_bank_id, name')
      .eq('id', body.project_id)
      .eq('user_id', userId)
      .single(),
  ]);

  if (msgRes.error) {
    console.error('DB error fetching messages:', msgRes.error.message);
    return new Response(
      JSON.stringify({ error: 'Failed to load conversation history' }),
      { status: 500, headers: { ...CORS, 'Content-Type': 'application/json' } }
    );
  }
  if (projRes.error || !projRes.data) {
    return new Response(
      JSON.stringify({ error: 'Project not found' }),
      { status: 404, headers: { ...CORS, 'Content-Type': 'application/json' } }
    );
  }

  // Build messages for Claude
  const conversationMessages = [
    ...(msgRes.data ?? []).map((m: { role: string; content: string }) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    })),
    { role: 'user' as const, content: body.message },
  ];

  // Inject pre-retrieved memories into system prompt
  const memContext =
    body.retrieved_memories && body.retrieved_memories.length > 0
      ? `\n\n## Pre-Retrieved Project Memories\nThe following memories were retrieved from this project's knowledge base. Use them to answer accurately:\n\n${body.retrieved_memories
          .map((m) => `[${m.memoryType.toUpperCase()}] ${m.text}`)
          .join('\n')}`
      : '';

  const sessionId = req.headers.get('X-Session-ID') ?? crypto.randomUUID();

  // Call Enter AI All — anthropic_messages protocol
  const aiRes = await fetch('https://api.enter.pro/code/api/v1/ai/messages', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${AI_API_TOKEN}`,
      'Content-Type': 'application/json',
      'X-Session-ID': sessionId,
    },
    body: JSON.stringify({
      model: CHAT_MODEL,
      system: SYSTEM_PROMPT + memContext,
      messages: conversationMessages,
      stream: true,
      max_tokens: 4096,
    }),
  });

  if (!aiRes.ok) {
    const text = await aiRes.text();
    let msg = `AI service error (${aiRes.status})`;
    try {
      const dm = text.match(/data: (.+)/)?.[1];
      if (dm) { const d = JSON.parse(dm); msg = d.error?.message ?? msg; }
    } catch { /* use default */ }
    const errStream = new ReadableStream({
      start(c) { c.enqueue(sseErr('ai_error', msg)); c.close(); },
    });
    return new Response(errStream, {
      status: 200,
      headers: { ...CORS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
    });
  }

  // Translate Anthropic Messages SSE → `event: token` format
  const readable = new ReadableStream({
    async start(controller) {
      const reader = aiRes.body!.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      let doneSent = false;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buf += decoder.decode(value, { stream: true });
          const lines = buf.split('\n');
          buf = lines.pop() ?? '';

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const raw = line.slice(6).trim();
            if (!raw || raw === '[DONE]') continue;

            try {
              const ev = JSON.parse(raw);

              if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta' && ev.delta.text) {
                controller.enqueue(sseToken(ev.delta.text));
              } else if (ev.type === 'message_stop') {
                controller.enqueue(sseDone());
                doneSent = true;
              } else if (ev.type === 'error') {
                controller.enqueue(sseErr(ev.error?.type ?? 'api_error', ev.error?.message ?? 'Unknown error'));
              }
            } catch { /* skip unparseable */ }
          }
        }

        // Flush remaining buffer
        if (buf) {
          const raw = buf.startsWith('data: ') ? buf.slice(6).trim() : '';
          if (raw && raw !== '[DONE]') {
            try {
              const ev = JSON.parse(raw);
              if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta' && ev.delta.text) {
                controller.enqueue(sseToken(ev.delta.text));
              }
            } catch { /* ignore */ }
          }
        }

        if (!doneSent) {
          controller.enqueue(sseDone());
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Stream error';
        controller.enqueue(sseErr('stream_error', msg));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      ...CORS,
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
});