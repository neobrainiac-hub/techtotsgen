import { z } from 'zod';
import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AuthorSummary,
  CommunityChatMessage,
  CommunityDiscussion,
  CommunityMember,
  CommunitySummary,
  ModerationQueueItem,
} from '../types/domain';
import { PRESET_AVATARS } from './onboardingService';

export const createCommunitySchema = z.object({
  name: z.string().trim().min(3, 'Community name must be at least 3 characters.').max(64),
  description: z
    .string()
    .trim()
    .min(10, 'Provide a short description (at least 10 characters).')
    .max(280),
  category: z.enum(['stem', 'coding', 'design', 'faith', 'general']).default('stem'),
  isPrivate: z.boolean().default(false),
  youthSafeOnly: z.boolean().default(true),
  requirePostApproval: z.boolean().default(false),
});

export const createDiscussionSchema = z.object({
  title: z.string().trim().min(4, 'Discussion title must be at least 4 characters.').max(140),
  body: z.string().trim().min(6, 'Please share details or a question for the community.').max(2000),
});

export const COMMUNITY_CHANNELS = ['hardware-lab', 'python-help', 'showcase-prep'] as const;

export function slugifyCommunityName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || `community-${Date.now()}`;
}

export const PREVIEW_COMMUNITIES: CommunitySummary[] = [
  {
    id: 'preview-comm-robotics',
    slug: 'young-builders-guild',
    name: 'Young Builders Guild',
    description: 'Hardware prototypes, robotics kits, and weekly mentor code reviews.',
    category: 'stem',
    coverUrl: '/src/assets/images/nigerian_makerspace_lab_1797094461772.jpg',
    isPrivate: false,
    youthSafeOnly: true,
    requirePostApproval: false,
    createdBy: 'preview-amara',
    createdAt: new Date(Date.now() - 30 * 86400 * 1000).toISOString(),
    membersCount: 4820,
    viewerMembershipStatus: 'active',
    viewerRole: 'owner',
  },
  {
    id: 'preview-comm-design',
    slug: 'creative-code-studio',
    name: 'Creative Code Studio',
    description: 'UI systems, generative art, and interactive web experiments.',
    category: 'design',
    coverUrl: '/src/assets/images/community_creative_code_1797091596776.jpg',
    isPrivate: false,
    youthSafeOnly: true,
    requirePostApproval: false,
    createdBy: 'preview-david',
    createdAt: new Date(Date.now() - 22 * 86400 * 1000).toISOString(),
    membersCount: 2310,
    viewerMembershipStatus: 'none',
    viewerRole: 'none',
  },
  {
    id: 'preview-comm-faith',
    slug: 'faith-scripture-circle',
    name: 'Faith & Scripture Circle',
    description: 'Weekly Bible reading plans, study notes, and encouraging discussions.',
    category: 'faith',
    coverUrl: '/src/assets/images/community_faith_scripture_1797091596804.jpg',
    isPrivate: false,
    youthSafeOnly: true,
    requirePostApproval: true,
    createdBy: 'preview-david',
    createdAt: new Date(Date.now() - 15 * 86400 * 1000).toISOString(),
    membersCount: 1540,
    viewerMembershipStatus: 'none',
    viewerRole: 'none',
  },
];

export const PREVIEW_DISCUSSIONS: Record<string, CommunityDiscussion[]> = {
  'preview-comm-robotics': [
    {
      id: 'disc-1',
      communityId: 'preview-comm-robotics',
      authorId: 'preview-david',
      author: {
        id: 'preview-david',
        displayName: 'David Kim',
        username: 'david_py',
        avatarUrl: PRESET_AVATARS[1].url,
        primaryRole: 'mentor',
      },
      title: 'Best beginner microcontroller for Python?',
      body: 'Comparing RP2040, ESP32-S3, and micro:bit v2 for classroom robotics kits running CircuitPython.',
      isPinned: true,
      isLocked: false,
      repliesCount: 14,
      createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    },
    {
      id: 'disc-2',
      communityId: 'preview-comm-robotics',
      authorId: 'preview-amara',
      author: {
        id: 'preview-amara',
        displayName: 'Amara Okafor',
        username: 'amara_robotics',
        avatarUrl: PRESET_AVATARS[0].url,
        primaryRole: 'creator',
      },
      title: 'PWM Servo Calibration Safety Checklist',
      body: 'Always set joint min/max bounds in code before powering the external 5V rail during first boot.',
      isPinned: false,
      isLocked: false,
      repliesCount: 8,
      createdAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
    },
  ],
};

