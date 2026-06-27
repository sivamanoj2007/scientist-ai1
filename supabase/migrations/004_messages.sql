-- ─── Migration 004: Messages ──────────────────────────────────────────────
-- Stores the conversation message history.
-- This is APPLICATION DATA — not AI memory.
-- AI memories extracted from these messages live in Hindsight.
--
-- The hindsight_document_ids column links messages to the Hindsight
-- documents that were created as a result of processing that turn.

CREATE TABLE IF NOT EXISTS public.messages (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id         UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  role                    TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content                 TEXT NOT NULL,
  -- Approximate token count for cost tracking
  token_count             INTEGER,
  -- Whether the Memory Orchestrator extracted memories from this turn
  memory_stored           BOOLEAN NOT NULL DEFAULT FALSE,
  -- IDs of Hindsight documents created from this message
  -- Empty array if memory_stored = FALSE
  hindsight_document_ids  TEXT[] NOT NULL DEFAULT '{}',
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Indexes ──────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_messages_conversation
  ON public.messages (conversation_id, created_at ASC);

-- ─── RLS ──────────────────────────────────────────────────────────────────

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Users can access messages in their own conversations
CREATE POLICY "Users can view their own messages"
  ON public.messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert their own messages"
  ON public.messages FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own messages"
  ON public.messages FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND c.user_id = auth.uid()
    )
  );
