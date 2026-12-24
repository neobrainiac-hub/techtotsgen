import { z } from 'zod';
import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AuthorSummary,
  ConversationParticipant,
  ConversationSummary,
  DirectMessageItem,
  MessageAttachmentKind,
  MessageReactionSummary,
  MessageReplyPreview,
  PrimaryRole,
  RequestStatus,
} from '../types/domain';
import { PRESET_AVATARS } from './onboardingService';
import { sanitizeMediaUrl } from './socialService';

export const createGroupSchema = z.object({
  title: z.string().trim().min(3, 'Group name must be at least 3 characters.').max(64),
  requireInviteApproval: z.boolean().default(true),
});

export const PREVIEW_CONVERSATIONS: ConversationSummary[] = [
  {
    id: 'preview-conv-amara',
    type: 'dm',
    title: 'Amara Okafor',
    subtitle: 'Online in Robotics Guild',
    avatarUrl: PRESET_AVATARS[0].url,
    pinnedNotice: null,
    requireInviteApproval: true,
    createdBy: 'preview-amara',
    createdAt: new Date(Date.now() - 86400 * 1000).toISOString(),
    viewerRequestStatus: 'accepted',
    viewerIsMuted: false,
    lastMessageText: 'Sent a photo of the servo rig',
    lastMessageAt: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
    membersCount: 2,
    participants: [
      {
        conversationId: 'preview-conv-amara',
        userId: 'preview-amara',
        role: 'member',
        requestStatus: 'accepted',
        isMuted: false,
        profile: {
          id: 'preview-amara',
          displayName: 'Amara Okafor',
          username: 'amara_robotics',
          avatarUrl: PRESET_AVATARS[0].url,
          primaryRole: 'creator',
        },
      },
    ],
  },
  {
    id: 'preview-conv-david',
    type: 'dm',
    title: 'David Kim',
    subtitle: 'Python & UI Systems Mentor',
    avatarUrl: PRESET_AVATARS[1].url,
    pinnedNotice: null,
    requireInviteApproval: true,
    createdBy: 'preview-david',
    createdAt: new Date(Date.now() - 2 * 86400 * 1000).toISOString(),
    viewerRequestStatus: 'accepted',
    viewerIsMuted: false,
    lastMessageText: 'Great work on the dark mode tokens!',
    lastMessageAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    membersCount: 2,
    participants: [
      {
        conversationId: 'preview-conv-david',
        userId: 'preview-david',
        role: 'member',
        requestStatus: 'accepted',
        isMuted: false,
        profile: {
          id: 'preview-david',
          displayName: 'David Kim',
          username: 'david_py',
          avatarUrl: PRESET_AVATARS[1].url,
          primaryRole: 'mentor',
        },
      },
    ],
  },
  {
    id: 'preview-conv-capstone-group',
    type: 'group',
    title: 'Robotics Capstone Team',
    subtitle: '6 members · Active now',
    avatarUrl: null,
    pinnedNotice: 'Winter Curiosity Showcase submission checklist · Due Dec 16',
    requireInviteApproval: true,
    createdBy: 'preview-current-user',
    createdAt: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
    viewerRequestStatus: 'accepted',
    viewerIsMuted: false,
    lastMessageText: "Let's record a 2-minute demo clip for our project submission page.",
    lastMessageAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
    membersCount: 3,
    participants: [
      {
        conversationId: 'preview-conv-capstone-group',
        userId: 'preview-current-user',
        role: 'admin',
        requestStatus: 'accepted',
        isMuted: false,
        profile: {
          id: 'preview-current-user',
          displayName: 'Jordan Cole',
          username: 'jordan_builds',
          avatarUrl: PRESET_AVATARS[2].url,
          primaryRole: 'learner',
        },
      },
      {
        conversationId: 'preview-conv-capstone-group',
        userId: 'preview-amara',
        role: 'member',
        requestStatus: 'accepted',
        isMuted: false,
        profile: {
          id: 'preview-amara',
          displayName: 'Amara Okafor',
          username: 'amara_robotics',
          avatarUrl: PRESET_AVATARS[0].url,
          primaryRole: 'creator',
        },
      },
      {
        conversationId: 'preview-conv-capstone-group',
        userId: 'preview-david',
        role: 'member',
        requestStatus: 'accepted',
        isMuted: false,
        profile: {
          id: 'preview-david',
          displayName: 'David Kim',
          username: 'david_py',
          avatarUrl: PRESET_AVATARS[1].url,
          primaryRole: 'mentor',
        },
      },
    ],
  },
  {
    id: 'preview-conv-request-leo',
    type: 'dm',
    title: 'Leo Vance (@leo_circuits)',
    subtitle: 'Message request',
    avatarUrl: PRESET_AVATARS[2].url,
    pinnedNotice: null,
    requireInviteApproval: true,
    createdBy: 'preview-leo',
    createdAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    viewerRequestStatus: 'pending',
    viewerIsMuted: false,
    lastMessageText: 'Hi! Saw your servo kinematics post in Young Builders Guild.',
    lastMessageAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    membersCount: 2,
    participants: [
      {
        conversationId: 'preview-conv-request-leo',
        userId: 'preview-leo',
        role: 'member',
        requestStatus: 'accepted',
        isMuted: false,
        profile: {
          id: 'preview-leo',
          displayName: 'Leo Vance',
          username: 'leo_circuits',
          avatarUrl: PRESET_AVATARS[2].url,
          primaryRole: 'learner',
        },
      },
    ],
  },
];