export const PREVIEW_CHAT_MESSAGES: CommunityChatMessage[] = [
  {
    id: 'msg-1',
    communityId: 'preview-comm-robotics',
    channelName: 'hardware-lab',
    senderId: 'preview-amara',
    sender: {
      id: 'preview-amara',
      displayName: 'Amara Okafor',
      username: 'amara_robotics',
      avatarUrl: PRESET_AVATARS[0].url,
      primaryRole: 'creator',
    },
    body: 'Anyone testing the servo telemetry script tonight?',
    createdAt: new Date(Date.now() - 14 * 60 * 1000).toISOString(),
  },
  {
    id: 'msg-2',
    communityId: 'preview-comm-robotics',
    channelName: 'python-help',
    senderId: 'preview-david',
    sender: {
      id: 'preview-david',
      displayName: 'David Kim',
      username: 'david_py',
      avatarUrl: PRESET_AVATARS[1].url,
      primaryRole: 'mentor',
    },
    body: 'Remember to wrap serial reads in a try/except block so disconnects recover cleanly.',
    createdAt: new Date(Date.now() - 32 * 60 * 1000).toISOString(),
  },
];

export const PREVIEW_MEMBERS: CommunityMember[] = [
  {
    communityId: 'preview-comm-robotics',
    userId: 'preview-jordan',
    role: 'owner',
    status: 'active',
    joinedAt: new Date(Date.now() - 25 * 86400 * 1000).toISOString(),
    profile: {
      id: 'preview-jordan',
      displayName: 'Jordan Cole',
      username: 'jordan_builds',
      avatarUrl: PRESET_AVATARS[2].url,
      primaryRole: 'learner',
    },
  },
  {
    communityId: 'preview-comm-robotics',
    userId: 'preview-amara',
    role: 'moderator',
    status: 'active',
    joinedAt: new Date(Date.now() - 20 * 86400 * 1000).toISOString(),
    profile: {
      id: 'preview-amara',
      displayName: 'Amara Okafor',
      username: 'amara_robotics',
      avatarUrl: PRESET_AVATARS[0].url,
      primaryRole: 'creator',
    },
  },
  {
    communityId: 'preview-comm-robotics',
    userId: 'preview-david',
    role: 'member',
    status: 'active',
    joinedAt: new Date(Date.now() - 12 * 86400 * 1000).toISOString(),
    profile: {
      id: 'preview-david',
      displayName: 'David Kim',
      username: 'david_py',
      avatarUrl: PRESET_AVATARS[1].url,
      primaryRole: 'mentor',
    },
  },
];

export const PREVIEW_MOD_QUEUE: ModerationQueueItem[] = [
  {
    id: 'mod-q-1',
    targetType: 'post',
    targetId: 'mod-post-pending-1',
    summary: 'External link flagged by auto-safety filter in #python-help.',
    channelLabel: '#python-help',
    authorName: 'David Kim',
    createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
  },
];

