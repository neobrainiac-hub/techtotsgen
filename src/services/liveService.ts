import { z } from 'zod';
import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AuthorSummary,
  LiveChatMessage,
  LiveParticipant,
  LiveSessionItem,
} from '../types/domain';
import { PRESET_AVATARS } from './onboardingService';

export const createLiveSessionSchema = z.object({
  title: z.string().trim().min(4, 'Session title must be at least 4 characters.').max(120),
  topic: z.string().trim().min(2, 'Enter a subject or room topic.').max(120),
  scheduledAt: z.string().min(4, 'Please choose a date and time.'),
  isMentorModerated: z.boolean().default(true),
});

export const PREVIEW_LIVE_SESSIONS: LiveSessionItem[] = [
  {
    id: 'preview-live-ui-systems',
    hostId: 'preview-jordan',
    host: {
      id: 'preview-jordan',
      displayName: 'Jordan Cole',
      username: 'jordan_builds',
      avatarUrl: PRESET_AVATARS[2].url,
      primaryRole: 'mentor',
    },
    title: 'Intro to UI Systems & Contrast',
    topic: 'Virtual Classroom B',
    roomLabel: 'Virtual Classroom B',
    scheduledAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    status: 'live',
    isMentorModerated: true,
    recordingUrl: null,
    thumbnailUrl: '/src/assets/images/nigerian_live_mentor_1797094461408.jpg',
    participantsCount: 24,
    viewerReminderSet: true,
  },
  {
    id: 'preview-live-robotics-qa',
    hostId: 'preview-amara',
    host: {
      id: 'preview-amara',
      displayName: 'Amara Okafor',
      username: 'amara_robotics',
      avatarUrl: PRESET_AVATARS[0].url,
      primaryRole: 'creator',
    },
    title: 'Robotics Arm Kinematics Q&A',
    topic: 'STEM Makerspace',
    roomLabel: 'STEM Makerspace',
    scheduledAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
    status: 'scheduled',
    isMentorModerated: true,
    recordingUrl: null,
    thumbnailUrl: '/src/assets/images/nigerian_watch_robotics_1797094463878.jpg',
    participantsCount: 42,
    viewerReminderSet: false,
  },
  {
    id: 'preview-live-recording-python',
    hostId: 'preview-david',
    host: {
      id: 'preview-david',
      displayName: 'David Kim',
      username: 'david_py',
      avatarUrl: PRESET_AVATARS[1].url,
      primaryRole: 'mentor',
    },
    title: 'Python Loops & State Machines (Recording)',
    topic: '48m · Coding Lab',
    roomLabel: 'Coding Lab',
    scheduledAt: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
    status: 'ended',
    isMentorModerated: true,
    recordingUrl: '/sample-recording.webm',
    thumbnailUrl: '/src/assets/images/nigerian_watch_coding_1797094461972.jpg',
    participantsCount: 68,
    viewerReminderSet: false,
  },
];

export const PREVIEW_ROOM_PARTICIPANTS: LiveParticipant[] = [
  {
    sessionId: 'preview-live-ui-systems',
    userId: 'preview-jordan',
    role: 'host',
    handRaised: false,
    profile: {
      id: 'preview-jordan',
      displayName: 'Jordan Cole',
      username: 'jordan_builds',
      avatarUrl: PRESET_AVATARS[2].url,
      primaryRole: 'mentor',
    },
  },
  {
    sessionId: 'preview-live-ui-systems',
    userId: 'preview-amara',
    role: 'participant',
    handRaised: false,
    profile: {
      id: 'preview-amara',
      displayName: 'Amara Okafor',
      username: 'amara_robotics',
      avatarUrl: PRESET_AVATARS[0].url,
      primaryRole: 'creator',
    },
  },
  {
    sessionId: 'preview-live-ui-systems',
    userId: 'preview-david',
    role: 'participant',
    handRaised: true,
    profile: {
      id: 'preview-david',
      displayName: 'David Kim',
      username: 'david_py',
      avatarUrl: PRESET_AVATARS[1].url,
      primaryRole: 'mentor',
    },
  },
];

export const PREVIEW_ROOM_CHAT: LiveChatMessage[] = [
  {
    id: 'lc-1',
    sessionId: 'preview-live-ui-systems',
    senderId: 'preview-amara',
    sender: {
      id: 'preview-amara',
      displayName: 'Amara Okafor',
      username: 'amara_robotics',
      avatarUrl: PRESET_AVATARS[0].url,
      primaryRole: 'creator',
    },
    body: 'The 4.5:1 contrast example is super clear!',
    createdAt: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
  },
];