export const PREVIEW_MESSAGES_BY_CONV: Record<string, DirectMessageItem[]> = {
  'preview-conv-amara': [
    {
      id: 'pm-1',
      conversationId: 'preview-conv-amara',
      senderId: 'preview-amara',
      sender: {
        id: 'preview-amara',
        displayName: 'Amara Okafor',
        username: 'amara_robotics',
        avatarUrl: PRESET_AVATARS[0].url,
        primaryRole: 'creator',
      },
      body: 'Here is the updated joint clamp script — both wrist servos hold steady at 90 degrees now!',
      attachmentUrl: null,
      createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
      reactions: [{ emoji: '🚀', userIds: ['preview-amara'] }],
    },
    {
      id: 'pm-2',
      conversationId: 'preview-conv-amara',
      senderId: 'preview-current-user',
      sender: {
        id: 'preview-current-user',
        displayName: 'Jordan Cole',
        username: 'jordan_builds',
        avatarUrl: PRESET_AVATARS[2].url,
        primaryRole: 'learner',
      },
      body: 'Awesome! Pulling those calibration values into our project workspace tonight.',
      attachmentUrl: null,
      createdAt: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
      replyTo: {
        id: 'pm-1',
        senderName: 'Amara Okafor',
        body: 'Here is the updated joint clamp script — both wrist servos hold steady at 90 degrees now!',
      },
    },
  ],
  'preview-conv-david': [
    {
      id: 'pm-3',
      conversationId: 'preview-conv-david',
      senderId: 'preview-david',
      sender: {
        id: 'preview-david',
        displayName: 'David Kim',
        username: 'david_py',
        avatarUrl: PRESET_AVATARS[1].url,
        primaryRole: 'mentor',
      },
      body: 'Great work on the dark mode tokens! The contrast ratio across your cards looks crisp.',
      attachmentUrl: null,
      createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    },
  ],
  'preview-conv-capstone-group': [
    {
      id: 'pm-g1',
      conversationId: 'preview-conv-capstone-group',
      senderId: 'preview-amara',
      sender: {
        id: 'preview-amara',
        displayName: 'Amara Okafor',
        username: 'amara_robotics',
        avatarUrl: PRESET_AVATARS[0].url,
        primaryRole: 'creator',
      },
      body: 'Servo calibration passed all 10 angle tests!',
      attachmentUrl: null,
      createdAt: new Date(Date.now() - 24 * 60 * 1000).toISOString(),
    },
    {
      id: 'pm-g2',
      conversationId: 'preview-conv-capstone-group',
      senderId: 'preview-david',
      sender: {
        id: 'preview-david',
        displayName: 'David Kim',
        username: 'david_py',
        avatarUrl: PRESET_AVATARS[1].url,
        primaryRole: 'mentor',
      },
      body: "Awesome! Let's record a 2-minute demo clip for our project submission page.",
      attachmentUrl: null,
      createdAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
    },
  ],
};