export async function fetchCommunitiesDirectory(
  viewerId?: string | null,
): Promise<{ communities: CommunitySummary[]; isLive: boolean }> {
  if (!isSupabaseConfigured || !supabase) {
    return { communities: PREVIEW_COMMUNITIES, isLive: false };
  }

  const { data: comms, error } = await supabase
    .from('communities')
    .select(
      'id, slug, name, description, category, cover_url, is_private, youth_safe_only, require_post_approval, created_by, created_at',
    )
    .order('created_at', { ascending: false });

  if (error) {
    if (isSchemaMissingError(error)) {
      return { communities: PREVIEW_COMMUNITIES, isLive: false };
    }
    throw error;
  }
  if (!comms || comms.length === 0) {
    return { communities: [], isLive: true };
  }

  const commIds = comms.map((c) => c.id);
  const [countsRes, myMembershipsRes] = await Promise.all([
    supabase.rpc('get_community_member_counts', { p_community_ids: commIds }),
    viewerId
      ? supabase
          .from('community_memberships')
          .select('community_id, role, status')
          .eq('user_id', viewerId)
          .in('community_id', commIds)
      : Promise.resolve({ data: [] as Array<{ community_id: string; role: CommunitySummary['viewerRole']; status: CommunitySummary['viewerMembershipStatus'] }> }),
  ]);

  const countByComm = new Map<string, number>();
  if (Array.isArray(countsRes.data)) {
    for (const row of countsRes.data as Array<{ community_id: string; active_count: number | string }>) {
      countByComm.set(row.community_id, Number(row.active_count ?? 1));
    }
  } else if (viewerId) {
    // Fallback if get_community_member_counts RPC is not deployed yet
    const { data: memberships } = await supabase
      .from('community_memberships')
      .select('community_id, status')
      .in('community_id', commIds)
      .eq('status', 'active');
    for (const m of memberships ?? []) {
      countByComm.set(m.community_id, (countByComm.get(m.community_id) ?? 0) + 1);
    }
  }

  const viewerMembership = new Map<
    string,
    { status: CommunitySummary['viewerMembershipStatus']; role: CommunitySummary['viewerRole'] }
  >();

  for (const m of myMembershipsRes.data ?? []) {
    viewerMembership.set(m.community_id, {
      status: m.status,
      role: m.role,
    });
  }

  return {
    communities: comms.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      category: c.category,
      coverUrl: c.cover_url,
      isPrivate: c.is_private,
      youthSafeOnly: c.youth_safe_only,
      requirePostApproval: Boolean(c.require_post_approval),
      createdBy: c.created_by,
      createdAt: c.created_at,
      membersCount: countByComm.get(c.id) ?? 1,
      viewerMembershipStatus: viewerMembership.get(c.id)?.status ?? 'none',
      viewerRole: viewerMembership.get(c.id)?.role ?? 'none',
    })),
    isLive: true,
  };
}

export async function fetchCommunityBySlug(
  slug: string,
  viewerId?: string | null,
): Promise<{ community: CommunitySummary | null; isLive: boolean }> {
  if (!isSupabaseConfigured || !supabase) {
    const match = PREVIEW_COMMUNITIES.find((c) => c.slug === slug) ?? PREVIEW_COMMUNITIES[0];
    return { community: match, isLive: false };
  }

  const { data: c, error } = await supabase
    .from('communities')
    .select(
      'id, slug, name, description, category, cover_url, is_private, youth_safe_only, require_post_approval, created_by, created_at',
    )
    .eq('slug', slug)
    .maybeSingle();

  if (error) {
    if (isSchemaMissingError(error)) {
      const match = PREVIEW_COMMUNITIES.find((c) => c.slug === slug) ?? PREVIEW_COMMUNITIES[0];
      return { community: match, isLive: false };
    }
    throw error;
  }
  if (!c) return { community: null, isLive: true };

  const [countsRes, mineRes] = await Promise.all([
    supabase.rpc('get_community_member_counts', { p_community_ids: [c.id] }),
    viewerId
      ? supabase
          .from('community_memberships')
          .select('role, status')
          .eq('community_id', c.id)
          .eq('user_id', viewerId)
          .maybeSingle()
      : Promise.resolve({ data: null as { role: CommunitySummary['viewerRole']; status: CommunitySummary['viewerMembershipStatus'] } | null }),
  ]);

  let activeCount = 0;
  if (Array.isArray(countsRes.data) && countsRes.data.length > 0) {
    activeCount = Number((countsRes.data[0] as { active_count?: number | string }).active_count ?? 1);
  } else if (viewerId) {
    const { data: memberships } = await supabase
      .from('community_memberships')
      .select('status')
      .eq('community_id', c.id)
      .eq('status', 'active');
    activeCount = (memberships ?? []).length;
  }
  const mine = mineRes.data ?? undefined;

  return {
    community: {
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      category: c.category,
      coverUrl: c.cover_url,
      isPrivate: c.is_private,
      youthSafeOnly: c.youth_safe_only,
      requirePostApproval: Boolean(c.require_post_approval),
      createdBy: c.created_by,
      createdAt: c.created_at,
      membersCount: activeCount || 1,
      viewerMembershipStatus: mine?.status ?? 'none',
      viewerRole: mine?.role ?? 'none',
    },
    isLive: true,
  };
}

