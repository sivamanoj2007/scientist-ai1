// ─── Project ───────────────────────────────────────────────────────────────
// A Project is the top-level container for research sessions.
// Hindsight bankId is derived from project_id + user_id.

export const PROJECT_STATUSES = ['active', 'paused', 'archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  tech_stack: string[];
  // Derived: `${user_id}::${id}` — used as Hindsight bankId
  hindsight_bank_id: string;
  conversation_count: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectCreate {
  name: string;
  description?: string;
  tech_stack?: string[];
}

export interface ProjectUpdate {
  name?: string;
  description?: string;
  tech_stack?: string[];
  status?: ProjectStatus;
}

// ─── User Profile ──────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
}