export async function fetchConversationsInbox(
  viewerId?: string | null,
): Promise<{ conversations: ConversationSummary[]; isLive: boolean }> {
  if (!isSupabaseConfigured || !supabase || !viewerId) {
    return { conversations: previewConversations(), isLive: false };
  }

  const { data: myRows, error: myErr } = await supabase
    .from('conversation_participants')
    .select('conversation_id, request_status, is_muted')
    .eq('user_id', viewerId)
    .neq('request_status', 'declined');

  if (myErr) {
    if (isSchemaMissingError(myErr)) {
      return { conversations: PREVIEW_CONVERSATIONS, isLive: false };
    }
    throw myErr;
  }
  if (!myRows || myRows.length === 0) {
    return { conversations: [], isLive: true };
  }

  const convIds = myRows.map((r) => r.conversation_id);
  const myMetaMap = new Map(myRows.map((r) => [r.conversation_id, r]));

  const [convsRes, participantsRes, messagesRes, nicknamesRes] = await Promise.all([
    supabase
      .from('conversations')
      .select('id, type, title, avatar_url, pinned_notice, require_invite_approval, created_by, created_at')
      .in('id', convIds),
    supabase
      .from('conversation_participants')
      .select(
        'conversation_id, user_id, role, request_status, is_muted, profile:profiles!conversation_participants_user_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .in('conversation_id', convIds),
    supabase
      .from('messages')
      .select('id, conversation_id, body, created_at')
      .in('conversation_id', convIds)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('conversation_nicknames')
      .select('conversation_id, target_user_id, nickname')
      .in('conversation_id', convIds),
  ]);

  if (convsRes.error) throw convsRes.error;

  const nicknameByConvUser = new Map<string, string>();
  if (!nicknamesRes.error) {
    for (const row of nicknamesRes.data ?? []) {
      if (row.nickname) {
        nicknameByConvUser.set(`${row.conversation_id}:${row.target_user_id}`, row.nickname);
      }
    }
  }

  const participantsByConv = new Map<string, ConversationParticipant[]>();
  for (const row of participantsRes.data ?? []) {
    const p = Array.isArray(row.profile) ? row.profile[0] : row.profile;
    const item: ConversationParticipant = {
      conversationId: row.conversation_id,
      userId: row.user_id,
      role: row.role,
      requestStatus: row.request_status,
      isMuted: Boolean(row.is_muted),
      nickname: nicknameByConvUser.get(`${row.conversation_id}:${row.user_id}`) ?? null,
      profile: {
        id: p?.id ?? row.user_id,
        displayName: p?.display_name || p?.username || 'Member',
        username: p?.username || 'member',
        avatarUrl: p?.avatar_url ?? null,
        primaryRole: p?.primary_role ?? 'learner',
      },
    };
    const arr = participantsByConv.get(row.conversation_id) ?? [];
    arr.push(item);
    participantsByConv.set(row.conversation_id, arr);
  }

  const latestMsgByConv = new Map<string, { body: string; created_at: string }>();
  for (const m of messagesRes.data ?? []) {
    if (m.conversation_id && !latestMsgByConv.has(m.conversation_id)) {
      latestMsgByConv.set(m.conversation_id, { body: m.body, created_at: m.created_at });
    }
  }

  const summaries: ConversationSummary[] = (convsRes.data ?? []).map((conv) => {
    const participants = participantsByConv.get(conv.id) ?? [];
    const peer = participants.find((p) => p.userId !== viewerId);
    const myMeta = myMetaMap.get(conv.id);
    const lastMsg = latestMsgByConv.get(conv.id);

    const peerDisplayName =
      peer && peer.profile.displayName && peer.profile.displayName.toLowerCase() !== 'member'
        ? peer.profile.displayName
        : '';

    const resolvedTitle =
      conv.type === 'group'
        ? conv.title || 'Group Chat'
        : peer?.nickname?.trim() || peerDisplayName || 'Direct Message';

    const resolvedSubtitle =
      conv.type === 'group'
        ? `${participants.length} members`
        : peer && peer.profile.username && peer.profile.username !== 'member'
          ? `@${peer.profile.username}`
          : 'Direct thread';

    return {
      id: conv.id,
      type: conv.type,
      title: resolvedTitle,
      subtitle: resolvedSubtitle,
      avatarUrl: conv.type === 'group' ? conv.avatar_url : peer?.profile.avatarUrl ?? null,
      pinnedNotice: conv.pinned_notice ?? null,
      requireInviteApproval: Boolean(conv.require_invite_approval ?? true),
      createdBy: conv.created_by,
      createdAt: conv.created_at,
      viewerRequestStatus: (myMeta?.request_status as RequestStatus) ?? 'accepted',
      viewerIsMuted: Boolean(myMeta?.is_muted),
      lastMessageText: lastMsg?.body ?? 'Start the conversation',
      lastMessageAt: lastMsg?.created_at ?? conv.created_at,
      membersCount: participants.length,
      participants,
    };
  });

  summaries.sort(
    (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
  );

  return { conversations: summaries, isLive: true };
}

interface ReactionRow {
  emoji: string;
  user_id: string;
}

function mapReactionRows(rows: ReactionRow[] | ReactionRow | null | undefined): MessageReactionSummary[] {
  const list = Array.isArray(rows) ? rows : rows ? [rows] : [];
  const grouped = new Map<string, string[]>();
  for (const row of list) {
    const ids = grouped.get(row.emoji) ?? [];
    if (!ids.includes(row.user_id)) ids.push(row.user_id);
    grouped.set(row.emoji, ids);
  }
  return [...grouped.entries()].map(([emoji, userIds]) => ({ emoji, userIds }));
}

/** PostgREST reports a column the database does not have as 42703. */
function isUndefinedColumnError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
  const msg =
    'message' in error && typeof error.message === 'string' ? error.message.toLowerCase() : '';
  return code === '42703' || (msg.includes('column') && msg.includes('does not exist'));
}

const MESSAGE_THREAD_SELECT =
  'id, conversation_id, sender_id, body, attachment_url, attachment_kind, edited_at, deleted_at, reply_to_message_id, created_at, sender:profiles!messages_sender_id_fkey(id, display_name, username, avatar_url, primary_role), message_reactions(emoji, user_id)';

/** Same thread read on a database where migration 016 has not been applied yet. */
const MESSAGE_THREAD_SELECT_LEGACY =
  'id, conversation_id, sender_id, body, attachment_url, created_at, sender:profiles!messages_sender_id_fkey(id, display_name, username, avatar_url, primary_role), message_reactions(emoji, user_id)';

/** Thread read on a database where migration 015's reactions table is missing. */
const MESSAGE_THREAD_SELECT_NO_REACTIONS =
  'id, conversation_id, sender_id, body, attachment_url, attachment_kind, edited_at, deleted_at, reply_to_message_id, created_at, sender:profiles!messages_sender_id_fkey(id, display_name, username, avatar_url, primary_role)';

/** Last resort: only the columns migration 001 created. */
const MESSAGE_THREAD_SELECT_MINIMAL =
  'id, conversation_id, sender_id, body, attachment_url, created_at';

const MESSAGE_THREAD_SELECTS = [
  MESSAGE_THREAD_SELECT,
  MESSAGE_THREAD_SELECT_LEGACY,
  MESSAGE_THREAD_SELECT_NO_REACTIONS,
  MESSAGE_THREAD_SELECT_MINIMAL,
];

interface ThreadSenderRow {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  primary_role: PrimaryRole | null;
}

interface ThreadRow {
  id: string;
  conversation_id: string | null;
  sender_id: string;
  body: string;
  attachment_url: string | null;
  attachment_kind?: string | null;
  edited_at?: string | null;
  deleted_at?: string | null;
  reply_to_message_id?: string | null;
  created_at: string;
  sender?: ThreadSenderRow | ThreadSenderRow[] | null;
  message_reactions?: ReactionRow[] | ReactionRow | null;
}

/**
 * Demo-mode chat store. Without Supabase the app keeps working on its preview
 * fixtures, so sent messages and conversations started there are kept in
 * localStorage and survive switching threads or reloading the page.
 */
const PREVIEW_CHAT_STORAGE_KEY = 'techtotsgen:preview-chat-v1';

interface PreviewChatStore {
  conversations: ConversationSummary[];
  messages: Record<string, DirectMessageItem[]>;
}

function readPreviewChatStore(): PreviewChatStore {
  if (typeof window === 'undefined') return { conversations: [], messages: {} };
  try {
    const raw = window.localStorage.getItem(PREVIEW_CHAT_STORAGE_KEY);
    if (!raw) return { conversations: [], messages: {} };
    const parsed = JSON.parse(raw) as Partial<PreviewChatStore>;
    return {
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      messages:
        parsed.messages && typeof parsed.messages === 'object' ? parsed.messages : {},
    };
  } catch {
    return { conversations: [], messages: {} };
  }
}

function writePreviewChatStore(store: PreviewChatStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREVIEW_CHAT_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Demo-mode storage is best-effort; never block the chat.
  }
}

