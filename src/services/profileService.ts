import { z } from 'zod';
import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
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
import { sanitizeMediaUrl } from './socialService';

const PUBLIC_PROFILE_COLUMNS =
  'id, username, display_name, bio, avatar_url, primary_role, platform_role, onboarding_completed, created_at';
const PRESET_AVATAR_URL_SET = new Set(PRESET_AVATARS.map((a) => a.url));

export function sanitizeAvatarUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  if (PRESET_AVATAR_URL_SET.has(url)) return url;
  return sanitizeMediaUrl(url);
}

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
        targetPath: '/explore/resources',
        savedAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
      },
      {
        id: 'preview-saved-2',
        itemType: 'bible',
        title: 'Proverbs 3:5–6 · WEB',
        subtitle: 'Saved from Bible Hub',
        targetPath: '/learning/reading/proverbs/3',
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
    const { data, error } = await client
      .from('profiles')
      .select(PUBLIC_PROFILE_COLUMNS)
      .ilike('username', cleanedTarget)
      .maybeSingle();
    if (error) throw error;
    profileRow = (data as Record<string, unknown> | null) ?? null;

    if (profileRow && viewerId && String(profileRow.id) === viewerId) {
      const { data: ownFull, error: ownErr } = await client.rpc('get_own_profile').maybeSingle();
      if (ownErr && !isSchemaMissingError(ownErr) && ownErr.code !== 'PGRST202') {
        throw ownErr;
      }
      if (ownFull && typeof ownFull === 'object') {
        profileRow = ownFull as Record<string, unknown>;
      }
    }
  } else if (viewerId) {
    const { data: ownFull, error: rpcErr } = await client.rpc('get_own_profile').maybeSingle();
    if (!rpcErr) {
      profileRow = (ownFull as Record<string, unknown> | null) ?? null;
    } else if (isSchemaMissingError(rpcErr) || rpcErr.code === 'PGRST202') {
      const { data, error } = await client
        .from('profiles')
        .select(PUBLIC_PROFILE_COLUMNS)
        .eq('id', viewerId)
        .maybeSingle();
      if (error) throw error;
      profileRow = (data as Record<string, unknown> | null) ?? null;
    } else {
      throw rpcErr;
    }
  }

  if (!profileRow) {
    if (!cleanedTarget && viewerId) {
      throw new Error('Your profile record could not be loaded.');
    }
    return null;
  }

  const targetId = String(profileRow.id);
  const isOwn = Boolean(viewerId && viewerId === targetId);
  const mappedProfile: UserProfile = {
    id: targetId,
    username: typeof profileRow.username === 'string' ? profileRow.username : '',
    firstName: isOwn && typeof profileRow.first_name === 'string' ? profileRow.first_name : '',
    lastName: isOwn && typeof profileRow.last_name === 'string' ? profileRow.last_name : '',
    displayName: typeof profileRow.display_name === 'string' ? profileRow.display_name : '',
    bio: typeof profileRow.bio === 'string' ? profileRow.bio : '',
    avatarUrl: sanitizeAvatarUrl(profileRow.avatar_url),
    dateOfBirth: isOwn && typeof profileRow.date_of_birth === 'string' ? profileRow.date_of_birth : null,
    isMinor: isOwn ? Boolean(profileRow.is_minor) : false,
    primaryRole: (profileRow.primary_role as PrimaryRole) || 'learner',
    platformRole: (profileRow.platform_role as UserProfile['platformRole']) || 'user',
    onboardingCompleted: Boolean(profileRow.onboarding_completed),
  };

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
      .select('*, community:communities(name, slug)', { count: 'exact' })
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
          .select('id, book_name, chapter, verse, translation, excerpt, created_at')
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

  if (postsRes.error) throw postsRes.error;
  if (followersRes.error) throw followersRes.error;
  if (followingRes.error) throw followingRes.error;
  if (projectsRes.error) throw projectsRes.error;
  if (userAchRes.error) throw userAchRes.error;
  if (savedRes.error) throw savedRes.error;
  if (bibleBookmarksRes.error) throw bibleBookmarksRes.error;
  if (blockCheckRes.error) throw blockCheckRes.error;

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

  const rawPosts = postsRes.data ?? [];
  const postIds = rawPosts.map((p) => String(p.id));

  const likesByPost = new Map<string, number>();
  const viewerLikedSet = new Set<string>();
  const commentsByPost = new Map<string, number>();
  const savesByPost = new Map<string, number>();
  const viewerSavedSet = new Set<string>();

  if (postIds.length > 0) {
    const [reactRes, commentRes, postSaveRes] = await Promise.all([
      client
        .from('reactions')
        .select('target_id, user_id')
        .eq('target_type', 'post')
        .in('target_id', postIds),
      client
        .from('comments')
        .select('target_id')
        .eq('target_type', 'post')
        .eq('moderation_status', 'approved')
        .in('target_id', postIds),
      client
        .from('saved_items')
        .select('item_id, user_id')
        .eq('item_type', 'post')
        .in('item_id', postIds),
    ]);

    if (reactRes.error) throw reactRes.error;
    if (commentRes.error) throw commentRes.error;
    if (postSaveRes.error) throw postSaveRes.error;

    for (const r of reactRes.data ?? []) {
      const pid = String(r.target_id);
      likesByPost.set(pid, (likesByPost.get(pid) ?? 0) + 1);
      if (viewerId && String(r.user_id) === viewerId) {
        viewerLikedSet.add(pid);
      }
    }
    for (const c of commentRes.data ?? []) {
      const tid = String(c.target_id);
      commentsByPost.set(tid, (commentsByPost.get(tid) ?? 0) + 1);
    }
    for (const s of postSaveRes.data ?? []) {
      const iid = String(s.item_id);
      savesByPost.set(iid, (savesByPost.get(iid) ?? 0) + 1);
      if (viewerId && String(s.user_id) === viewerId) {
        viewerSavedSet.add(iid);
      }
    }
  }

  const posts: FeedPost[] = rawPosts.map((p) => {
    const comm = (Array.isArray(p.community) ? p.community[0] : p.community) as
      | { name?: string; slug?: string }
      | null
      | undefined;
    const pid = String(p.id);
    return {
      id: pid,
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
      likesCount: likesByPost.get(pid) ?? 0,
      commentsCount: commentsByPost.get(pid) ?? 0,
      savesCount: savesByPost.get(pid) ?? 0,
      viewerHasLiked: viewerLikedSet.has(pid),
      viewerHasSaved: viewerSavedSet.has(pid),
    };
  });

  const savedEntries: ProfileSavedEntry[] = [];
  if (isOwn) {
    const rawSaved = savedRes.data ?? [];
    const savedPostIds = rawSaved
      .filter((s) => s.item_type === 'post')
      .map((s) => String(s.item_id));
    const savedVideoIds = rawSaved
      .filter((s) => s.item_type === 'video')
      .map((s) => String(s.item_id));
    const savedResourceIds = rawSaved
      .filter((s) => s.item_type === 'resource')
      .map((s) => String(s.item_id));

    const [savedPostsRes, savedVideosRes, savedResourcesRes] = await Promise.all([
      savedPostIds.length > 0
        ? client.from('posts').select('id, title, body').in('id', savedPostIds)
        : Promise.resolve({ data: [], error: null }),
      savedVideoIds.length > 0
        ? client.from('videos').select('id, title, category').in('id', savedVideoIds)
        : Promise.resolve({ data: [], error: null }),
      savedResourceIds.length > 0
        ? client
            .from('resources')
            .select('id, title, format_detail, author_label')
            .in('id', savedResourceIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (savedPostsRes.error) throw savedPostsRes.error;
    if (savedVideosRes.error) throw savedVideosRes.error;
    if (savedResourcesRes.error) throw savedResourcesRes.error;

    const savedPostMap = new Map<string, { title?: string | null; body?: string | null }>();
    for (const row of savedPostsRes.data ?? []) {
      savedPostMap.set(String(row.id), row as { title?: string | null; body?: string | null });
    }
    const savedVideoMap = new Map<string, { title?: string | null; category?: string | null }>();
    for (const row of savedVideosRes.data ?? []) {
      savedVideoMap.set(String(row.id), row as { title?: string | null; category?: string | null });
    }
    const savedResourceMap = new Map<
      string,
      { title?: string | null; format_detail?: string | null; author_label?: string | null }
    >();
    for (const row of savedResourcesRes.data ?? []) {
      savedResourceMap.set(
        String(row.id),
        row as { title?: string | null; format_detail?: string | null; author_label?: string | null },
      );
    }

    for (const s of rawSaved) {
      const iType = String(s.item_type) as 'post' | 'video' | 'resource';
      const itemId = String(s.item_id);
      const targetPath =
        iType === 'post'
          ? `/posts/${itemId}`
          : iType === 'video'
            ? `/learning/courses/${itemId}`
            : '/explore/resources';

      let title =
        iType === 'resource'
          ? 'Saved Learning Resource'
          : iType === 'video'
            ? 'Saved Watch Lesson'
            : 'Saved Community Post';
      let subtitle = `Saved ${iType}`;

      if (iType === 'post') {
        const meta = savedPostMap.get(itemId);
        if (meta) {
          const cleanBody = (meta.body ?? '').trim();
          title =
            meta.title?.trim() ||
            (cleanBody.length > 64 ? `${cleanBody.slice(0, 61)}...` : cleanBody) ||
            title;
          subtitle =
            meta.title?.trim() && cleanBody
              ? cleanBody.length > 72
                ? `${cleanBody.slice(0, 69)}...`
                : cleanBody
              : 'Saved from Home & Communities';
        }
      } else if (iType === 'video') {
        const meta = savedVideoMap.get(itemId);
        if (meta) {
          title = meta.title?.trim() || title;
          subtitle = meta.category ? `Saved from Watch · ${meta.category.toUpperCase()}` : 'Saved from Watch';
        }
      } else if (iType === 'resource') {
        const meta = savedResourceMap.get(itemId);
        if (meta) {
          title = meta.title?.trim() || title;
          subtitle = meta.author_label
            ? `Saved from Resources · ${meta.author_label}`
            : meta.format_detail || 'Saved from Resources';
        }
      }

      savedEntries.push({
        id: String(s.id),
        itemType: iType,
        title,
        subtitle,
        targetPath,
        savedAt: String(s.created_at),
      });
    }
    for (const bm of bibleBookmarksRes.data ?? []) {
      const slug = String(bm.book_name).toLowerCase().replace(/\s+/g, '-');
      const excerpt = typeof bm.excerpt === 'string' ? bm.excerpt.trim() : '';
      savedEntries.push({
        id: String(bm.id),
        itemType: 'bible',
        title: `${bm.book_name} ${bm.chapter}${bm.verse ? `:${bm.verse}` : ''} · ${bm.translation}`,
        subtitle: excerpt || 'Saved from Bible Hub',
        targetPath: `/learning/reading/${slug}/${bm.chapter}`,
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
    postsCount: postsRes.count ?? posts.length,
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
  if (!isSupabaseConfigured || !client) {
    return !currentlyFollowing;
  }
  if (!viewerId) {
    throw new Error('Please sign in to follow members.');
  }
  if (targetUserId.startsWith('preview-')) {
    throw new Error('Preview profiles cannot be followed in live mode.');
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
  if (!isSupabaseConfigured || !client) {
    return readPreviewBlocks();
  }
  if (!userId) {
    return [];
  }

  const { data, error } = await client
    .from('user_blocks')
    .select(
      'blocked_id, created_at, blocked:profiles!user_blocks_blocked_id_fkey(username, display_name)',
    )
    .eq('blocker_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => {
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
}

export async function blockAccount(
  blockerId: string | null | undefined,
  blockedId: string,
): Promise<void> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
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

  if (!blockerId) {
    throw new Error('Please sign in to block an account.');
  }
  if (blockedId.startsWith('preview-')) {
    throw new Error('Preview accounts cannot be blocked in live mode.');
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
  if (!isSupabaseConfigured || !client) {
    const next = readPreviewBlocks().filter((b) => b.blockedId !== blockedId);
    writePreviewBlocks(next);
    return next;
  }

  if (!blockerId) {
    throw new Error('Please sign in to manage blocked accounts.');
  }
  if (blockedId.startsWith('preview-')) {
    throw new Error('Preview accounts cannot be unblocked in live mode.');
  }

  const { error } = await client
    .from('user_blocks')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedId);
  if (error) throw error;

  return fetchBlockedAccounts(blockerId);
}
