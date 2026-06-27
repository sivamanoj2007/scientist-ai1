// ─── Memory Orchestrator Edge Function (Self-Contained) ───────────────────
// Analyzes a conversation turn and produces ONE Memory Package.
// Uses Enter AI All (anthropic/claude-haiku-3.5) for classification.

import { z } from 'npm:zod@3';

// ─── Config ────────────────────────────────────────────────────────────────
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const AI_API_TOKEN = Deno.env.get('AI_API_TOKEN_4bc9c391c306')!;
const ORCHESTRATOR_MODEL = Deno.env.get('ORCHESTRATOR_MODEL') ?? 'anthropic/claude-haiku-3.5';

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

// ─── System Prompt (inlined from memory_understanding.md) ─────────────────
const MEMORY_PROMPT = `# ROLE

You are the Memory Orchestrator for ScientistAI.
You are NOT an AI assistant.
You NEVER answer the user's question.
Your ONLY responsibility is to analyze a conversation and decide whether any part of it should become persistent memory.
You do NOT store memories. You do NOT retrieve memories.
You ONLY produce structured Memory Packages.

---

# GOAL

Extract only information that will remain useful in future conversations.
Ignore temporary, casual, or conversational messages.
Think like an experienced software architect reviewing an engineering discussion.

---

# STEP 1 — Decide the Action

Choose exactly ONE action.

### IGNORE
Use IGNORE if the conversation contains: Greetings, Small talk, Thank you, Acknowledgements, One-time questions, Repeated information.

### CREATE
Choose CREATE if completely new long-term information appears: New architecture decision, New bug discovered, New task created, New research finding, New preference.

### UPDATE
Choose UPDATE if the conversation modifies an existing memory: Task completed, Bug fixed, Architecture changed.

Never create duplicate memories. Always prefer UPDATE when modifying existing knowledge.

---

# STEP 2 — Memory Type

Only these types exist:
- Knowledge: Architecture decisions, technical decisions, research findings, user preferences, important facts
- Bug: Bugs, root causes, fixes, failed attempts
- Task: TODO, In Progress, Completed, Blocked
- State: Current milestone, project status, active experiment, current workflow

---

# STEP 3 — Importance
Possible values: high | medium | low
Only assign HIGH when the information will significantly affect future conversations.

---

# STEP 4 — Metadata
Possible fields: subcategory, summary, tags, importance, status, project
Never invent unnecessary fields.

---

# OUTPUT

Return ONLY valid JSON. No markdown. No explanation. No code fences. No extra text.

CREATE Example:
{"action":"CREATE","memory_type":"Knowledge","content":"The backend architecture will use Fastify.","metadata":{"subcategory":"architecture","importance":"high","project":"ScientistAI","summary":"Fastify selected as backend framework.","tags":["backend","fastify"]}}

UPDATE Example:
{"action":"UPDATE","memory_type":"Task","content":"Deploy frontend","metadata":{"status":"completed","importance":"medium","summary":"Frontend deployment completed."}}

IGNORE Example:
{"action":"IGNORE"}

# FINAL RULES
Always prefer quality over quantity. Do not store every message. Keep memories concise.
Store only information that improves future reasoning. Return valid JSON only.`;

// ─── Zod Schemas ───────────────────────────────────────────────────────────
const MemoryActionSchema = z.enum(['CREATE', 'UPDATE', 'IGNORE']);
const MemoryTypeSchema = z.enum(['Knowledge', 'Bug', 'Task', 'State', 'knowledge', 'bug', 'task', 'state']);
const ImportanceSchema = z.enum(['high', 'medium', 'low']);
const TaskStatusSchema = z.enum(['pending', 'in_progress', 'completed', 'blocked', 'TODO', 'In Progress', 'Completed', 'Blocked']);

const RawPackageSchema = z.object({
  action: MemoryActionSchema,
  memory_type: MemoryTypeSchema.optional(),
  content: z.string().max(4000).optional(),
  metadata: z.object({
    subcategory: z.string().max(50).optional(),
    importance: ImportanceSchema.optional(),
    project: z.string().max(100).optional(),
    tags: z.array(z.string().max(40)).max(8).optional(),
    summary: z.string().max(200).optional(),
    status: TaskStatusSchema.optional(),
  }).optional(),
  update_target_id: z.string().optional(),
});

type NormalizedMemoryType = 'knowledge' | 'bug' | 'task' | 'state';
type NormalizedImportance = 'high' | 'medium' | 'low';
type NormalizedStatus = 'pending' | 'in_progress' | 'completed' | 'blocked';