export function recordPreviewMessage(msg: DirectMessageItem): void {
  const store = readPreviewChatStore();
  const list = store.messages[msg.conversationId] ?? [];
  if (list.some((item) => item.id === msg.id)) return;
  writePreviewChatStore({
    ...store,
    messages: { ...store.messages, [msg.conversationId]: [...list, msg] },
  });
}

/** Keeps a conversation started in demo mode so its thread reopens after a reload. */
export function recordPreviewConversation(conv: ConversationSummary): void {
  const store = readPreviewChatStore();
  writePreviewChatStore({
    ...store,
    conversations: [conv, ...store.conversations.filter((item) => item.id !== conv.id)],
  });
}

function previewText(body: string): string {
  return body.trim() || 'Attachment';
}

/** Preview fixtures plus everything this browser sent in demo mode. */
function previewConversations(): ConversationSummary[] {
  const store = readPreviewChatStore();
  const byId = new Map<string, ConversationSummary>();
  for (const conv of [...store.conversations, ...PREVIEW_CONVERSATIONS]) {
    byId.set(conv.id, conv);
  }
  return [...byId.values()]
    .map((conv) => {
      const sent = store.messages[conv.id] ?? [];
      const last = sent[sent.length - 1];
      return last
        ? {
            ...conv,
            lastMessageText: previewText(last.body),
            lastMessageAt: last.createdAt,
          }
        : conv;
    })
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
}

