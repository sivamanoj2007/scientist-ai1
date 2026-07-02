import { getSupabaseClient, type Database, type SupabaseClient } from '@/lib/supabase';
import { DatabaseError, NotFoundError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import type { Conversation, ConversationCreate, ConversationWithMessages } from '@/types';

const logger = createLogger('ConversationRepository');

export class ConversationRepository {
  private get db(): SupabaseClient<Database> {
    return getSupabaseClient();
  }

  async findById(id: string, userId: string): Promise<Conversation> {
    const { data, error } = await this.db
      .from('conversations')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error) throw new DatabaseError(error.message, 'findById');
    if (!data) throw new NotFoundError('Conversation', id);

    return this.mapRow(data);
  }

  async findWithMessages(id: string, userId: string): Promise<ConversationWithMessages> {
    const { data, error } = await this.db
      .from('conversations')
      .select(`
        *,
        messages (
          id, conversation_id, role, content,
          token_count, memory_stored, hindsight_document_ids, created_at
        )
      `)
      .eq('id', id)
      .eq('user_id', userId)
      .order('created_at', { ascending: true, referencedTable: 'messages' })
      .single();

    if (error) throw new DatabaseError(error.message, 'findWithMessages');
    if (!data) throw new NotFoundError('Conversation', id);

    return {
      ...this.mapRow(data),
      messages: ((data as Record<string, unknown>).messages as Record<string, unknown>[] ?? []).map((m: Record<string, unknown>) => ({
        id: m.id as string,
        conversation_id: m.conversation_id as string,
        role: m.role as 'user' | 'assistant' | 'system',
        content: m.content as string,
        token_count: m.token_count as number | undefined,
        memory_stored: m.memory_stored as boolean,
        hindsight_document_ids: (m.hindsight_document_ids as string[]) ?? [],
        created_at: m.created_at as string,
      })),
    };
  }

  async findAllByProject(projectId: string, userId: string): Promise<Conversation[]> {
    const { data, error } = await this.db
      .from('conversations')
      .select('*')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('last_message_at', { ascending: false, nullsFirst: false });

    if (error) throw new DatabaseError(error.message, 'findAllByProject');
    return (data ?? []).map((row) => this.mapRow(row as Record<string, unknown>));
  }

  async create(userId: string, input: ConversationCreate): Promise<Conversation> {
    const title = input.title ?? `Session ${new Date().toLocaleDateString()}`;

    const payload: Database['public']['Tables']['conversations']['Insert'] = {
      project_id: input.project_id,
      user_id: userId,
      title,
      status: 'active',
    };

    const { data, error } = await this.db
      .from('conversations')
      .insert(payload)
      .select()
      .single();

    if (error) throw new DatabaseError(error.message, 'create');
    if (!data) throw new DatabaseError('Insert returned no data', 'create');

    logger.info('Conversation created', { conversation_id: (data as Record<string, unknown>).id, project_id: input.project_id });
    return this.mapRow(data);
  }

  async incrementMessageCount(id: string): Promise<void> {
    // The RPC function handles the increment + last_message_at + updated_at atomically.
    // Do NOT call this inside .update({}) — it must be called directly.
    const { error } = await this.db.rpc('increment_conversation_messages' as never, {
      conversation_id: id,
    } as never);

    if (error) {
      logger.warn('Failed to increment message count', { conversation_id: id, error: error.message });
    }
  }

  private mapRow(row: Record<string, unknown>): Conversation {
    return {
      id: row.id as string,
      project_id: row.project_id as string,
      user_id: row.user_id as string,
      title: row.title as string,
      status: row.status as Conversation['status'],
      message_count: row.message_count as number,
      created_at: row.created_at as string,
      updated_at: row.updated_at as string,
      last_message_at: row.last_message_at as string | null,
    };
  }
}
