/// <reference types="vite/client" />

interface ImportMetaEnv {
  // ─── Enter Analytics ──────────────────────────────────────────────────────
  readonly VITE_ENTER_ANALYTICS_ENABLED?: string;
  readonly VITE_ENTER_ANALYTICS_TOKEN?: string;
  readonly VITE_ENTER_PROJECT_ID?: string;
  readonly VITE_ENTER_ANALYTICS_ENDPOINT?: string;
  readonly VITE_ENTER_ANALYTICS_DEFINITIONS_ENDPOINT?: string;
  readonly VITE_ENTER_ANALYTICS_DEBUG?: string;

  // ─── Supabase ─────────────────────────────────────────────────────────────
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;

  // ─── Hindsight Memory ─────────────────────────────────────────────────────
  readonly VITE_HINDSIGHT_API_URL: string;
  readonly VITE_HINDSIGHT_RETAIN_ASYNC?: string;      // default: 'true'
  readonly VITE_HINDSIGHT_RECALL_BUDGET?: string;     // 'low' | 'mid' | 'high', default: 'high'
  readonly VITE_HINDSIGHT_REFLECT_BUDGET?: string;    // 'low' | 'mid' | 'high', default: 'mid'

  // ─── API ──────────────────────────────────────────────────────────────────
  readonly VITE_API_BASE_URL: string;
  readonly VITE_API_TIMEOUT_MS?: string;              // default: '30000'

  // ─── Application ──────────────────────────────────────────────────────────
  readonly VITE_APP_ENV?: 'development' | 'staging' | 'production';
  readonly VITE_APP_VERSION?: string;
  readonly VITE_DEBUG?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
