// ─── Application Configuration ────────────────────────────────────────────
// Single source of truth for all environment variables.
// Validates at import time — missing required vars throw immediately.

interface AppConfig {
  supabase: {
    url: string;
    anon_key: string;
  };
  hindsight: {
    api_url: string;
  };
  api: {
    base_url: string;
    timeout_ms: number;
  };
  app: {
    name: string;
    version: string;
    environment: 'development' | 'staging' | 'production';
    debug: boolean;
  };
  memory: {
    retain_async: boolean;
    recall_budget: 'low' | 'mid' | 'high';
    reflect_budget: 'low' | 'mid' | 'high';
    app_tags: string[];
  };
}

function getRequiredEnv(key: string): string {
  const value = (import.meta.env as Record<string, string>)[key];
  if (!value) {
    throw new Error(
      `[ScientistAI Config] Required environment variable "${key}" is not set.`
    );
  }
  return value;
}

function getOptionalEnv(key: string, fallback: string): string {
  return (import.meta.env as Record<string, string>)[key] ?? fallback;
}

function createConfig(): AppConfig {
  const environment = getOptionalEnv(
    'VITE_APP_ENV',
    'development'
  ) as AppConfig['app']['environment'];

  const supabaseUrl = getRequiredEnv('VITE_SUPABASE_URL');

  return {
    supabase: {
      url: supabaseUrl,
      anon_key: getRequiredEnv('VITE_SUPABASE_ANON_KEY'),
    },
    hindsight: {
      // Optional — memory storage is disabled when not configured
      api_url: getOptionalEnv('VITE_HINDSIGHT_API_URL', ''),
    },
    api: {
      // Auto-derived from Supabase URL — no separate env var needed
      base_url: getOptionalEnv('VITE_API_BASE_URL', `${supabaseUrl}/functions/v1`),
      timeout_ms: parseInt(getOptionalEnv('VITE_API_TIMEOUT_MS', '30000'), 10),
    },
    app: {
      name: 'ScientistAI',
      version: getOptionalEnv('VITE_APP_VERSION', '1.0.0'),
      environment,
      debug: getOptionalEnv('VITE_DEBUG', 'false') === 'true',
    },
    memory: {
      retain_async: getOptionalEnv('VITE_HINDSIGHT_RETAIN_ASYNC', 'true') === 'true',
      recall_budget: getOptionalEnv('VITE_HINDSIGHT_RECALL_BUDGET', 'high') as 'low' | 'mid' | 'high',
      reflect_budget: getOptionalEnv('VITE_HINDSIGHT_REFLECT_BUDGET', 'mid') as 'low' | 'mid' | 'high',
      app_tags: ['app:scientistai', `env:${environment}`],
    },
  };
}

// Lazily initialize so tests can set env vars before first access.
let _config: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (!_config) {
    _config = createConfig();
  }
  return _config;
}

/**
 * Returns config or null if required env vars are missing.
 * Used by bootstrap to detect demo mode gracefully.
 */
export function tryGetConfig(): AppConfig | null {
  try {
    return getConfig();
  } catch {
    return null;
  }
}

// Reset for testing purposes
export function resetConfig(): void {
  _config = null;
}