/** Preview fixtures plus the messages this browser sent in demo mode. */
function previewThread(conversationId: string): DirectMessageItem[] {
  const fixtures = PREVIEW_MESSAGES_BY_CONV[conversationId] ?? [];
  const sent = readPreviewChatStore().messages[conversationId] ?? [];
  return [...fixtures, ...sent.filter((msg) => !fixtures.some((row) => row.id === msg.id))];
}

export async function fetchConversationMessages(
  conversationId: string,
): Promise<DirectMessageItem[]> {
  if (!isSupabaseConfigured || !supabase || conversationId.startsWith('preview-')) {
    return previewThread(conversationId);
  }

  // Databases that are behind on the message migrations still have readable
  // threads, so fall back to the columns and relations that do exist instead of
  // showing an empty conversation.
  let rows: ThreadRow[] | null = null;
  let threadError: unknown = null;
  for (const columns of MESSAGE_THREAD_SELECTS) {
    const { data, error } = await supabase
      .from('messages')
      .select(columns)
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(100);
    if (!error) {
      rows = (data ?? []) as unknown as ThreadRow[];
      threadError = null;
      break;
    }
    threadError = error;
    if (!isUndefinedColumnError(error) && !isSchemaMissingError(error)) break;
  }

  if (threadError) throw threadError;

  const threadRows = rows ?? [];
  const replyIds = [
    ...new Set(
      threadRows
        .map((row) => row.reply_to_message_id ?? null)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const replyPreviewById = new Map<string, MessageReplyPreview>();
  if (replyIds.length > 0) {
    const { data: replyRows, error: replyErr } = await supabase
      .from('messages')
      .select(
        'id, body, sender:profiles!messages_sender_id_fkey(display_name, username)',
      )
      .in('id', replyIds);
    if (!replyErr) {
      for (const reply of replyRows ?? []) {
        const rs = Array.isArray(reply.sender) ? reply.sender[0] : reply.sender;
        replyPreviewById.set(reply.id, {
          id: reply.id,
          senderName: rs?.display_name || rs?.username || 'Member',
          body: reply.body,
        });
      }
    }
  }

  return threadRows.map((row) => {
    const s = Array.isArray(row.sender) ? row.sender[0] : row.sender;
    const replyTargetId = row.reply_to_message_id ?? null;
    return {
      id: row.id,
      conversationId: row.conversation_id ?? conversationId,
      senderId: row.sender_id,
      sender: {
        id: s?.id ?? row.sender_id,
        displayName: s?.display_name || s?.username || 'Member',
        username: s?.username || 'member',
        avatarUrl: s?.avatar_url ?? null,
        primaryRole: s?.primary_role ?? 'learner',
      },
      body: row.body,
      attachmentUrl: sanitizeMediaUrl(row.attachment_url),
      attachmentKind: (row.attachment_kind as MessageAttachmentKind | null) ?? null,
      editedAt: (row.edited_at as string | null) ?? null,
      deletedAt: (row.deleted_at as string | null) ?? null,
      createdAt: row.created_at,
      replyTo: replyTargetId ? replyPreviewById.get(replyTargetId) ?? null : null,
      reactions: mapReactionRows(
        row.message_reactions as ReactionRow[] | ReactionRow | null | undefined,
      ),
    };
  });
}

const MESSAGE_MEDIA_LIMIT_BYTES: Record<MessageAttachmentKind, number> = {
  image: 10 * 1024 * 1024,
  video: 50 * 1024 * 1024,
  audio: 10 * 1024 * 1024,
};

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'audio/webm': 'webm',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
};

function messageMediaExtension(blob: Blob, fileName?: string): string {
  const fromName = fileName?.split('.').pop();
  if (fromName && /^[a-z0-9]{2,5}$/i.test(fromName)) return fromName.toLowerCase();
  return EXTENSION_BY_MIME[(blob.type || '').toLowerCase()] ?? 'webm';
}

export async function uploadMessageAttachment(
  userId: string,
  blob: Blob,
  kind: MessageAttachmentKind,
  fileName?: string,
): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase Storage is not configured yet.');
  }
  const limit = MESSAGE_MEDIA_LIMIT_BYTES[kind];
  if (blob.size > limit) {
    throw new Error(
      `${kind === 'image' ? 'Photo' : kind === 'video' ? 'Video' : 'Audio clip'} must be ${Math.round(
        limit / (1024 * 1024),
      )} MB or smaller.`,
    );
  }
  // Storage policy scopes uploads to the sender's own folder.
  const filePath = `${userId}/messages/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${messageMediaExtension(blob, fileName)}`;
  const { error: uploadError } = await supabase.storage
    .from('post-media')
    .upload(filePath, blob, {
      upsert: false,
      contentType: blob.type || (kind === 'image' ? 'image/jpeg' : kind === 'video' ? 'video/mp4' : 'audio/webm'),
    });
  if (uploadError) throw uploadError;
  const { data } = supabase.storage.from('post-media').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function sendDirectMessage(params: {
  conversationId: string;
  senderId: string;
  senderSummary: AuthorSummary;
  body: string;
  attachmentUrl?: string | null;
  attachmentKind?: MessageAttachmentKind | null;
  replyToMessageId?: string | null;
  replyTo?: MessageReplyPreview | null;
}): Promise<DirectMessageItem> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const { data, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: params.conversationId,
      sender_id: params.senderId,
      body: params.body.trim(),
      ...(params.attachmentUrl ? { attachment_url: params.attachmentUrl } : {}),
      ...(params.attachmentUrl && params.attachmentKind
        ? { attachment_kind: params.attachmentKind }
        : {}),
      ...(params.replyToMessageId ? { reply_to_message_id: params.replyToMessageId } : {}),
    })
    .select('id, conversation_id, sender_id, body, attachment_url, created_at')
    .single();

  if (error) throw error;

  return {
    id: data.id,
    conversationId: data.conversation_id ?? params.conversationId,
    senderId: data.sender_id,
    sender: params.senderSummary,
    body: data.body,
    attachmentUrl: data.attachment_url ?? null,
    attachmentKind: params.attachmentKind ?? null,
    createdAt: data.created_at,
    replyTo: params.replyTo ?? null,
    reactions: [],
  };
}

