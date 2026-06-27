-- ─── Migration 002: Projects ──────────────────────────────────────────────
-- A Project is the top-level research context.
-- Each project has a dedicated Hindsight memory bank (hindsight_bank_id).
-- AI memories are NEVER stored in this table — only application metadata.

CREATE TABLE IF NOT EXISTS public.projects (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name                TEXT NOT NULL,
  description         TEXT,
  status              TEXT NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active', 'paused', 'archived')),
  tech_stack          TEXT[] NOT NULL DEFAULT '{}',
  -- Identifies the Hindsight memory bank for this project.
  -- Format: '{user_id}::{project_uuid}' — never reused after project archival.
  hindsight_bank_id   TEXT NOT NULL UNIQUE,
  conversation_count  INTEGER NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Indexes ──────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_projects_user_id
  ON public.projects (user_id, status, updated_at DESC);

-- ─── RLS ──────────────────────────────────────────────────────────────────

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own projects"
  ON public.projects FOR ALL
  USING (auth.uid() = user_id);

-- ─── Triggers ─────────────────────────────────────────────────────────────

CREATE TRIGGER set_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─── Helper Functions ──────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.increment_project_conversations(project_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE public.projects
  SET conversation_count = conversation_count + 1,
      updated_at = NOW()
  WHERE id = project_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
