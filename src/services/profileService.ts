import { z } from 'zod';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  ArcadeAchievement,
  BlockedAccountEntry,
  FeedPost,
  PrimaryRole,
  ProfileBundle,
  ProfileNetworkEntry,
  ProfileSavedEntry,
  UserPreferences,
  UserProfile,
} from '../types/domain';
import { PRESET_AVATARS, USERNAME_REGEX } from './onboardingService';

export const editProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters.')
    .max(80, 'Display name must be 80 characters or fewer.'),
  username: z
    .string()
    .trim()
    .regex(
      USERNAME_REGEX,
      'Username must be 3–20 characters using letters, numbers, and underscores only.',
    ),
  bio: z.string().trim().max(240, 'Bio must be 240 characters or fewer.').default(''),
});

export const PREVIEW_PUBLIC_PROFILES: Record<string, ProfileBundle> = {
  jordan_ui: {
    profile: {
      id: 'preview-creator-jordan',
      username: 'jordan_ui',
      firstName: 'Jordan',
      lastName: 'Cole',
      displayName: 'Jordan Cole',
      bio: 'Robotics lead & youth mentor building open-source hardware kits and faith-centered STEM study guides.',
      avatarUrl: PRESET_AVATARS[0].url,
      dateOfBirth: null,
      isMinor: false,
      primaryRole: 'mentor',
      platformRole: 'user',
      onboardingCompleted: true,
    },
    followersCount: 342,
    followingCount: 128,
    projectsCount: 4,
    viewerIsFollowing: false,
    viewerHasBlocked: false,
    posts: [
      {
        id: 'preview-prof-post-1',
        authorId: 'preview-creator-jordan',
        author: {
          id: 'preview-creator-jordan',
          displayName: 'Jordan Cole',
          username: 'jordan_ui',
          avatarUrl: PRESET_AVATARS[0].url,
          primaryRole: 'mentor',
        },
        communityId: null,
        communityName: 'Young Builders Guild',
        title: 'Autonomous Rover Kit v2 — Milestone 3',
        body: 'Published the Python pathfinding controller and ultrasonic calibration notes for our Spring Showcase team.',
        mediaUrls: [],
        topicTags: ['robotics', 'python'],
        isAnnouncement: false,
        visibility: 'public',
        moderationStatus: 'approved',
        createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        likesCount: 24,
        commentsCount: 5,
        savesCount: 9,
        viewerHasLiked: false,
        viewerHasSaved: false,
      },
    ],
    savedItems: [
      {
        id: 'preview-saved-1',
        itemType: 'resource',
        title: 'MicroPython Robotics Handbook (PDF)',
        subtitle: 'Saved from Resources · David Kim',
        targetPath: '/resources',
        savedAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
      },
      {
        id: 'preview-saved-2',
        itemType: 'bible',
        title: 'Proverbs 3:5–6 · WEB',
        subtitle: 'Saved from Bible Hub',
        targetPath: '/bible/read/proverbs/3',
        savedAt: new Date(Date.now() - 28 * 3600 * 1000).toISOString(),
      },
    ],
    achievements: [
      {
        id: 'preview-ach-p1',
        slug: '7-day-logic-streak',
        title: '7-Day Logic Streak',
        description: 'Completed a full week of logic circuits & daily reading.',
        xpReward: 150,
        icon: 'local_fire_department',
        earnedAt: new Date(Date.now() - 3 * 86400 * 1000).toISOString(),
      },
      {
        id: 'preview-ach-p2',
        slug: 'hardware-mentor',
        title: 'Hardware Mentor',
        description: 'Reviewed 10+ student robotics builds and showcase decks.',
        xpReward: 250,
        icon: 'precision_manufacturing',
        earnedAt: new Date(Date.now() - 7 * 86400 * 1000).toISOString(),
      },
    ],
    network: [
      {
        id: 'preview-amara',
        displayName: 'Amara Osei',
        username: 'amara_robotics',
        avatarUrl: PRESET_AVATARS[1].url,
        primaryRole: 'creator',
        isMutual: true,
        isFollowing: true,
      },
      {
        id: 'preview-david',
        displayName: 'David Kim',
        username: 'david_py',
        avatarUrl: PRESET_AVATARS[2].url,
        primaryRole: 'mentor',
        isMutual: true,
        isFollowing: true,
      },
    ],
    isLive: false,
  },
};