export async function createCommunity(params: {
  name: string;
  description: string;
  category: string;
  isPrivate: boolean;
  youthSafeOnly: boolean;
  requirePostApproval: boolean;
  createdBy: string;
}): Promise<CommunitySummary> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const slug = `${slugifyCommunityName(params.name)}-${Math.random().toString(36).slice(2, 6)}`;
  const defaultCover =
    params.category === 'faith'
      ? '/src/assets/images/community_faith_scripture_1797091596804.jpg'
      : params.category === 'design'
        ? '/src/assets/images/community_creative_code_1797091596776.jpg'
        : '/src/assets/images/nigerian_makerspace_lab_1797094461772.jpg';

  const { data, error } = await supabase
    .from('communities')
    .insert({
      slug,
      name: params.name.trim(),
      description: params.description.trim(),
      category: params.category,
      cover_url: defaultCover,
      is_private: params.isPrivate,
      youth_safe_only: params.youthSafeOnly,
      require_post_approval: params.requirePostApproval,
      created_by: params.createdBy,
    })
    .select(
      'id, slug, name, description, category, cover_url, is_private, youth_safe_only, require_post_approval, created_by, created_at',
    )
    .single();

  if (error) throw error;

  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    description: data.description,
    category: data.category,
    coverUrl: data.cover_url,
    isPrivate: data.is_private,
    youthSafeOnly: data.youth_safe_only,
    requirePostApproval: Boolean(data.require_post_approval),
    createdBy: data.created_by,
    createdAt: data.created_at,
    membersCount: 1,
    viewerMembershipStatus: 'active',
    viewerRole: 'owner',
  };
}

export async function toggleJoinCommunity(
  communityId: string,
  userId: string,
  currentStatus: CommunitySummary['viewerMembershipStatus'],
): Promise<CommunitySummary['viewerMembershipStatus']> {
  if (currentStatus === 'banned') {
    throw new Error('You cannot rejoin this community because your membership was banned.');
  }

  if (!isSupabaseConfigured || !supabase || communityId.startsWith('preview-')) {
    return currentStatus === 'active' ? 'none' : 'active';
  }

  if (currentStatus === 'active' || currentStatus === 'pending') {
    const { error } = await supabase
      .from('community_memberships')
      .delete()
      .eq('community_id', communityId)
      .eq('user_id', userId);
    if (error) throw error;
    return 'none';
  }

  const { data, error } = await supabase.rpc('join_community', {
    p_community_id: communityId,
  });
  if (error) throw error;
  return (data as CommunitySummary['viewerMembershipStatus']) ?? 'active';
}

export async function fetchCommunityDiscussions(
  communityId: string,
): Promise<CommunityDiscussion[]> {
  if (!isSupabaseConfigured || !supabase) {
    return PREVIEW_DISCUSSIONS[communityId] ?? PREVIEW_DISCUSSIONS['preview-comm-robotics'];
  }

  const { data, error } = await supabase
    .from('community_discussions')
    .select(
      'id, community_id, author_id, title, body, is_pinned, is_locked, created_at, author:profiles!community_discussions_author_id_fkey(id, display_name, username, avatar_url, primary_role)',
    )
    .eq('community_id', communityId)
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;

  const rows = data ?? [];
  if (rows.length === 0) return [];

  const discussionIds = rows.map((row) => row.id);
  const replyCountMap = new Map<string, number>();

  const countsRes = await supabase.rpc('get_discussion_reply_counts', {
    p_discussion_ids: discussionIds,
  });

  if (!countsRes.error && Array.isArray(countsRes.data)) {
    for (const entry of countsRes.data as Array<{
      discussion_id: string;
      reply_count: number | string;
    }>) {
      replyCountMap.set(String(entry.discussion_id), Number(entry.reply_count) || 0);
    }
  } else if (
    countsRes.error &&
    (isSchemaMissingError(countsRes.error) || countsRes.error.code === 'PGRST202')
  ) {
    const { data: commentRows, error: commentErr } = await supabase
      .from('comments')
      .select('target_id')
      .eq('target_type', 'discussion')
      .eq('moderation_status', 'approved')
      .in('target_id', discussionIds);
    if (commentErr) throw commentErr;
    for (const c of commentRows ?? []) {
      const tid = String(c.target_id);
      replyCountMap.set(tid, (replyCountMap.get(tid) ?? 0) + 1);
    }
  } else if (countsRes.error) {
    throw countsRes.error;
  }

  return rows.map((row) => {
    const author = Array.isArray(row.author) ? row.author[0] : row.author;
    return {
      id: row.id,
      communityId: row.community_id,
      authorId: row.author_id,
      author: {
        id: author?.id ?? row.author_id,
        displayName: author?.display_name || author?.username || 'Member',
        username: author?.username || 'member',
        avatarUrl: author?.avatar_url ?? null,
        primaryRole: author?.primary_role ?? 'learner',
      },
      title: row.title,
      body: row.body,
      isPinned: row.is_pinned,
      isLocked: row.is_locked,
      repliesCount: replyCountMap.get(row.id) ?? 0,
      createdAt: row.created_at,
    };
  });
}

