import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
import { COMMUNITY_CHANNELS } from './communitiesService';

export interface CommunityChatroom {
  id: string;
  name: string;
}

const STORAGE_PREFIX = 'techtotsgen:chatrooms:';

export const DEFAULT_COMMUNITY_CHATROOMS: CommunityChatroom[] = COMMUNITY_CHANNELS.map(
  (name) => ({ id: name, name }),
);

export function slugifyChatroomName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function normalize(rows: unknown): CommunityChatroom[] {
  if (!Array.isArray(rows)) return [];
  const seen = new Set<string>();
  const rooms: CommunityChatroom[] = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const record = row as { id?: unknown; name?: unknown };
    const name = typeof record.name === 'string' ? record.name.trim() : '';
    if (!name) continue;
    const id =
      typeof record.id === 'string' && record.id ? record.id : slugifyChatroomName(name);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    rooms.push({ id, name });
  }
  return rooms;
}

function readLocal(communityId: string): CommunityChatroom[] {
  if (typeof window === 'undefined') return [...DEFAULT_COMMUNITY_CHATROOMS];
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${communityId}`);
    if (!raw) return [...DEFAULT_COMMUNITY_CHATROOMS];
    const rooms = normalize(JSON.parse(raw));
    return rooms.length > 0 ? rooms : [...DEFAULT_COMMUNITY_CHATROOMS];
  } catch {
    return [...DEFAULT_COMMUNITY_CHATROOMS];
  }
}

function writeLocal(communityId: string, rooms: CommunityChatroom[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${communityId}`, JSON.stringify(rooms));
  } catch {
    // Storage can be unavailable; the in-memory list still works for this session.
  }
}

function isMissingChatroomsColumn(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
  const msg =
    'message' in error && typeof error.message === 'string' ? error.message.toLowerCase() : '';
  return (
    isSchemaMissingError(error) ||
    code === '42703' ||
    (msg.includes('chatrooms') && msg.includes('does not exist'))
  );
}

/**
 * Chatrooms are stored on the community row (jsonb `chatrooms`) when the
 * migration is applied; otherwise they fall back to a browser-local list so
 * the feature still works in demo mode.
 */
export async function fetchCommunityChatrooms(
  communityId: string,
): Promise<CommunityChatroom[]> {
  if (!isSupabaseConfigured || !supabase || communityId.startsWith('preview-')) {
    return readLocal(communityId);
  }

  const { data, error } = await supabase
    .from('communities')
    .select('chatrooms')
    .eq('id', communityId)
    .maybeSingle();

  if (error) {
    if (isMissingChatroomsColumn(error)) return readLocal(communityId);
    throw error;
  }

  const rooms = normalize((data as { chatrooms?: unknown } | null)?.chatrooms);
  return rooms.length > 0 ? rooms : [...DEFAULT_COMMUNITY_CHATROOMS];
}

async function saveCommunityChatrooms(
  communityId: string,
  rooms: CommunityChatroom[],
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || communityId.startsWith('preview-')) {
    writeLocal(communityId, rooms);
    return;
  }

  const { error } = await supabase
    .from('communities')
    .update({ chatrooms: rooms })
    .eq('id', communityId);

  if (error) {
    if (isMissingChatroomsColumn(error)) {
      writeLocal(communityId, rooms);
      return;
    }
    throw error;
  }
}

export function validateChatroomName(
  name: string,
  rooms: CommunityChatroom[],
  ignoreId?: string,
): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 2) return 'Chatroom name must be at least 2 characters.';
  if (trimmed.length > 40) return 'Chatroom name must be 40 characters or fewer.';
  const slug = slugifyChatroomName(trimmed);
  if (!slug) return 'Use letters or numbers in the chatroom name.';
  if (rooms.some((room) => room.id !== ignoreId && room.id === slug)) {
    return 'A chatroom with that name already exists.';
  }
  return null;
}

export async function addCommunityChatroom(
  communityId: string,
  rooms: CommunityChatroom[],
  name: string,
): Promise<CommunityChatroom[]> {
  const error = validateChatroomName(name, rooms);
  if (error) throw new Error(error);
  const next = [...rooms, { id: slugifyChatroomName(name), name: name.trim() }];
  await saveCommunityChatrooms(communityId, next);
  return next;
}

export async function renameCommunityChatroom(
  communityId: string,
  rooms: CommunityChatroom[],
  roomId: string,
  name: string,
): Promise<CommunityChatroom[]> {
  const error = validateChatroomName(name, rooms, roomId);
  if (error) throw new Error(error);
  const next = rooms.map((room) =>
    room.id === roomId ? { ...room, name: name.trim() } : room,
  );
  await saveCommunityChatrooms(communityId, next);
  return next;
}

export async function removeCommunityChatroom(
  communityId: string,
  rooms: CommunityChatroom[],
  roomId: string,
): Promise<CommunityChatroom[]> {
  const next = rooms.filter((room) => room.id !== roomId);
  await saveCommunityChatrooms(communityId, next);
  return next;
}