const STORAGE_BLOCKS_KEY = 'ttg_preview_blocked_accounts';

function readPreviewBlocks(): BlockedAccountEntry[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_BLOCKS_KEY);
    if (!raw) {
      return [
        {
          blockedId: 'preview-spam-bot',
          username: 'spam_bot_99',
          displayName: 'Spam Account 99',
          blockedAt: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
        },
      ];
    }
    return JSON.parse(raw) as BlockedAccountEntry[];
  } catch {
    return [];
  }
}

function writePreviewBlocks(items: BlockedAccountEntry[]): void {
  try {
    sessionStorage.setItem(STORAGE_BLOCKS_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export async function fetchProfileBundle(
  targetUsername: string | undefined,
  viewerId: string | null | undefined,
  viewerProfile: UserProfile | null,
): Promise<ProfileBundle | null> {
  const client = supabase;
  const cleanedTarget = targetUsername?.trim().toLowerCase();

  if (!isSupabaseConfigured || !client) {
    if (cleanedTarget && PREVIEW_PUBLIC_PROFILES[cleanedTarget]) {
      return PREVIEW_PUBLIC_PROFILES[cleanedTarget];
    }
    const base = PREVIEW_PUBLIC_PROFILES.jordan_ui;
    if (!viewerProfile) return base;
    return {
      ...base,
      profile: viewerProfile,
    };
  }

  let profileRow: Record<string, unknown> | null = null;
  if (cleanedTarget) {
    const { data } = await client
      .from('profiles')
      .select('*')
      .ilike('username', cleanedTarget)
      .maybeSingle();
    profileRow = (data as Record<string, unknown> | null) ?? null;
  } else if (viewerId) {
    const { data } = await client
      .from('profiles')
      .select('*')
      .eq('id', viewerId)
      .maybeSingle();
    profileRow = (data as Record<string, unknown> | null) ?? null;
  }

  if (!profileRow) {
    if (cleanedTarget && PREVIEW_PUBLIC_PROFILES[cleanedTarget]) {
      return PREVIEW_PUBLIC_PROFILES[cleanedTarget];
    }
    if (!cleanedTarget && viewerProfile) {
      return {
        ...PREVIEW_PUBLIC_PROFILES.jordan_ui,
        profile: viewerProfile,
        isLive: true,
      };
    }
    return null;
  }

  const targetId = String(profileRow.id);
  const mappedProfile: UserProfile = {
    id: targetId,
    username: typeof profileRow.username === 'string' ? profileRow.username : '',
    firstName: typeof profileRow.first_name === 'string' ? profileRow.first_name : '',
    lastName: typeof profileRow.last_name === 'string' ? profileRow.last_name : '',
    displayName: typeof profileRow.display_name === 'string' ? profileRow.display_name : '',
    bio: typeof profileRow.bio === 'string' ? profileRow.bio : '',
    avatarUrl: typeof profileRow.avatar_url === 'string' ? profileRow.avatar_url : null,
    dateOfBirth: typeof profileRow.date_of_birth === 'string' ? profileRow.date_of_birth : null,
    isMinor: Boolean(profileRow.is_minor),
    primaryRole: (profileRow.primary_role as PrimaryRole) || 'learner',
    platformRole: (profileRow.platform_role as UserProfile['platformRole']) || 'user',
    onboardingCompleted: Boolean(profileRow.onboarding_completed),
  };

  const isOwn = Boolean(viewerId && viewerId === targetId);

  const [
    postsRes,
    followersRes,
    followingRes,
    projectsRes,
    userAchRes,
    savedRes,
    bibleBookmarksRes,
    blockCheckRes,
  ] = await Promise.all([
    client
      .from('posts')
      .select('*, community:communities(name, slug)')
      .eq('author_id', targetId)
      .eq('moderation_status', 'approved')
      .order('created_at', { ascending: false })
      .limit(20),
    client
      .from('follows')
      .select(
        'follower_id, follower:profiles!follows_follower_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .eq('following_id', targetId),
    client
      .from('follows')
      .select(
        'following_id, following:profiles!follows_following_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .eq('follower_id', targetId),
    client.from('projects').select('id', { count: 'exact', head: true }).eq('owner_id', targetId),
    client
      .from('user_achievements')
      .select('earned_at, achievement:achievements(id, slug, title, description, xp_reward, icon)')
      .eq('user_id', targetId),
    isOwn
      ? client
          .from('saved_items')
          .select('id, item_type, item_id, created_at')
          .eq('user_id', targetId)
          .order('created_at', { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [], error: null }),
    isOwn
      ? client
          .from('bible_bookmarks')
          .select('id, book_name, chapter, verse, translation, created_at')
          .eq('user_id', targetId)
          .order('created_at', { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [], error: null }),
    viewerId && !isOwn
      ? client
          .from('user_blocks')
          .select('blocked_id')
          .eq('blocker_id', viewerId)
          .eq('blocked_id', targetId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const followerRows = followersRes.data ?? [];
  const followingRows = followingRes.data ?? [];
  const followingIdSet = new Set(followingRows.map((r) => String(r.following_id)));
  const followerIdSet = new Set(followerRows.map((r) => String(r.follower_id)));

  const networkMap = new Map<string, ProfileNetworkEntry>();
  for (const row of followerRows) {
    const prof = (Array.isArray(row.follower) ? row.follower[0] : row.follower) as
      | Record<string, unknown>
      | undefined;
    const pid = String(row.follower_id);
    if (!prof) continue;
    networkMap.set(pid, {
      id: pid,
      displayName: String(prof.display_name || prof.username || 'Builder'),
      username: String(prof.username || 'builder'),
      avatarUrl: typeof prof.avatar_url === 'string' ? prof.avatar_url : null,
      primaryRole: (prof.primary_role as PrimaryRole) || 'learner',
      isFollowing: followingIdSet.has(pid),
      isMutual: followingIdSet.has(pid),
    });
  }
  for (const row of followingRows) {
    const prof = (Array.isArray(row.following) ? row.following[0] : row.following) as
      | Record<string, unknown>
      | undefined;
    const pid = String(row.following_id);
    if (!prof || networkMap.has(pid)) continue;
    networkMap.set(pid, {
      id: pid,
      displayName: String(prof.display_name || prof.username || 'Builder'),
      username: String(prof.username || 'builder'),
      avatarUrl: typeof prof.avatar_url === 'string' ? prof.avatar_url : null,
      primaryRole: (prof.primary_role as PrimaryRole) || 'learner',
      isFollowing: true,
      isMutual: followerIdSet.has(pid),
    });
  }

  const posts: FeedPost[] = (postsRes.data ?? []).map((p) => {
    const comm = (Array.isArray(p.community) ? p.community[0] : p.community) as
      | { name?: string; slug?: string }
      | null
      | undefined;
    return {
      id: String(p.id),
      authorId: targetId,
      author: {
        id: targetId,
        displayName: mappedProfile.displayName || mappedProfile.username || 'Builder',
        username: mappedProfile.username || 'builder',
        avatarUrl: mappedProfile.avatarUrl,
        primaryRole: mappedProfile.primaryRole,
      },
      communityId: p.community_id ? String(p.community_id) : null,
      communityName: comm?.name ?? null,
      communitySlug: comm?.slug ?? null,
      title: p.title ? String(p.title) : null,
      body: String(p.body ?? ''),
      mediaUrls: Array.isArray(p.media_urls) ? (p.media_urls as string[]) : [],
      topicTags: Array.isArray(p.topic_tags) ? (p.topic_tags as string[]) : [],
      isAnnouncement: Boolean(p.is_announcement),
      visibility: (p.visibility as FeedPost['visibility']) ?? 'public',
      moderationStatus: (p.moderation_status as FeedPost['moderationStatus']) ?? 'approved',
      createdAt: String(p.created_at),
      updatedAt: String(p.updated_at ?? p.created_at),
      likesCount: 0,
      commentsCount: 0,
      savesCount: 0,
      viewerHasLiked: false,
      viewerHasSaved: false,
    };
  });

  const savedEntries: ProfileSavedEntry[] = [];
  if (isOwn) {
    for (const s of savedRes.data ?? []) {
      const iType = String(s.item_type) as 'post' | 'video' | 'resource';
      const targetPath =
        iType === 'post'
          ? `/posts/${s.item_id}`
          : iType === 'video'
            ? `/watch/${s.item_id}`
            : '/resources';
      savedEntries.push({
        id: String(s.id),
        itemType: iType,
        title:
          iType === 'resource'
            ? 'Saved Learning Resource'
            : iType === 'video'
              ? 'Saved Watch Lesson'
              : 'Saved Community Post',
        subtitle: `Saved in ${iType}`,
        targetPath,
        savedAt: String(s.created_at),
      });
    }
    for (const bm of bibleBookmarksRes.data ?? []) {
      const slug = String(bm.book_name).toLowerCase().replace(/\s+/g, '-');
      savedEntries.push({
        id: String(bm.id),
        itemType: 'bible',
        title: `${bm.book_name} ${bm.chapter}${bm.verse ? `:${bm.verse}` : ''} · ${bm.translation}`,
        subtitle: 'Saved from Bible Hub',
        targetPath: `/bible/read/${slug}/${bm.chapter}`,
        savedAt: String(bm.created_at),
      });
    }
    savedEntries.sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
  }

  const achievements: ArcadeAchievement[] = (userAchRes.data ?? []).map((ua) => {
    const ach = (Array.isArray(ua.achievement) ? ua.achievement[0] : ua.achievement) as
      | Record<string, unknown>
      | undefined;
    return {
      id: String(ach?.id ?? Math.random()),
      slug: String(ach?.slug ?? 'achievement'),
      title: String(ach?.title ?? 'TechTotsGen Badge'),
      description: String(ach?.description ?? 'Milestone unlocked'),
      xpReward: Number(ach?.xp_reward ?? 100),
      icon: typeof ach?.icon === 'string' && ach.icon ? ach.icon : 'workspace_premium',
      earnedAt: String(ua.earned_at),
    };
  });

  return {
    profile: mappedProfile,
    followersCount: followerRows.length,
    followingCount: followingRows.length,
    projectsCount: projectsRes.count ?? 0,
    viewerIsFollowing: Boolean(viewerId && followerIdSet.has(viewerId)),
    viewerHasBlocked: Boolean(blockCheckRes.data?.blocked_id),
    posts,
    savedItems: savedEntries,
    achievements,
    network: Array.from(networkMap.values()),
    isLive: true,
  };
}

export async function toggleFollowUser(
  viewerId: string,
  targetUserId: string,
  currentlyFollowing: boolean,
): Promise<boolean> {
  const client = supabase;
  if (!isSupabaseConfigured || !client || targetUserId.startsWith('preview-')) {
    return !currentlyFollowing;
  }

  if (currentlyFollowing) {
    const { error } = await client
      .from('follows')
      .delete()
      .eq('follower_id', viewerId)
      .eq('following_id', targetUserId);
    if (error) throw error;
    return false;
  }

  const { error } = await client.from('follows').insert({
    follower_id: viewerId,
    following_id: targetUserId,
  });
  if (error) throw error;
  return true;
}

export async function updateOwnProfile(
  userId: string,
  input: {
    displayName: string;
    username: string;
    bio: string;
    avatarUrl?: string | null;
  },
): Promise<void> {
  const parsed = editProfileSchema.parse(input);
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const parts = parsed.displayName.split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? '';
  const lastName = parts.slice(1).join(' ');

  const { error } = await client
    .from('profiles')
    .update({
      display_name: parsed.displayName,
      first_name: firstName,
      last_name: lastName,
      username: parsed.username,
      bio: parsed.bio,
      ...(input.avatarUrl !== undefined ? { avatar_url: input.avatarUrl } : {}),
    })
    .eq('id', userId);

  if (error) throw error;
}

export async function updateUserPreferences(
  userId: string,
  patch: Partial<UserPreferences>,
): Promise<void> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) return;

  const fullPayload: Record<string, unknown> = {
    user_id: userId,
    updated_at: new Date().toISOString(),
  };

  if (patch.theme !== undefined) fullPayload.theme = patch.theme;
  if (patch.readerFontSize !== undefined) fullPayload.reader_font_size = patch.readerFontSize;
  if (patch.reducedMotion !== undefined) fullPayload.reduced_motion = patch.reducedMotion;
  if (patch.alwaysShowCaptions !== undefined) {
    fullPayload.always_show_captions = patch.alwaysShowCaptions;
  }
  if (patch.showOnlineStatus !== undefined) {
    fullPayload.show_online_status = patch.showOnlineStatus;
  }
  if (patch.dmPermission !== undefined) fullPayload.dm_permission = patch.dmPermission;
  if (patch.discoverableProfile !== undefined) {
    fullPayload.discoverable_profile = patch.discoverableProfile;
  }
  if (patch.notificationSettings !== undefined) {
    fullPayload.notification_settings = patch.notificationSettings;
  }

  const { error } = await client
    .from('user_preferences')
    .upsert(fullPayload, { onConflict: 'user_id' });

  if (error) {
    // Fallback gracefully if 007 extended columns aren't migrated yet
    const {
      always_show_captions: _a,
      show_online_status: _s,
      ...basePayload
    } = fullPayload;
    const { error: fallbackErr } = await client
      .from('user_preferences')
      .upsert(basePayload, { onConflict: 'user_id' });
    if (fallbackErr) throw fallbackErr;
  }
}

export async function fetchBlockedAccounts(
  userId: string | null | undefined,
): Promise<BlockedAccountEntry[]> {
  const client = supabase;
  if (!isSupabaseConfigured || !client || !userId) {
    return readPreviewBlocks();
  }

  try {
    const { data, error } = await client
      .from('user_blocks')
      .select(
        'blocked_id, created_at, blocked:profiles!user_blocks_blocked_id_fkey(username, display_name)',
      )
      .eq('blocker_id', userId)
      .order('created_at', { ascending: false });

    if (error || !data) {
      return readPreviewBlocks();
    }

    return data.map((row) => {
      const prof = (Array.isArray(row.blocked) ? row.blocked[0] : row.blocked) as
        | { username?: string; display_name?: string }
        | null
        | undefined;
      return {
        blockedId: String(row.blocked_id),
        username: prof?.username || 'user',
        displayName: prof?.display_name || prof?.username || 'Blocked user',
        blockedAt: String(row.created_at),
      };
    });
  } catch {
    return readPreviewBlocks();
  }
}

export async function blockAccount(
  blockerId: string | null | undefined,
  blockedId: string,
): Promise<void> {
  const client = supabase;
  if (!isSupabaseConfigured || !client || !blockerId || blockedId.startsWith('preview-')) {
    const current = readPreviewBlocks();
    if (!current.some((b) => b.blockedId === blockedId)) {
      writePreviewBlocks([
        {
          blockedId,
          username: blockedId.replace('preview-', ''),
          displayName: 'Blocked Builder',
          blockedAt: new Date().toISOString(),
        },
        ...current,
      ]);
    }
    return;
  }

  const { error } = await client.from('user_blocks').upsert(
    { blocker_id: blockerId, blocked_id: blockedId },
    { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true },
  );
  if (error) throw error;
}

export async function unblockAccount(
  blockerId: string | null | undefined,
  blockedId: string,
): Promise<BlockedAccountEntry[]> {
  const client = supabase;
  if (!isSupabaseConfigured || !client || !blockerId || blockedId.startsWith('preview-')) {
    const next = readPreviewBlocks().filter((b) => b.blockedId !== blockedId);
    writePreviewBlocks(next);
    return next;
  }

  const { error } = await client
    .from('user_blocks')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedId);
  if (error) throw error;

  return fetchBlockedAccounts(blockerId);
}
