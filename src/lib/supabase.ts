import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createLogger } from '@/lib/logger';

const logger = createLogger('SupabaseClient');

// Credentials are hardcoded from the Enter Cloud integration.
// These are publishable anon keys — safe to include in frontend code.
const SUPABASE_URL = "https://mzdiuvsfifbtysbkpyze.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im16ZGl1dnNmaWZidHlzYmtweXplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI0NzIzNzIsImV4cCI6MjA5ODA0ODM3Mn0.wPJPuBLNfmyWYLboSH2xRFzt_rEJpqj5wUWvMXA1-tA";

// ─── Database Schema Types ─────────────────────────────────────────────────

export interface Database {
  public: {
    Tables: {
      user_profiles: {
        Row: {
          id: string;
          email: string | null;
          display_name: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          display_name?: string;
          avatar_url?: string;
        };
        Update: {
          display_name?: string;
          avatar_url?: string;
          updated_at?: string;
        };
      };
      projects: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string | null;
          status: 'active' | 'paused' | 'archived';
          tech_stack: string[];
          hindsight_bank_id: string;
          conversation_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          name: string;
          description?: string;
          status?: 'active' | 'paused' | 'archived';
          tech_stack?: string[];
          hindsight_bank_id: string;
        };
        Update: {
          name?: string;
          description?: string;
          status?: 'active' | 'paused' | 'archived';
          tech_stack?: string[];
          conversation_count?: number;
          updated_at?: string;
        };
      };
      conversations: {
        Row: {
          id: string;
          project_id: string;
          user_id: string;
          title: string;
          status: 'active' | 'archived';
          message_count: number;
          created_at: string;
          updated_at: string;
          last_message_at: string | null;
        };
        Insert: {
          project_id: string;
          user_id: string;
          title?: string;
          status?: 'active' | 'archived';
        };
        Update: {
          title?: string;
          status?: 'active' | 'archived';
          message_count?: number;
          last_message_at?: string;
          updated_at?: string;
        };
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          role: 'user' | 'assistant' | 'system';
          content: string;
          token_count: number | null;
          memory_stored: boolean;
          hindsight_document_ids: string[];
          created_at: string;
        };
        Insert: {
          conversation_id: string;
          role: 'user' | 'assistant' | 'system';
          content: string;
          token_count?: number;
          memory_stored?: boolean;
          hindsight_document_ids?: string[];
        };
        Update: {
          memory_stored?: boolean;
          hindsight_document_ids?: string[];
        };
      };
    };
  };
}

// ─── Singleton Client ──────────────────────────────────────────────────────

let _client: SupabaseClient<Database> | null = null;

export function getSupabaseClient(): SupabaseClient<Database> {
  if (_client) return _client;

  _client = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      storage: localStorage,
      persistSession: true,
      autoRefreshToken: true,
    },
  });

  logger.info('Supabase client initialized');
  return _client;
}

export { SUPABASE_URL };

// Named export for convenience
export const supabase = getSupabaseClient();