export async function fetchLiveSessions(
  viewerId?: string | null,
): Promise<{ sessions: LiveSessionItem[]; isLive: boolean }> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return { sessions: PREVIEW_LIVE_SESSIONS, isLive: false };
  }

  const { data: rows, error } = await client
    .from('live_sessions')
    .select(
      'id, host_id, title, topic, scheduled_at, status, is_mentor_moderated, recording_url, created_at, host:profiles!live_sessions_host_id_fkey(id, display_name, username, avatar_url, primary_role)',
    )
    .order('scheduled_at', { ascending: true });

  if (error) {
    if (isSchemaMissingError(error)) {
      return { sessions: PREVIEW_LIVE_SESSIONS, isLive: false };
    }
    throw error;
  }
  if (!rows || rows.length === 0) {
    return { sessions: [], isLive: true };
  }

  const sessionIds = rows.map((r) => r.id);
  const { data: participants } = await client
    .from('live_session_participants')
    .select('session_id, user_id, reminder_set')
    .in('session_id', sessionIds);

  const countMap = new Map<string, number>();
  const reminderSetMap = new Map<string, boolean>();
  for (const p of participants ?? []) {
    countMap.set(p.session_id, (countMap.get(p.session_id) ?? 0) + 1);
    if (viewerId && p.user_id === viewerId && p.reminder_set) {
      reminderSetMap.set(p.session_id, true);
    }
  }

  return {
    sessions: rows.map((row) => {
      const host = Array.isArray(row.host) ? row.host[0] : row.host;
      return {
        id: row.id,
        hostId: row.host_id,
        host: {
          id: host?.id ?? row.host_id,
          displayName: host?.display_name || host?.username || 'Host',
          username: host?.username || 'host',
          avatarUrl: host?.avatar_url ?? null,
          primaryRole: host?.primary_role ?? 'mentor',
        },
        title: row.title,
        topic: row.topic,
        roomLabel: row.topic || 'Virtual Classroom',
        scheduledAt: row.scheduled_at,
        status: row.status,
        isMentorModerated: row.is_mentor_moderated,
        recordingUrl: row.recording_url,
        thumbnailUrl: '/src/assets/images/nigerian_live_mentor_1797094461408.jpg',
        participantsCount: countMap.get(row.id) ?? 1,
        viewerReminderSet: reminderSetMap.get(row.id) ?? false,
      };
    }),
    isLive: true,
  };
}

export async function fetchLiveSessionForReplay(
  sessionId: string,
): Promise<LiveSessionItem | null> {
  const client = supabase;
  if (!isSupabaseConfigured || !client || sessionId.startsWith('preview-')) {
    return PREVIEW_LIVE_SESSIONS.find((s) => s.id === sessionId) ?? null;
  }

  const { data, error } = await client
    .from('live_sessions')
    .select(
      'id, host_id, title, topic, scheduled_at, status, is_mentor_moderated, recording_url, host:profiles!live_sessions_host_id_fkey(id, display_name, username, avatar_url, primary_role)',
    )
    .eq('id', sessionId)
    .maybeSingle();

  if (error) {
    if (isSchemaMissingError(error)) return null;
    throw error;
  }
  if (!data) return null;

  const host = Array.isArray(data.host) ? data.host[0] : data.host;
  return {
    id: data.id,
    hostId: data.host_id,
    host: {
      id: host?.id ?? data.host_id,
      displayName: host?.display_name || host?.username || 'Host',
      username: host?.username || 'host',
      avatarUrl: host?.avatar_url ?? null,
      primaryRole: host?.primary_role ?? 'mentor',
    },
    title: data.title,
    topic: data.topic,
    roomLabel: data.topic || 'Virtual Classroom',
    scheduledAt: data.scheduled_at,
    status: data.status,
    isMentorModerated: data.is_mentor_moderated,
    recordingUrl: data.recording_url,
    thumbnailUrl: '/src/assets/images/nigerian_live_mentor_1797094461408.jpg',
    participantsCount: 1,
    viewerReminderSet: false,
  };
}

