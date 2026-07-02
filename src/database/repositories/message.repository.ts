import { getSupabaseClient, type Database, type SupabaseClient } from '@/lib/supabase';
import { DatabaseError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import type { Message, MessageCreate } from '@/types';

const logger = createLogger('MessageRepository');

export class MessageRepository {
  private get db(): SupabaseClient<Database> {
    return getSupabaseClient();
  }

  async findByConversation(conversationId: string): Promise<Message[]> {
    const { data, error } = await this.db
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) throw new DatabaseError(error.message, 'findByConversation');
    return (data ?? []).map((row) => this.mapRow(row as Record<string, unknown>));
  }

  async create(input: MessageCreate): Promise<Message> {
    const payload: Database['public']['Tables']['messages']['Insert'] = {
      conversation_id: input.conversation_id,
      role: input.role,
      content: input.content,
      token_count: input.token_count ?? null,
      memory_stored: input.memory_stored ?? false,
      hindsight_document_ids: input.hindsight_document_ids ?? [],
    };

    const { data, error } = await this.db
      .from('messages')
      .insert(payload)
      .select()
      .single();

    if (error) throw new DatabaseError(error.message, 'create');
    if (!data) throw new DatabaseError('Insert returned no data', 'create');

    logger.debug('Message persisted', {
      message_id: (data as Record<string, unknown>).id,
      role: (data as Record<string, unknown>).role,
      memory_stored: (data as Record<string, unknown>).memory_stored,
    });

    return this.mapRow(data);
  }

  async updateMemoryStatus(
    id: string,
    memoryStored: boolean,
    hindsightDocumentIds: string[]
  ): Promise<void> {
    const payload: Database['public']['Tables']['messages']['Update'] = {
      memory_stored: memoryStored,
      hindsight_document_ids: hindsightDocumentIds,
    };

    const { error } = await this.db
      .from('messages')
      .update(payload)
      .eq('id', id);

    if (error) {
      logger.warn('Failed to update message memory status', { message_id: id });
      throw new DatabaseError(error.message, 'updateMemoryStatus');
    }
  }

  private mapRow(row: Record<string, unknown>): Message {
    return {
      id: row.id as string,
      conversation_id: row.conversation_id as string,
      role: row.role as Message['role'],
      content: row.content as string,
      token_count: row.token_count as number | undefined,
      memory_stored: row.memory_stored as boolean,
      hindsight_document_ids: (row.hindsight_document_ids as string[]) ?? [],
      created_at: row.created_at as string,
    };
  }
}
