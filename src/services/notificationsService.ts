import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';

export interface NotificationActor {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  referenceUrl: string | null;
  isRead: boolean;
  createdAt: string;
  actor: NotificationActor | null;
}

export interface NotificationCounts {
  unreadNotifications: number;
  unreadMessages: number;
}

/** Notification types produced for direct and group messages. */
export const MESSAGE_NOTIFICATION_TYPES = ['message', 'message_request'];

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  reference_url: string | null;
  is_read: boolean;
  created_at: string;
  actor:
    | { id: string; display_name: string | null; avatar_url: string | null }
    | { id: string; display_name: string | null; avatar_url: string | null }[]
    | null;
}

export function messageNotificationUrl(conversationId: string): string {
  return `/messages?conversation=${conversationId}`;
}

function mapNotification(row: NotificationRow): AppNotification {
  const actor = Array.isArray(row.actor) ? row.actor[0] : row.actor;
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    referenceUrl: row.reference_url,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
    actor: actor
      ? {
          id: actor.id,
          displayName: actor.display_name || 'Member',
          avatarUrl: actor.avatar_url ?? null,
        }
      : null,
  };
}

export async function fetchNotifications(
  userId: string | null | undefined,
  limit = 50,
): Promise<AppNotification[]> {
  if (!isSupabaseConfigured || !supabase || !userId) return [];

  const { data, error } = await supabase
    .from('notifications')
    .select(
      'id, type, title, reference_url, is_read, created_at, actor:profiles!notifications_actor_id_fkey(id, display_name, avatar_url)',
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    if (isSchemaMissingError(error)) return [];
    throw error;
  }

  return ((data ?? []) as NotificationRow[]).map(mapNotification);
}

export async function fetchNotificationCounts(
  userId: string | null | undefined,
): Promise<NotificationCounts> {
  if (!isSupabaseConfigured || !supabase || !userId) {
    return { unreadNotifications: 0, unreadMessages: 0 };
  }

  const [notificationsRes, messagesRes] = await Promise.all([
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false),
    supabase.rpc('get_unread_message_count'),
  ]);

  const unreadNotifications =
    notificationsRes.error && !isSchemaMissingError(notificationsRes.error)
      ? 0
      : notificationsRes.count ?? 0;

  const unreadMessages =
    !messagesRes.error && typeof messagesRes.data === 'number' ? messagesRes.data : 0;

  return { unreadNotifications, unreadMessages };
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('is_read', false);
  if (error && !isSchemaMissingError(error)) throw error;
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  if (error && !isSchemaMissingError(error)) throw error;
}

/** Records that the viewer has read a conversation up to now. */
export async function markConversationRead(
  conversationId: string,
  userId: string,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || conversationId.startsWith('preview-')) return;
  const { error } = await supabase
    .from('conversation_participants')
    .update({ last_read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);
  if (error && !isSchemaMissingError(error)) throw error;
}

/** Clears the message notifications that belong to an opened conversation. */
export async function markConversationNotificationsRead(
  userId: string,
  conversationId: string,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false)
    .in('type', MESSAGE_NOTIFICATION_TYPES)
    .eq('reference_url', messageNotificationUrl(conversationId));
  if (error && !isSchemaMissingError(error)) throw error;
}

export function subscribeNotifications(
  userId: string,
  onChange: () => void,
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const client = supabase;

  const channel = client
    .channel(`notifications-${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      () => onChange(),
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
