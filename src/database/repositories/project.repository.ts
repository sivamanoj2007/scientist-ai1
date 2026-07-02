import { getSupabaseClient, type Database, type SupabaseClient } from '@/lib/supabase';
import { DatabaseError, NotFoundError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import type { Project, ProjectCreate, ProjectUpdate } from '@/types';

const logger = createLogger('ProjectRepository');

// ─── Project Repository ────────────────────────────────────────────────────
// Handles all PostgreSQL operations for the projects table.
// Business logic belongs in ProjectService, not here.

export class ProjectRepository {
  private get db(): SupabaseClient<Database> {
    return getSupabaseClient();
  }

  async findById(id: string, userId: string): Promise<Project> {
    const { data, error } = await this.db
      .from('projects')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error) throw new DatabaseError(error.message, 'findById');
    if (!data) throw new NotFoundError('Project', id);

    return this.mapRow(data);
  }

  async findAllByUser(userId: string): Promise<Project[]> {
    const { data, error } = await this.db
      .from('projects')
      .select('*')
      .eq('user_id', userId)
      .neq('status', 'archived')
      .order('updated_at', { ascending: false });

    if (error) throw new DatabaseError(error.message, 'findAllByUser');
    return (data ?? []).map((row) => this.mapRow(row as Record<string, unknown>));
  }

  async create(userId: string, input: ProjectCreate): Promise<Project> {
    const bankId = `${userId}::${crypto.randomUUID()}`;

    const payload: Database['public']['Tables']['projects']['Insert'] = {
      user_id: userId,
      name: input.name,
      description: input.description ?? null,
      tech_stack: input.tech_stack ?? [],
      status: 'active',
      hindsight_bank_id: bankId,
    };

    const { data, error } = await this.db
      .from('projects')
      .insert(payload)
      .select()
      .single();

    if (error) throw new DatabaseError(error.message, 'create');
    if (!data) throw new DatabaseError('Insert returned no data', 'create');

    logger.info('Project created', { project_id: (data as Record<string, unknown>).id, user_id: userId });
    return this.mapRow(data);
  }

  async update(id: string, userId: string, input: ProjectUpdate): Promise<Project> {
    const payload: Database['public']['Tables']['projects']['Update'] = {
      ...input,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.db
      .from('projects')
      .update(payload)
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) throw new DatabaseError(error.message, 'update');
    if (!data) throw new NotFoundError('Project', id);

    logger.info('Project updated', { project_id: id });
    return this.mapRow(data);
  }

  async incrementConversationCount(id: string): Promise<void> {
    const { error } = await this.db.rpc('increment_project_conversations' as never, {
      project_id: id,
    } as never);
    if (error) {
      logger.warn('Failed to increment conversation count', { project_id: id, error: error.message });
    }
  }

  private mapRow(row: Record<string, unknown>): Project {
    return {
      id: row.id as string,
      user_id: row.user_id as string,
      name: row.name as string,
      description: row.description as string | null,
      status: row.status as Project['status'],
      tech_stack: (row.tech_stack as string[]) ?? [],
      hindsight_bank_id: row.hindsight_bank_id as string,
      conversation_count: row.conversation_count as number,
      created_at: row.created_at as string,
      updated_at: row.updated_at as string,
    };
  }
}