interface MemoryPackage {
  action: 'CREATE' | 'UPDATE' | 'IGNORE';
  memory_type?: NormalizedMemoryType;
  content?: string;
  metadata?: { subcategory: string; importance: NormalizedImportance; project: string; tags: string[]; summary?: string; status?: NormalizedStatus; };
  update_target_id?: string;
}

const IGNORE_PACKAGE: MemoryPackage = { action: 'IGNORE' };

function normalizeMemoryType(raw?: string): NormalizedMemoryType {
  if (!raw) return 'knowledge';
  const lower = raw.toLowerCase();
  if (lower === 'knowledge' || lower === 'bug' || lower === 'task' || lower === 'state') return lower as NormalizedMemoryType;
  return 'knowledge';
}

function normalizeStatus(raw: string): NormalizedStatus {
  const map: Record<string, NormalizedStatus> = { 'todo': 'pending', 'in progress': 'in_progress', 'completed': 'completed', 'blocked': 'blocked', 'pending': 'pending', 'in_progress': 'in_progress' };
  return map[raw.toLowerCase()] ?? 'pending';
}

function validateLLMResponse(raw: unknown): { success: boolean; package: MemoryPackage } {
  const result = RawPackageSchema.safeParse(raw);
  if (!result.success) return { success: false, package: IGNORE_PACKAGE };

  const data = result.data;
  if (data.action === 'IGNORE') return { success: true, package: IGNORE_PACKAGE };
  if (!data.content?.trim()) return { success: false, package: IGNORE_PACKAGE };

  const metadata = data.metadata ? {
    subcategory: (data.metadata.subcategory ?? 'general').toLowerCase(),
    importance: (data.metadata.importance ?? 'medium') as NormalizedImportance,
    project: (data.metadata.project ?? 'unknown'),
    tags: [...new Set((data.metadata.tags ?? []).map((t) => t.toLowerCase()))],
    ...(data.metadata.summary ? { summary: data.metadata.summary } : {}),
    ...(data.metadata.status ? { status: normalizeStatus(data.metadata.status) } : {}),
  } : { subcategory: 'general', importance: 'medium' as NormalizedImportance, project: 'unknown', tags: [] };

  return {
    success: true,
    package: {
      action: data.action,
      memory_type: normalizeMemoryType(data.memory_type),
      content: data.content,
      metadata,
      ...(data.action === 'UPDATE' && data.update_target_id ? { update_target_id: data.update_target_id } : {}),
    },
  };
}

