// @ts-nocheck
// ─── ScientistAI Chat Edge Function ──────────────────────────────────────
// Streams AI responses using Google Gemini 2.5 Flash.
// Preserves the existing React → ChatService → Supabase Edge Function → SSE flow.

import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
const CHAT_MODEL = 'gemini-2.5-flash';
const MAX_HISTORY = Number(Deno.env.get('MAX_HISTORY_MESSAGES') ?? '50');

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !GEMINI_API_KEY) {
  throw new Error('Missing required environment variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or GEMINI_API_KEY');
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-session-id',
  'Access-Control-Max-Age': '86400',
};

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

const encoder = new TextEncoder();
const sseToken = (token: string) => encoder.encode(`event: token\ndata: ${JSON.stringify({ token })}\n\n`);
const sseDone = () => encoder.encode('event: done\ndata: {}\n\n');
const sseErr = (code: string, message: string) =>
  encoder.encode(`event: error\ndata: ${JSON.stringify({ code, message })}\n\n`);

async function getAuthUserId(req: Request): Promise<string | null> {
  const auth = req.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  const token = auth.slice(7);

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_SERVICE_KEY,
      },
    });

    if (!res.ok) return null;
    const user = await res.json();
    return typeof user?.id === 'string' ? user.id : null;
  } catch {
    return null;
  }
}

function extractText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    return value.map(extractText).filter(Boolean).join('');
  }
  if (typeof value !== 'object' || value === null) return '';

  const obj = value as Record<string, unknown>;

  if (typeof obj.text === 'string') return obj.text;
  if (typeof obj.content === 'string') return obj.content;
  if (typeof obj.message === 'string') return obj.message;
  if (typeof obj.output === 'string') return obj.output;
  if (typeof obj.caption === 'string') return obj.caption;

  for (const key of ['delta', 'response', 'candidates', 'content', 'output', 'message', 'responses']) {
    if (key in obj) {
      const extracted = extractText(obj[key]);
      if (extracted) return extracted;
    }
  }

  return Object.values(obj).map(extractText).filter(Boolean).join('');
}

function extractGeminiText(response: unknown): string {
  if (typeof response !== 'object' || response === null) return '';
  const resp = response as Record<string, unknown>;
  const fragments: string[] = [];

  if (Array.isArray(resp.content)) {
    for (const block of resp.content) {
      if (typeof block !== 'object' || block === null) continue;
      const blockObj = block as Record<string, unknown>;
      if (typeof blockObj.text === 'string') {
        fragments.push(blockObj.text);
      }
    }
  }

  return fragments.join('');
}

function createPromptText(
  systemPrompt: string,
  memoryContext: string,
  history: Array<{ role: string; content: string }>,
  currentMessage: string
): string {
  const historyLines = history
    .map((message) => {
      if (message.role === 'assistant') return `Assistant: ${message.content}`;
      return `User: ${message.content}`;
    })
    .join('\n');

  const historySection = historyLines ? `\n\nConversation history:\n${historyLines}` : '';

  return `${systemPrompt}${memoryContext}${historySection}\n\nUser: ${currentMessage}\nAssistant:`;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  const userId = await getAuthUserId(req);
  if (!userId) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }

  const body = payload as {
    message?: string;
    conversation_id?: string;
    project_id?: string;
    retrieved_memories?: Array<{ text: string; memoryType: string }>;
  };

  if (!body.message?.trim() || !body.conversation_id || !body.project_id) {
    return new Response(
      JSON.stringify({ error: 'message, conversation_id, and project_id are required' }),
      {
        status: 400,
        headers: { ...CORS, 'Content-Type': 'application/json' },
      }
    );
  }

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
    return new Response(JSON.stringify({ error: 'Failed to load conversation history' }), {
      status: 500,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }

  if (projRes.error || !projRes.data) {
    return new Response(JSON.stringify({ error: 'Project not found' }), {
      status: 404,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }

  const memoryContext =
    body.retrieved_memories && body.retrieved_memories.length > 0
      ? `\n\n## Pre-Retrieved Project Memories\nThe following memories were retrieved from this project's knowledge base. Use them to answer accurately:\n\n${body.retrieved_memories
          .map((memory) => `[${memory.memoryType.toUpperCase()}] ${memory.text}`)
          .join('\n')}`
      : '';

  const conversationMessages = (msgRes.data ?? []) as Array<{ role: string; content: string }>;
  const promptText = createPromptText(SYSTEM_PROMPT, memoryContext, conversationMessages, body.message.trim());

  const aiRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${CHAT_MODEL}:streamingGenerateContent`,
    {
      method: 'POST',
      headers: {
        'x-goog-api-key': GEMINI_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: promptText,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          topP: 0.95,
          maxOutputTokens: 1024,
        },
      }),
    }
  );

  if (!aiRes.ok) {
    const text = await aiRes.text();
    let message = `Gemini API error (${aiRes.status})`;
    try {
      const data = JSON.parse(text);
      if (typeof data.error?.message === 'string') {
        message = data.error.message;
      }
    } catch {
      // ignore parse failures
    }

    const errStream = new ReadableStream({
      start(controller) {
        controller.enqueue(sseErr('ai_api_error', message));
        controller.close();
      },
    });

    return new Response(errStream, {
      status: 200,
      headers: {
        ...CORS,
        'Content-Type': 'text/event-stream;charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const reader = aiRes.body?.getReader();
      if (!reader) {
        controller.enqueue(sseErr('stream_error', 'Gemini response stream is missing')); 
        controller.close();
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let doneSent = false;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const payload = trimmed.slice(5).trim();
            if (!payload) continue;
            if (payload === '[DONE]') {
              controller.enqueue(sseDone());
              doneSent = true;
              continue;
            }

            try {
              const event = JSON.parse(payload);

              if (event?.error) {
                controller.enqueue(
                  sseErr('ai_error',
                    typeof event.error.message === 'string'
                      ? event.error.message
                      : 'Gemini returned an error')
                );
                controller.close();
                return;
              }

              const text = extractGeminiText(event.response);
              if (text) {
                controller.enqueue(sseToken(text));
              }

              if (
                event?.eventType === 'RESPONSE_COMPLETED' ||
                event?.eventType === 'RESPONSE_COMPLETE'
              ) {
                controller.enqueue(sseDone());
                doneSent = true;
              }
            } catch {
              // Ignore invalid JSON inside the event stream.
            }
          }
        }

        if (buffer) {
          const trimmed = buffer.trim();
          if (trimmed.startsWith('data:')) {
            const payload = trimmed.slice(5).trim();
            if (payload && payload !== '[DONE]') {
              try {
                const event = JSON.parse(payload);
                const text = extractGeminiText(event.response);
                if (text) controller.enqueue(sseToken(text));
                if (
                  event?.eventType === 'RESPONSE_COMPLETED' ||
                  event?.eventType === 'RESPONSE_COMPLETE'
                ) {
                  controller.enqueue(sseDone());
                  doneSent = true;
                }
              } catch {
                // ignore invalid final chunk
              }
            }
          }
        }

        if (!doneSent) {
          controller.enqueue(sseDone());
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Stream read error';
        controller.enqueue(sseErr('stream_error', message));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      ...CORS,
      'Content-Type': 'text/event-stream;charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
});
