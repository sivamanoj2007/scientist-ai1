-- ─── Migration 003: Conversations ────────────────────────────────────────
-- A Conversation is a research session within a Project.
-- Conversation history is stored here for context window management.
-- AI memories derived from conversations live in Hindsight, NOT here.

CREATE TABLE IF NOT EXISTS public.conversations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id      UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title           TEXT NOT NULL DEFAULT 'New Research Session',
  status          TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'archived')),
  message_count   INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_message_at TIMESTAMPTZ
);

-- ─── Indexes ──────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_conversations_project
  ON public.conversations (project_id, user_id, status, last_message_at DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_conversations_user
  ON public.conversations (user_id, updated_at DESC);

-- ─── RLS ──────────────────────────────────────────────────────────────────

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own conversations"
  ON public.conversations FOR ALL
  USING (auth.uid() = user_id);

-- ─── Triggers ─────────────────────────────────────────────────────────────

CREATE TRIGGER set_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─── Helper Functions ─────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.increment_conversation_messages(conversation_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE public.conversations
  SET message_count = message_count + 1,
      last_message_at = NOW(),
      updated_at = NOW()
  WHERE id = conversation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
