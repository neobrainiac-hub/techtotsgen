import { z } from 'zod';
import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AuthorSummary,
  ConversationParticipant,
  ConversationSummary,
  DirectMessageItem,
  RequestStatus,
} from '../types/domain';
import { PRESET_AVATARS } from './onboardingService';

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
    return { conversations: PREVIEW_CONVERSATIONS, isLive: false };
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

  const [convsRes, participantsRes, messagesRes] = await Promise.all([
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
  ]);

  if (convsRes.error) throw convsRes.error;

  const participantsByConv = new Map<string, ConversationParticipant[]>();
  for (const row of participantsRes.data ?? []) {
    const p = Array.isArray(row.profile) ? row.profile[0] : row.profile;
    const item: ConversationParticipant = {
      conversationId: row.conversation_id,
      userId: row.user_id,
      role: row.role,
      requestStatus: row.request_status,
      isMuted: Boolean(row.is_muted),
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

    const resolvedTitle =
      conv.type === 'group'
        ? conv.title || 'Group Chat'
        : peer?.profile.displayName || 'Direct Message';

    const resolvedSubtitle =
      conv.type === 'group'
        ? `${participants.length} members`
        : peer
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

export async function fetchConversationMessages(
  conversationId: string,
): Promise<DirectMessageItem[]> {
  if (!isSupabaseConfigured || !supabase || conversationId.startsWith('preview-')) {
    return PREVIEW_MESSAGES_BY_CONV[conversationId] ?? [];
  }

  const { data, error } = await supabase
    .from('messages')
    .select(
      'id, conversation_id, sender_id, body, attachment_url, created_at, sender:profiles!messages_sender_id_fkey(id, display_name, username, avatar_url, primary_role)',
    )
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(100);

  if (error) {
    if (isSchemaMissingError(error)) {
      return PREVIEW_MESSAGES_BY_CONV[conversationId] ?? [];
    }
    throw error;
  }

  return (data ?? []).map((row) => {
    const s = Array.isArray(row.sender) ? row.sender[0] : row.sender;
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
      attachmentUrl: row.attachment_url ?? null,
      createdAt: row.created_at,
    };
  });
}

export async function sendDirectMessage(params: {
  conversationId: string;
  senderId: string;
  senderSummary: AuthorSummary;
  body: string;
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
    createdAt: data.created_at,
  };
}

export function subscribeConversationMessages(
  conversationId: string,
  onNewMessage: (msg: DirectMessageItem) => void,
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const client = supabase;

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
        const rec = payload.new as {
          id: string;
          conversation_id: string;
          sender_id: string;
          body: string;
          attachment_url: string | null;
          created_at: string;
        };

        const { data: sender } = await client
          .from('profiles')
          .select('id, display_name, username, avatar_url, primary_role')
          .eq('id', rec.sender_id)
          .maybeSingle();

        onNewMessage({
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
          attachmentUrl: rec.attachment_url ?? null,
          createdAt: rec.created_at,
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
  userId: string,
  decision: 'accepted' | 'declined',
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from('conversation_participants')
    .update({ request_status: decision })
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);
  if (error) throw error;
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
  const { data: target, error: targetErr } = await supabase
    .from('profiles')
    .select('id, is_minor, username')
    .eq('username', cleanUsername)
    .maybeSingle();

  if (targetErr) throw targetErr;
  if (!target) {
    throw new Error(`No member found with username @${cleanUsername}.`);
  }
  if (target.id === params.initiatorId) {
    throw new Error('Choose another member to message.');
  }

  const { data: conv, error: convErr } = await supabase
    .from('conversations')
    .insert({
      type: 'dm',
      created_by: params.initiatorId,
    })
    .select('id')
    .single();

  if (convErr) throw convErr;

  const { error: selfErr } = await supabase.from('conversation_participants').insert({
    conversation_id: conv.id,
    user_id: params.initiatorId,
    role: 'admin',
    request_status: 'accepted',
  });
  if (selfErr) throw selfErr;

  const { error: peerErr } = await supabase.from('conversation_participants').insert({
    conversation_id: conv.id,
    user_id: target.id,
    role: 'member',
    request_status: 'pending',
  });
  if (peerErr) {
    throw new Error(
      target.is_minor
        ? 'Youth Safeguard Mode restricts new direct messages to mutual followers.'
        : peerErr.message,
    );
  }

  if (params.initialMessage.trim()) {
    await supabase.from('messages').insert({
      conversation_id: conv.id,
      sender_id: params.initiatorId,
      body: params.initialMessage.trim(),
    });
  }

  return { conversationId: conv.id };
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
