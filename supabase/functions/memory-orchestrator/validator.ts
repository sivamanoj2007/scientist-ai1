// ─── Memory Package Zod Schemas ───────────────────────────────────────────
// Validates the single-object JSON returned by the memory_understanding.md prompt.
//
// The LLM returns ONE package per turn:
//   {"action":"CREATE","memory_type":"Knowledge","content":"...","metadata":{...}}
//   {"action":"UPDATE","memory_type":"Task","content":"...","metadata":{...}}
//   {"action":"IGNORE"}
//
// Memory types are capitalized in the prompt ("Knowledge", "Bug", "Task", "State").
// Normalization to lowercase happens inside normalizePackage().
// Importance scale: high | medium | low  (no "critical")

import { z } from 'npm:zod@3';

// ─── Leaf Schemas ──────────────────────────────────────────────────────────

export const MemoryActionSchema = z.enum(['CREATE', 'UPDATE', 'IGNORE']);

// Accept both capitalized (prompt output) and lowercase (internal)
export const MemoryTypeSchema = z.enum([
  'Knowledge', 'Bug', 'Task', 'State',
  'knowledge', 'bug', 'task', 'state',
]);

export const ImportanceSchema = z.enum(['high', 'medium', 'low']);

export const TaskStatusSchema = z.enum([
  'pending', 'in_progress', 'completed', 'blocked',
  'TODO', 'In Progress', 'Completed', 'Blocked',
]);

// ─── Normalized types (used in the rest of the application) ───────────────

export type NormalizedMemoryType = 'knowledge' | 'bug' | 'task' | 'state';
export type NormalizedImportance = 'high' | 'medium' | 'low';
export type NormalizedStatus = 'pending' | 'in_progress' | 'completed' | 'blocked';

// ─── Metadata Schema ───────────────────────────────────────────────────────

export const MetadataSchema = z.object({
  subcategory: z.string().min(1).max(50).optional(),
  importance: ImportanceSchema.optional(),
  project: z.string().min(1).max(100).optional(),
  tags: z.array(z.string().min(1).max(40)).max(8).optional(),
  summary: z.string().max(200).optional(),
  status: TaskStatusSchema.optional(),
});

export type ValidatedMetadata = z.infer<typeof MetadataSchema>;

// ─── Raw LLM Package Schema ────────────────────────────────────────────────
// Permissive enough to accept what the LLM returns.
// Strict validation happens in normalizePackage().

export const RawLLMPackageSchema = z.object({
  action: MemoryActionSchema,
  memory_type: MemoryTypeSchema.optional(),
  content: z.string().max(4000).optional(),
  metadata: MetadataSchema.optional(),
  update_target_id: z.string().optional(),
});

export type RawLLMPackage = z.infer<typeof RawLLMPackageSchema>;

// ─── Validated Package ─────────────────────────────────────────────────────
// The canonical shape used inside the application after normalization.

export interface ValidatedMemoryPackage {
  action: 'CREATE' | 'UPDATE' | 'IGNORE';
  memory_type?: NormalizedMemoryType;
  content?: string;
  metadata?: {
    subcategory: string;
    importance: NormalizedImportance;
    project: string;
    tags: string[];
    summary?: string;
    status?: NormalizedStatus;
  };
  update_target_id?: string;
}

// ─── Validation Result ─────────────────────────────────────────────────────

export interface ValidationResult {
  success: boolean;
  package: ValidatedMemoryPackage;
  errors?: string[];
}

// ─── Validate LLM Response ─────────────────────────────────────────────────
// Entry point. Parses the raw unknown value from the LLM response.
// Always returns a result — never throws.

export function validateLLMResponse(raw: unknown): ValidationResult {
  const result = RawLLMPackageSchema.safeParse(raw);

  if (!result.success) {
    return {
      success: false,
      package: SAFE_IGNORE_PACKAGE,
      errors: result.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`),
    };
  }

  const normalized = normalizePackage(result.data);

  // Post-validation: CREATE/UPDATE must have content
  if (normalized.action !== 'IGNORE' && !normalized.content?.trim()) {
    return {
      success: false,
      package: SAFE_IGNORE_PACKAGE,
      errors: ['content is required for CREATE and UPDATE actions'],
    };
  }

  return { success: true, package: normalized };
}

// ─── Normalizer ────────────────────────────────────────────────────────────
// Converts the raw LLM output into the canonical application shape.

function normalizePackage(raw: RawLLMPackage): ValidatedMemoryPackage {
  if (raw.action === 'IGNORE') {
    return { action: 'IGNORE' };
  }

  const action = raw.action;
  const memory_type = normalizeMemoryType(raw.memory_type);
  const content = raw.content?.trim();

  const metadata = raw.metadata
    ? {
        subcategory: (raw.metadata.subcategory ?? 'general').toLowerCase().trim(),
        importance: (raw.metadata.importance ?? 'medium') as NormalizedImportance,
        project: (raw.metadata.project ?? 'unknown').trim(),
        tags: [
          ...new Set(
            (raw.metadata.tags ?? []).map((t) => t.toLowerCase().trim()).filter(Boolean)
          ),
        ],
        ...(raw.metadata.summary ? { summary: raw.metadata.summary.trim() } : {}),
        ...(raw.metadata.status ? { status: normalizeStatus(raw.metadata.status) } : {}),
      }
    : {
        subcategory: 'general',
        importance: 'medium' as NormalizedImportance,
        project: 'unknown',
        tags: [],
      };

  const pkg: ValidatedMemoryPackage = { action, memory_type, content, metadata };

  if (action === 'UPDATE' && raw.update_target_id) {
    pkg.update_target_id = raw.update_target_id;
  }

  return pkg;
}

// ─── Type Normalizers ──────────────────────────────────────────────────────

function normalizeMemoryType(raw: string | undefined): NormalizedMemoryType {
  if (!raw) return 'knowledge';
  const lower = raw.toLowerCase();
  if (lower === 'knowledge' || lower === 'bug' || lower === 'task' || lower === 'state') {
    return lower as NormalizedMemoryType;
  }
  return 'knowledge';
}

function normalizeStatus(raw: string): NormalizedStatus {
  const map: Record<string, NormalizedStatus> = {
    'todo': 'pending',
    'in progress': 'in_progress',
    'completed': 'completed',
    'blocked': 'blocked',
    'pending': 'pending',
    'in_progress': 'in_progress',
  };
  return map[raw.toLowerCase()] ?? 'pending';
}

// ─── Safe IGNORE Fallback ──────────────────────────────────────────────────
// Returned whenever any unrecoverable error occurs during processing.

export const SAFE_IGNORE_PACKAGE: ValidatedMemoryPackage = { action: 'IGNORE' };