/** Revises the text of a message the viewer wrote. Returns the edit timestamp. */
export async function editDirectMessage(params: {
  messageId: string;
  body: string;
}): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  const editedAt = new Date().toISOString();
  const { error } = await supabase
    .from('messages')
    .update({ body: params.body.trim(), edited_at: editedAt })
    .eq('id', params.messageId);
  if (error) throw error;
  return editedAt;
}

/** Soft-deletes a message the viewer wrote. Returns the deletion timestamp. */
export async function deleteDirectMessage(messageId: string): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  const deletedAt = new Date().toISOString();
  const { error } = await supabase
    .from('messages')
    .update({
      body: '',
      attachment_url: null,
      attachment_kind: null,
      deleted_at: deletedAt,
    })
    .eq('id', messageId);
  if (error) throw error;
  return deletedAt;
}

export async function toggleMessageReaction(params: {
  messageId: string;
  userId: string;
  emoji: string;
  remove: boolean;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  if (params.remove) {
    const { error } = await supabase
      .from('message_reactions')
      .delete()
      .eq('message_id', params.messageId)
      .eq('user_id', params.userId)
      .eq('emoji', params.emoji);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from('message_reactions').insert({
    message_id: params.messageId,
    user_id: params.userId,
    emoji: params.emoji,
  });
  if (error && (error as { code?: string }).code !== '23505') throw error;
}

export interface MessageReactionEvent {
  messageId: string;
  emoji: string;
  userId: string;
  added: boolean;
}

export function subscribeConversationMessages(
  conversationId: string,
  onNewMessage: (msg: DirectMessageItem) => void,
  onReactionEvent?: (event: MessageReactionEvent) => void,
  onMessageUpdated?: (msg: DirectMessageItem) => void,
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const client = supabase;

  const hydrateMessage = async (rec: {
    id: string;
    conversation_id: string;
    sender_id: string;
    body: string;
    attachment_url: string | null;
    attachment_kind?: string | null;
    edited_at?: string | null;
    deleted_at?: string | null;
    reply_to_message_id?: string | null;
    created_at: string;
  }): Promise<DirectMessageItem> => {
    const [{ data: sender }, replyRes] = await Promise.all([
      client
        .from('profiles')
        .select('id, display_name, username, avatar_url, primary_role')
        .eq('id', rec.sender_id)
        .maybeSingle(),
      rec.reply_to_message_id
        ? client
            .from('messages')
            .select('id, body, sender:profiles!messages_sender_id_fkey(display_name, username)')
            .eq('id', rec.reply_to_message_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    let replyTo: MessageReplyPreview | null = null;
    if (replyRes.data) {
      const parent = replyRes.data as {
        id: string;
        body: string;
        sender?: { display_name?: string | null; username?: string | null } | { display_name?: string | null; username?: string | null }[];
      };
      const ps = Array.isArray(parent.sender) ? parent.sender[0] : parent.sender;
      replyTo = {
        id: parent.id,
        senderName: ps?.display_name || ps?.username || 'Member',
        body: parent.body,
      };
    }

    return {
      id: rec.id,
      conversationId: rec.conversation_id,
      senderId: rec.sender_id,
      sender: {
        id: sender?.id ?? rec.sender_id,
        displayName: sender?.display_name || sender?.username || 'Member',
        username: sender?.username || 'member',
        avatarUrl: sender?.avatar_url ?? null,
        primaryRole: sender?.primary_role ?? 'learner',
      },
      body: rec.body,
      attachmentUrl: sanitizeMediaUrl(rec.attachment_url),
      attachmentKind: (rec.attachment_kind as MessageAttachmentKind | null) ?? null,
      editedAt: rec.edited_at ?? null,
      deletedAt: rec.deleted_at ?? null,
      createdAt: rec.created_at,
      replyTo,
      reactions: [],
    };
  };

  const channel = client
    .channel(`dm-thread-${conversationId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      async (payload) => {
        onNewMessage(await hydrateMessage(payload.new as Parameters<typeof hydrateMessage>[0]));
      },
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      async (payload) => {
        if (!onMessageUpdated) return;
        onMessageUpdated(await hydrateMessage(payload.new as Parameters<typeof hydrateMessage>[0]));
      },
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'message_reactions',
      },
      (payload) => {
        if (!onReactionEvent) return;
        const rec = (payload.new ?? payload.old) as {
          message_id?: string;
          user_id?: string;
          emoji?: string;
        };
        if (!rec?.message_id || !rec.user_id || !rec.emoji) return;
        onReactionEvent({
          messageId: rec.message_id,
          emoji: rec.emoji,
          userId: rec.user_id,
          added: payload.eventType !== 'DELETE',
        });
      },
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export async function respondToMessageRequest(
  conversationId: string,
  _userId: string,
  decision: 'accepted' | 'declined',
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.rpc('respond_to_conversation_invite', {
    p_conversation_id: conversationId,
    p_decision: decision,
  });
  if (error) throw error;
}

export async function updateConversationNickname(params: {
  conversationId: string;
  targetUserId: string;
  nickname: string;
  updatedBy: string;
}): Promise<string | null> {
  const clean = params.nickname.trim().slice(0, 40);
  if (!isSupabaseConfigured || !supabase) return clean || null;

  if (!clean) {
    const { error } = await supabase
      .from('conversation_nicknames')
      .delete()
      .eq('conversation_id', params.conversationId)
      .eq('target_user_id', params.targetUserId);
    if (error) throw error;
    return null;
  }

  const { error } = await supabase.from('conversation_nicknames').upsert(
    {
      conversation_id: params.conversationId,
      target_user_id: params.targetUserId,
      nickname: clean,
      updated_by: params.updatedBy,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'conversation_id,target_user_id' },
  );
  if (error) throw error;
  return clean;
}

export async function startDirectConversation(params: {
  initiatorId: string;
  targetUsername: string;
  initialMessage: string;
}): Promise<{ conversationId: string }> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const cleanUsername = params.targetUsername.replace(/^@/, '').trim();
  if (!cleanUsername) {
    throw new Error('Enter the username of the member you want to message.');
  }

  const { data: conversationId, error } = await supabase.rpc('start_dm_conversation', {
    p_target_username: cleanUsername,
    p_initial_message: params.initialMessage.trim(),
  });

  if (error) throw error;
  if (typeof conversationId !== 'string' || !conversationId) {
    throw new Error('Could not start direct conversation.');
  }

  return { conversationId };
}

export async function createGroupConversation(params: {
  creatorId: string;
  title: string;
  requireInviteApproval: boolean;
}): Promise<{ conversationId: string }> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const { data: conv, error: convErr } = await supabase
    .from('conversations')
    .insert({
      type: 'group',
      title: params.title.trim(),
      require_invite_approval: params.requireInviteApproval,
      created_by: params.creatorId,
    })
    .select('id')
    .single();

  if (convErr) throw convErr;

  const { error: partErr } = await supabase.from('conversation_participants').insert({
    conversation_id: conv.id,
    user_id: params.creatorId,
    role: 'admin',
    request_status: 'accepted',
  });
  if (partErr) throw partErr;

  return { conversationId: conv.id };
}

export async function updateGroupConversationSettings(
  conversationId: string,
  userId: string,
  updates: { isMuted?: boolean; requireInviteApproval?: boolean },
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  if (updates.isMuted !== undefined) {
    const { error } = await supabase
      .from('conversation_participants')
      .update({ is_muted: updates.isMuted })
      .eq('conversation_id', conversationId)
      .eq('user_id', userId);
    if (error) throw error;
  }

  if (updates.requireInviteApproval !== undefined) {
    const { error } = await supabase
      .from('conversations')
      .update({ require_invite_approval: updates.requireInviteApproval })
      .eq('id', conversationId);
    if (error) throw error;
  }
}