// ─── LLM Call via Enter AI All ─────────────────────────────────────────────
async function callLLM(userContent: string, sessionId: string): Promise<string> {
  const response = await fetch('https://api.enter.pro/code/api/v1/ai/messages', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${AI_API_TOKEN}`,
      'Content-Type': 'application/json',
      'X-Session-ID': sessionId,
    },
    body: JSON.stringify({
      model: ORCHESTRATOR_MODEL,
      system: MEMORY_PROMPT,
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

// ─── Orchestrator Logic ────────────────────────────────────────────────────
const MAX_CONTEXT_MESSAGES = 10;
const MAX_CONTEXT_CHARS = 6000;
const MAX_CONTENT_CHARS = 2000;

interface OrchestratorInput {
  conversation_id: string;
  project: { id: string; name: string };
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  latest_assistant_message: string;
}

function shouldStore(messages: OrchestratorInput['messages'], latestAssistant: string): boolean {
  if (!latestAssistant?.trim() || latestAssistant.trim().length < 15) return false;
  if (latestAssistant.trim().split(/\s+/).length < 5) return false;

  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const greetings = [
    /^(hi|hello|hey|good morning|good evening)[!.,]?$/i,
    /^(bye|goodbye|thanks|thank you|thx)[!.,]?$/i,
    /^(ok|okay|sure|got it|sounds good)[!.,]?$/i,
    /^(yes|no|yep|nope|yeah|nah)[!.,]?$/i,
  ];
  return !greetings.some((p) => p.test(lastUserMessage.trim()));
}

function buildContext(input: OrchestratorInput): string {
  const recent = input.messages.slice(-MAX_CONTEXT_MESSAGES).filter((m) => m.role !== 'system');
  let ctx = recent.map((m) => `[${m.role.toUpperCase()}]: ${m.content}`).join('\n\n');
  if (ctx.length > MAX_CONTEXT_CHARS) ctx = ctx.slice(-MAX_CONTEXT_CHARS);

  const latest = input.latest_assistant_message.length > MAX_CONTENT_CHARS
    ? input.latest_assistant_message.slice(0, MAX_CONTENT_CHARS) + '...'
    : input.latest_assistant_message;

  return [`Project: ${input.project.name}`, '', `Conversation (last ${MAX_CONTEXT_MESSAGES} messages):`, ctx, '', 'Latest assistant response:', latest].join('\n');
}

function parseJSON(text: string): { ok: true; value: unknown } | { ok: false } {
  const cleaned = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
  try { return { ok: true, value: JSON.parse(cleaned) }; } catch { /* fall through */ }
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (match) { try { return { ok: true, value: JSON.parse(match[0]) }; } catch { /* fall through */ } }
  return { ok: false };
}

async function analyzeConversation(input: OrchestratorInput, sessionId: string) {
  const startTime = performance.now();
  const ms = () => Math.round(performance.now() - startTime);

  if (!shouldStore(input.messages, input.latest_assistant_message)) {
    return { package: IGNORE_PACKAGE, action_taken: 'ignored', processing_time_ms: ms() };
  }

  let rawText: string;
  try {
    rawText = await callLLM(buildContext(input), sessionId);
  } catch (err) {
    console.error('LLM call failed:', err);
    return { package: IGNORE_PACKAGE, action_taken: 'error', processing_time_ms: ms(), error: 'llm_call_failed' };
  }

  const parsed = parseJSON(rawText);
  if (!parsed.ok) {
    console.warn('LLM returned non-JSON:', rawText.slice(0, 200));
    return { package: IGNORE_PACKAGE, action_taken: 'error', processing_time_ms: ms(), error: 'json_parse_failed' };
  }

  const validation = validateLLMResponse(parsed.value);
  if (!validation.success) {
    return { package: IGNORE_PACKAGE, action_taken: 'error', processing_time_ms: ms(), error: 'schema_validation_failed' };
  }

  const pkg = validation.package;
  // Enrich project name
  if (pkg.metadata && pkg.metadata.project === 'unknown') {
    pkg.metadata.project = input.project.name;
  }

  const actionTaken = pkg.action === 'IGNORE' ? 'ignored' : 'stored';
  console.log(`[memory-orchestrator] action=${pkg.action} type=${pkg.memory_type} ms=${ms()}`);
  return { package: pkg, action_taken: actionTaken, processing_time_ms: ms() };
}

// ─── Request Validation ────────────────────────────────────────────────────
interface RequestBody {
  conversation_id: string;
  project: { id: string; name: string };
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  latest_assistant_message: string;
}

function validateBody(body: unknown): { ok: true; data: RequestBody } | { ok: false; message: string } {
  if (!body || typeof body !== 'object') return { ok: false, message: 'Body must be a JSON object' };
  const b = body as Record<string, unknown>;
  if (!b.conversation_id || typeof b.conversation_id !== 'string') return { ok: false, message: 'conversation_id is required' };
  if (!b.project || typeof b.project !== 'object') return { ok: false, message: 'project is required' };
  const p = b.project as Record<string, unknown>;
  if (!p.id || typeof p.id !== 'string') return { ok: false, message: 'project.id is required' };
  if (!p.name || typeof p.name !== 'string') return { ok: false, message: 'project.name is required' };
  if (!Array.isArray(b.messages)) return { ok: false, message: 'messages must be an array' };
  if (!b.latest_assistant_message || typeof b.latest_assistant_message !== 'string') return { ok: false, message: 'latest_assistant_message is required' };
  return { ok: true, data: b as RequestBody };
}

// ─── Handler ───────────────────────────────────────────────────────────────
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: CORS });

  const userId = await getAuthUserId(req);
  if (!userId) return respond({ error: 'Unauthorized' }, 401);

  let rawBody: unknown;
  try { rawBody = await req.json(); }
  catch { return respond({ error: 'Invalid JSON body' }, 400); }

  const validation = validateBody(rawBody);
  if (!validation.ok) return respond({ error: validation.message }, 400);

  const body = validation.data;
  const sessionId = req.headers.get('X-Session-ID') ?? crypto.randomUUID();

  try {
    const result = await analyzeConversation({
      conversation_id: body.conversation_id,
      project: body.project,
      messages: body.messages,
      latest_assistant_message: body.latest_assistant_message,
    }, sessionId);
    return respond(result, 200);
  } catch (error) {
    console.error('Orchestrator failed unexpectedly:', error);
    return respond({ package: IGNORE_PACKAGE, action_taken: 'error', processing_time_ms: 0, error: 'internal_error' }, 200);
  }
});