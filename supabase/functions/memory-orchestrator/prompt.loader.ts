// ─── Prompt Loader ─────────────────────────────────────────────────────────
// Loads the memory_understanding.md file at cold start and caches it.
// All future calls return the cached string — no disk I/O after first load.
//
// File path is relative to the Edge Function's working directory.
// Deno sets the CWD to the function directory at serve time.

const PROMPT_PATH = './prompts/memory_understanding.md';

// Module-level cache
let cachedPrompt: string | null = null;

export class PromptLoadError extends Error {
  constructor(path: string, cause: unknown) {
    super(`Failed to load prompt file at "${path}": ${cause}`);
    this.name = 'PromptLoadError';
  }
}

/**
 * Loads and caches the memory understanding prompt.
 * Subsequent calls return the cached string immediately.
 * Throws PromptLoadError if the file cannot be read.
 */
export async function loadPrompt(): Promise<string> {
  if (cachedPrompt !== null) {
    return cachedPrompt;
  }

  try {
    cachedPrompt = await Deno.readTextFile(PROMPT_PATH);
    return cachedPrompt;
  } catch (cause) {
    throw new PromptLoadError(PROMPT_PATH, cause);
  }
}

/**
 * Clears the prompt cache.
 * Used in tests to force reload after modifying the file.
 */
export function clearPromptCache(): void {
  cachedPrompt = null;
}