export async function createCommunityDiscussion(params: {
  communityId: string;
  authorId: string;
  authorSummary: AuthorSummary;
  title: string;
  body: string;
}): Promise<CommunityDiscussion> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const { data, error } = await supabase
    .from('community_discussions')
    .insert({
      community_id: params.communityId,
      author_id: params.authorId,
      title: params.title.trim(),
      body: params.body.trim(),
    })
    .select('id, community_id, author_id, title, body, is_pinned, is_locked, created_at')
    .single();

  if (error) throw error;

  return {
    id: data.id,
    communityId: data.community_id,
    authorId: data.author_id,
    author: params.authorSummary,
    title: data.title,
    body: data.body,
    isPinned: data.is_pinned,
    isLocked: data.is_locked,
    repliesCount: 0,
    createdAt: data.created_at,
  };
}

export async function fetchCommunityChatMessages(
  communityId: string,
  channelName: string,
): Promise<CommunityChatMessage[]> {
  if (!isSupabaseConfigured || !supabase) {
    return PREVIEW_CHAT_MESSAGES.filter(
      (m) => m.channelName === channelName || communityId === 'preview-comm-robotics',
    ).filter((m) => m.channelName === channelName);
  }

  const { data, error } = await supabase
    .from('messages')
    .select(
      'id, community_id, channel_name, sender_id, body, created_at, sender:profiles!messages_sender_id_fkey(id, display_name, username, avatar_url, primary_role)',
    )
    .eq('community_id', communityId)
    .eq('channel_name', channelName)
    .order('created_at', { ascending: true })
    .limit(60);

  if (error) throw error;

  return (data ?? []).map((row) => {
    const sender = Array.isArray(row.sender) ? row.sender[0] : row.sender;
    return {
      id: row.id,
      communityId: row.community_id ?? communityId,
      channelName: row.channel_name || channelName,
      senderId: row.sender_id,
      sender: {
        id: sender?.id ?? row.sender_id,
        displayName: sender?.display_name || sender?.username || 'Member',
        username: sender?.username || 'member',
        avatarUrl: sender?.avatar_url ?? null,
        primaryRole: sender?.primary_role ?? 'learner',
      },
      body: row.body,
      createdAt: row.created_at,
    };
  });
}

export async function sendCommunityChatMessage(params: {
  communityId: string;
  channelName: string;
  senderId: string;
  senderSummary: AuthorSummary;
  body: string;
}): Promise<CommunityChatMessage> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const { data, error } = await supabase
    .from('messages')
    .insert({
      community_id: params.communityId,
      channel_name: params.channelName,
      sender_id: params.senderId,
      body: params.body.trim(),
    })
    .select('id, community_id, channel_name, sender_id, body, created_at')
    .single();

  if (error) throw error;

  return {
    id: data.id,
    communityId: data.community_id ?? params.communityId,
    channelName: data.channel_name || params.channelName,
    senderId: data.sender_id,
    sender: params.senderSummary,
    body: data.body,
    createdAt: data.created_at,
  };
}