export async function createLiveSession(params: {
  hostId: string;
  hostSummary: AuthorSummary;
  title: string;
  topic: string;
  scheduledAt: string;
  isMentorModerated: boolean;
  startImmediately?: boolean;
}): Promise<LiveSessionItem> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const status = params.startImmediately ? 'live' : 'scheduled';
  const { data, error } = await supabase
    .from('live_sessions')
    .insert({
      host_id: params.hostId,
      title: params.title.trim(),
      topic: params.topic.trim(),
      scheduled_at: new Date(params.scheduledAt).toISOString(),
      status,
      is_mentor_moderated: params.isMentorModerated,
    })
    .select('id, host_id, title, topic, scheduled_at, status, is_mentor_moderated, recording_url')
    .single();

  if (error) throw error;

  await supabase.from('live_session_participants').upsert(
    {
      session_id: data.id,
      user_id: params.hostId,
      role: 'host',
      reminder_set: true,
    },
    { onConflict: 'session_id,user_id' },
  );

  return {
    id: data.id,
    hostId: data.host_id,
    host: params.hostSummary,
    title: data.title,
    topic: data.topic,
    roomLabel: data.topic || 'Virtual Classroom',
    scheduledAt: data.scheduled_at,
    status: data.status,
    isMentorModerated: data.is_mentor_moderated,
    recordingUrl: data.recording_url,
    thumbnailUrl: '/src/assets/images/nigerian_live_mentor_1797094461408.jpg',
    participantsCount: 1,
    viewerReminderSet: true,
  };
}

export async function toggleSessionReminder(
  sessionId: string,
  userId: string,
  currentlySet: boolean,
): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase || sessionId.startsWith('preview-')) return !currentlySet;

  const nextVal = !currentlySet;
  const { data: updated, error: updateErr } = await supabase
    .from('live_session_participants')
    .update({ reminder_set: nextVal })
    .eq('session_id', sessionId)
    .eq('user_id', userId)
    .select('user_id');

  if (updateErr) throw updateErr;
  if (updated && updated.length > 0) {
    return nextVal;
  }

  const { data: sessionRow, error: sessionErr } = await supabase
    .from('live_sessions')
    .select('host_id')
    .eq('id', sessionId)
    .maybeSingle();

  if (sessionErr) throw sessionErr;
  const isHost = sessionRow?.host_id === userId;

  const { error: insertErr } = await supabase.from('live_session_participants').insert({
    session_id: sessionId,
    user_id: userId,
    role: isHost ? 'host' : 'participant',
    reminder_set: nextVal,
  });
  if (insertErr) throw insertErr;
  return nextVal;
}