export function subscribeCommunityChat(
  communityId: string,
  channelName: string,
  onNewMessage: (msg: CommunityChatMessage) => void,
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const client = supabase;

  const channel = client
    .channel(`comm-chat-${communityId}-${channelName}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `community_id=eq.${communityId}`,
      },
      async (payload) => {
        const rec = payload.new as {
          id: string;
          community_id: string;
          channel_name?: string;
          sender_id: string;
          body: string;
          created_at: string;
        };
        if ((rec.channel_name || 'general') !== channelName) return;

        const { data: sender } = await client
          .from('profiles')
          .select('id, display_name, username, avatar_url, primary_role')
          .eq('id', rec.sender_id)
          .maybeSingle();

        onNewMessage({
          id: rec.id,
          communityId: rec.community_id,
          channelName: rec.channel_name || channelName,
          senderId: rec.sender_id,
          sender: {
            id: sender?.id ?? rec.sender_id,
            displayName: sender?.display_name || sender?.username || 'Member',
            username: sender?.username || 'member',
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

export async function fetchCommunityManagementData(communityId: string): Promise<{
  members: CommunityMember[];
  queue: ModerationQueueItem[];
}> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      members: PREVIEW_MEMBERS,
      queue: PREVIEW_MOD_QUEUE,
    };
  }

  const [membersRes, pendingPostsRes] = await Promise.all([
    supabase
      .from('community_memberships')
      .select(
        'community_id, user_id, role, status, joined_at, profile:profiles!community_memberships_user_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .eq('community_id', communityId)
      .order('joined_at', { ascending: true }),
    supabase
      .from('posts')
      .select(
        'id, body, created_at, author:profiles!posts_author_id_fkey(display_name, username)',
      )
      .eq('community_id', communityId)
      .eq('moderation_status', 'pending')
      .order('created_at', { ascending: false }),
  ]);

  if (membersRes.error) throw membersRes.error;

  const members: CommunityMember[] = (membersRes.data ?? []).map((m) => {
    const p = Array.isArray(m.profile) ? m.profile[0] : m.profile;
    return {
      communityId: m.community_id,
      userId: m.user_id,
      role: m.role,
      status: m.status,
      joinedAt: m.joined_at,
      profile: {
        id: p?.id ?? m.user_id,
        displayName: p?.display_name || p?.username || 'Member',
        username: p?.username || 'member',
        avatarUrl: p?.avatar_url ?? null,
        primaryRole: p?.primary_role ?? 'learner',
      },
    };
  });

  const queue: ModerationQueueItem[] = (pendingPostsRes.data ?? []).map((post) => {
    const a = Array.isArray(post.author) ? post.author[0] : post.author;
    return {
      id: post.id,
      targetType: 'post',
      targetId: post.id,
      summary: post.body,
      channelLabel: 'Community Feed',
      authorName: a?.display_name || a?.username || 'Member',
      createdAt: post.created_at,
    };
  });

  return { members, queue };
}

export async function updateMemberRoleOrStatus(
  communityId: string,
  userId: string,
  updates: Partial<{ role: 'member' | 'moderator'; status: 'active' | 'banned' }>,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from('community_memberships')
    .update(updates)
    .eq('community_id', communityId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function moderateCommunityPost(
  postId: string,
  _moderatorId: string,
  action: 'approve' | 'remove',
  notes?: string,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error: logErr } = await supabase.rpc('moderate_community_post', {
    p_post_id: postId,
    p_action: action,
    p_notes: (notes ?? `Community moderation queue action: ${action}`).trim(),
  });
  if (logErr) throw logErr;
}

export async function updateCommunitySettings(
  communityId: string,
  updates: Partial<{
    youthSafeOnly: boolean;
    requirePostApproval: boolean;
    isPrivate: boolean;
  }>,
  viewerRole?: CommunitySummary['viewerRole'],
): Promise<void> {
  if (viewerRole !== undefined && viewerRole !== 'owner' && updates.isPrivate !== undefined) {
    throw new Error('Only the community owner can change community privacy or identity settings.');
  }

  if (!isSupabaseConfigured || !supabase) return;
  const payload: Record<string, boolean> = {};
  if (updates.youthSafeOnly !== undefined) payload.youth_safe_only = updates.youthSafeOnly;
  if (updates.requirePostApproval !== undefined) {
    payload.require_post_approval = updates.requirePostApproval;
  }
  if (updates.isPrivate !== undefined) payload.is_private = updates.isPrivate;

  if (Object.keys(payload).length === 0) return;

  const { error } = await supabase
    .from('communities')
    .update(payload)
    .eq('id', communityId);
  if (error) throw error;
}