export async function fetchClassroomState(
  sessionId: string,
  viewerId?: string | null,
): Promise<{
  session: LiveSessionItem | null;
  participants: LiveParticipant[];
  messages: LiveChatMessage[];
}> {
  if (!isSupabaseConfigured || !supabase || sessionId.startsWith('preview-')) {
    const session =
      PREVIEW_LIVE_SESSIONS.find((s) => s.id === sessionId) ?? PREVIEW_LIVE_SESSIONS[0];
    return {
      session,
      participants: PREVIEW_ROOM_PARTICIPANTS,
      messages: PREVIEW_ROOM_CHAT,
    };
  }

  const [sessionRes, partRes, msgRes] = await Promise.all([
    supabase
      .from('live_sessions')
      .select(
        'id, host_id, title, topic, scheduled_at, status, is_mentor_moderated, recording_url, host:profiles!live_sessions_host_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .eq('id', sessionId)
      .maybeSingle(),
    supabase
      .from('live_session_participants')
      .select(
        'session_id, user_id, role, hand_raised, profile:profiles!live_session_participants_user_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .eq('session_id', sessionId),
    supabase
      .from('live_session_messages')
      .select(
        'id, session_id, sender_id, body, created_at, sender:profiles!live_session_messages_sender_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })
      .limit(80),
  ]);

  if (sessionRes.error) {
    if (isSchemaMissingError(sessionRes.error)) {
      return {
        session: PREVIEW_LIVE_SESSIONS[0],
        participants: PREVIEW_ROOM_PARTICIPANTS,
        messages: PREVIEW_ROOM_CHAT,
      };
    }
    throw sessionRes.error;
  }
  if (!sessionRes.data) {
    return { session: null, participants: [], messages: [] };
  }

  const row = sessionRes.data;
  const host = Array.isArray(row.host) ? row.host[0] : row.host;

  if (viewerId) {
    await supabase.from('live_session_participants').upsert(
      {
        session_id: sessionId,
        user_id: viewerId,
        role: viewerId === row.host_id ? 'host' : 'participant',
      },
      { onConflict: 'session_id,user_id', ignoreDuplicates: true },
    );
  }

  const participants: LiveParticipant[] = (partRes.data ?? []).map((p) => {
    const prof = Array.isArray(p.profile) ? p.profile[0] : p.profile;
    return {
      sessionId: p.session_id,
      userId: p.user_id,
      role: p.role,
      handRaised: p.hand_raised,
      profile: {
        id: prof?.id ?? p.user_id,
        displayName: prof?.display_name || prof?.username || 'Participant',
        username: prof?.username || 'participant',
        avatarUrl: prof?.avatar_url ?? null,
        primaryRole: prof?.primary_role ?? 'learner',
      },
    };
  });

  const messages: LiveChatMessage[] = (msgRes.data ?? []).map((m) => {
    const sender = Array.isArray(m.sender) ? m.sender[0] : m.sender;
    return {
      id: m.id,
      sessionId: m.session_id,
      senderId: m.sender_id,
      sender: {
        id: sender?.id ?? m.sender_id,
        displayName: sender?.display_name || sender?.username || 'Participant',
        username: sender?.username || 'participant',
        avatarUrl: sender?.avatar_url ?? null,
        primaryRole: sender?.primary_role ?? 'learner',
      },
      body: m.body,
      createdAt: m.created_at,
    };
  });

  return {
    session: {
      id: row.id,
      hostId: row.host_id,
      host: {
        id: host?.id ?? row.host_id,
        displayName: host?.display_name || host?.username || 'Host',
        username: host?.username || 'host',
        avatarUrl: host?.avatar_url ?? null,
        primaryRole: host?.primary_role ?? 'mentor',
      },
      title: row.title,
      topic: row.topic,
      roomLabel: row.topic || 'Virtual Classroom',
      scheduledAt: row.scheduled_at,
      status: row.status,
      isMentorModerated: row.is_mentor_moderated,
      recordingUrl: row.recording_url,
      thumbnailUrl: '/src/assets/images/nigerian_live_mentor_1797094461408.jpg',
      participantsCount: Math.max(1, participants.length),
      viewerReminderSet: false,
    },
    participants,
    messages,
  };
}

export async function endLiveSession(
  sessionId: string,
  recordingUrl?: string | null,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || sessionId.startsWith('preview-')) return;

  const patch: { status: 'ended'; recording_url?: string } = { status: 'ended' };
  if (recordingUrl && !recordingUrl.startsWith('blob:')) {
    patch.recording_url = recordingUrl;
  }

  const { error } = await supabase.from('live_sessions').update(patch).eq('id', sessionId);
  if (error) throw error;
}

export async function toggleRaiseHand(
  sessionId: string,
  userId: string,
  handRaised: boolean,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from('live_session_participants')
    .update({ hand_raised: handRaised })
    .eq('session_id', sessionId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function sendClassroomChatMessage(params: {
  sessionId: string;
  senderId: string;
  senderSummary: AuthorSummary;
  body: string;
}): Promise<LiveChatMessage> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const { data, error } = await supabase
    .from('live_session_messages')
    .insert({
      session_id: params.sessionId,
      sender_id: params.senderId,
      body: params.body.trim(),
    })
    .select('id, session_id, sender_id, body, created_at')
    .single();

  if (error) throw error;

  return {
    id: data.id,
    sessionId: data.session_id,
    senderId: data.sender_id,
    sender: params.senderSummary,
    body: data.body,
    createdAt: data.created_at,
  };
}

export function subscribeClassroomChat(
  sessionId: string,
  onNewMessage: (msg: LiveChatMessage) => void,
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const client = supabase;

  const channel = client
    .channel(`live-chat-${sessionId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'live_session_messages',
        filter: `session_id=eq.${sessionId}`,
      },
      async (payload) => {
        const rec = payload.new as {
          id: string;
          session_id: string;
          sender_id: string;
          body: string;
          created_at: string;
        };

        const { data: sender } = await client
          .from('profiles')
          .select('id, display_name, username, avatar_url, primary_role')
          .eq('id', rec.sender_id)
          .maybeSingle();

        onNewMessage({
          id: rec.id,
          sessionId: rec.session_id,
          senderId: rec.sender_id,
          sender: {
            id: sender?.id ?? rec.sender_id,
            displayName: sender?.display_name || sender?.username || 'Participant',
            username: sender?.username || 'participant',
            avatarUrl: sender?.avatar_url ?? null,
            primaryRole: sender?.primary_role ?? 'learner',
          },
          body: rec.body,
          createdAt: rec.created_at,
        });
      },
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
