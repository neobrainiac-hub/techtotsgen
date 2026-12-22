import { z } from 'zod';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  ActivityHighlight,
  AuthorSummary,
  CommentItem,
  FeedPost,
  PostVisibility,
  StoryHighlight,
  TrendingTopic,
} from '../types/domain';
import { PRESET_AVATARS } from './onboardingService';

export const createPostSchema = z.object({
  title: z.string().trim().max(140, 'Title must be 140 characters or fewer.').optional().default(''),
  body: z
    .string()
    .trim()
    .min(2, 'Please write at least 2 characters before publishing.')
    .max(2000, 'Post body must be 2000 characters or fewer.'),
  communityId: z.string().nullable().optional().default(null),
  visibility: z.enum(['public', 'followers', 'community']).default('public'),
  topicTags: z.array(z.string().trim().min(1).max(32)).max(6).default([]),
  isAnnouncement: z.boolean().optional().default(false),
});

export const createCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Reply cannot be empty.')
    .max(1000, 'Reply must be 1000 characters or fewer.'),
});

export const reportContentSchema = z.object({
  reason: z.string().trim().min(3, 'Please select a reason for this report.').max(120),
  details: z.string().trim().max(500).optional().default(''),
});

export function formatRelativeTime(isoDate: string): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(isoDate).toLocaleDateString();
}

const CONTROL_OR_WHITESPACE_IN_SCHEME_RE = /[\u0000-\u001F\u007F]/;

export function sanitizeExternalHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || CONTROL_OR_WHITESPACE_IN_SCHEME_RE.test(trimmed)) return null;
  if (trimmed.startsWith('//')) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (!parsed.hostname) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || CONTROL_OR_WHITESPACE_IN_SCHEME_RE.test(trimmed)) return null;

  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.startsWith('//')) {
      return null;
    }
    return trimmed;
  }

  return sanitizeExternalHttpUrl(trimmed);
}

export function parseHashtags(text: string): string[] {
  const matches = text.match(/#[a-zA-Z0-9_]{2,30}/g) ?? [];
  const unique = Array.from(new Set(matches.map((tag) => tag.replace(/^#/, ''))));
  return unique.slice(0, 6);
}

const PREVIEW_AUTHORS: Record<string, AuthorSummary> = {
  amara: {
    id: 'preview-amara',
    displayName: 'Amara Okafor',
    username: 'amara_robotics',
    avatarUrl: PRESET_AVATARS[0].url,
    primaryRole: 'creator',
  },
  david: {
    id: 'preview-david',
    displayName: 'David Kim',
    username: 'david_py',
    avatarUrl: PRESET_AVATARS[1].url,
    primaryRole: 'mentor',
  },
  jordan: {
    id: 'preview-jordan',
    displayName: 'Jordan Cole',
    username: 'jordan_builds',
    avatarUrl: PRESET_AVATARS[2].url,
    primaryRole: 'learner',
  },
};

export const PREVIEW_STORIES: StoryHighlight[] = [
  {
    id: 'story-amara',
    label: 'Amara',
    avatarUrl: PRESET_AVATARS[0].url,
    ringVariant: 'primary',
    targetPath: '/posts/preview-post-robotics-arm',
  },
  {
    id: 'story-david',
    label: 'David',
    avatarUrl: PRESET_AVATARS[1].url,
    ringVariant: 'primary',
    targetPath: '/posts/preview-post-ui-tokens',
  },
  {
    id: 'story-robotics',
    label: 'Robotics',
    avatarUrl: '/src/assets/images/nigerian_makerspace_lab_1797094461772.jpg',
    ringVariant: 'success',
    targetPath: '/explore/communities/young-builders-guild',
  },
  {
    id: 'story-design',
    label: 'Design Lab',
    avatarUrl: '/src/assets/images/community_creative_code_1797091596776.jpg',
    ringVariant: 'neutral',
    targetPath: '/explore/communities/creative-code-studio',
  },
];

export const PREVIEW_POSTS: FeedPost[] = [
  {
    id: 'preview-post-robotics-arm',
    authorId: PREVIEW_AUTHORS.amara.id,
    author: PREVIEW_AUTHORS.amara,
    communityId: 'preview-comm-robotics',
    communitySlug: 'young-builders-guild',
    communityName: 'Young Builders Guild',
    title: 'Two-axis servo arm calibration',
    body: 'Just finished wiring our two-axis servo arm and calibrating the inverse kinematics script in Python. Next step is adding live telemetry to our shared TechTotsGen project board so everyone in the guild can test angle presets.',
    mediaUrls: ['/src/assets/images/nigerian_watch_robotics_1797094463878.jpg'],
    topicTags: ['RoboticsChallenge', 'PythonForBeginners'],
    isAnnouncement: false,
    visibility: 'public',
    moderationStatus: 'approved',
    createdAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
    likesCount: 48,
    commentsCount: 2,
    savesCount: 9,
    viewerHasLiked: false,
    viewerHasSaved: false,
    postTypeLabel: 'Project update',
  },
  {
    id: 'preview-post-ui-tokens',
    authorId: PREVIEW_AUTHORS.david.id,
    author: PREVIEW_AUTHORS.david,
    communityId: 'preview-comm-design',
    communitySlug: 'creative-code-studio',
    communityName: 'Creative Code Studio',
    title: 'Accessible dark-mode color tokens',
    body: 'New Watch module is live: how to structure accessible dark-mode color tokens and responsive grids without visual clutter.',
    mediaUrls: ['/src/assets/images/nigerian_live_mentor_1797094461408.jpg'],
    topicTags: ['UISystems', 'DesignLab'],
    isAnnouncement: false,
    visibility: 'public',
    moderationStatus: 'approved',
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    likesCount: 94,
    commentsCount: 1,
    savesCount: 19,
    viewerHasLiked: true,
    viewerHasSaved: true,
    durationLabel: '14:20',
    postTypeLabel: 'Watch lesson',
  },
  {
    id: 'preview-post-showcase-announcement',
    authorId: PREVIEW_AUTHORS.david.id,
    author: PREVIEW_AUTHORS.david,
    communityId: null,
    communitySlug: null,
    communityName: null,
    title: 'Winter Curiosity Showcase 2026 Submissions Open',
    body: 'Submit your robotics, coding, or design team project before Dec 16 to present live on the Main Stage. Mentors will review milestone boards throughout the week.',
    mediaUrls: [],
    topicTags: ['RoboticsChallenge', 'WinterShowcase'],
    isAnnouncement: true,
    visibility: 'public',
    moderationStatus: 'approved',
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    likesCount: 62,
    commentsCount: 0,
    savesCount: 27,
    viewerHasLiked: false,
    viewerHasSaved: false,
    postTypeLabel: 'Announcement',
  },
];

export const PREVIEW_COMMENTS: Record<string, CommentItem[]> = {
  'preview-post-robotics-arm': [
    {
      id: 'preview-c1',
      authorId: PREVIEW_AUTHORS.david.id,
      author: PREVIEW_AUTHORS.david,
      targetType: 'post',
      targetId: 'preview-post-robotics-arm',
      parentId: null,
      body: 'Clean cable routing! Are you clamping the servo angles in software before sending PWM signals?',
      createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      replies: [
        {
          id: 'preview-c2',
          authorId: PREVIEW_AUTHORS.amara.id,
          author: PREVIEW_AUTHORS.amara,
          targetType: 'post',
          targetId: 'preview-post-robotics-arm',
          parentId: 'preview-c1',
          body: 'Yes! Clamped between 15 and 165 degrees so the wrist joint never binds.',
          createdAt: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
          replies: [],
        },
      ],
    },
  ],
  'preview-post-ui-tokens': [
    {
      id: 'preview-c3',
      authorId: PREVIEW_AUTHORS.jordan.id,
      author: PREVIEW_AUTHORS.jordan,
      targetType: 'post',
      targetId: 'preview-post-ui-tokens',
      parentId: null,
      body: 'The semantic surface contrast table in this walkthrough made switching our project workspace to light mode effortless.',
      createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
      replies: [],
    },
  ],
};

export const PREVIEW_TRENDING_TOPICS: TrendingTopic[] = [
  { tag: 'RoboticsChallenge', postsCount: 312 },
  { tag: 'PythonForBeginners', postsCount: 204 },
  { tag: 'DailyProverbsPlan', postsCount: 148 },
];

export const PREVIEW_RECENT_ACTIVITY: ActivityHighlight[] = [
  {
    id: 'act-1',
    icon: 'reply',
    iconVariant: 'primary',
    actorName: 'Amara',
    text: 'replied to your comment in Robotics Guild',
    timeAgo: '12m',
    targetPath: '/posts/preview-post-robotics-arm',
  },
  {
    id: 'act-2',
    icon: 'emoji_events',
    iconVariant: 'success',
    text: 'You unlocked 7-Day Streak in Arcade',
    timeAgo: '1h',
    targetPath: '/learning/games',
  },
];

interface RawPostRow {
  id: string;
  author_id: string;
  community_id: string | null;
  title: string | null;
  body: string;
  media_urls: unknown;
  topic_tags: string[] | null;
  is_announcement: boolean;
  visibility: PostVisibility;
  moderation_status: 'approved' | 'pending' | 'removed';
  created_at: string;
  updated_at: string;
  author?: {
    id: string;
    display_name: string | null;
    username: string | null;
    avatar_url: string | null;
    primary_role: 'learner' | 'creator' | 'mentor' | null;
  } | null;
  community?: {
    id: string;
    slug: string;
    name: string;
  } | null;
}

async function hydratePosts(rows: RawPostRow[], viewerId?: string | null): Promise<FeedPost[]> {
  if (rows.length === 0) return [];
  const client = supabase;
  if (!client) return [];

  const postIds = rows.map((r) => r.id);

  const [reactionsRes, commentsRes, savesRes] = await Promise.all([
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

  if (reactionsRes.error) throw reactionsRes.error;
  if (commentsRes.error) throw commentsRes.error;
  if (savesRes.error) throw savesRes.error;

  const likesByPost = new Map<string, number>();
  const viewerLiked = new Set<string>();
  for (const r of reactionsRes.data ?? []) {
    likesByPost.set(r.target_id, (likesByPost.get(r.target_id) ?? 0) + 1);
    if (viewerId && r.user_id === viewerId) viewerLiked.add(r.target_id);
  }

  const commentsByPost = new Map<string, number>();
  for (const c of commentsRes.data ?? []) {
    commentsByPost.set(c.target_id, (commentsByPost.get(c.target_id) ?? 0) + 1);
  }

  const savesByPost = new Map<string, number>();
  const viewerSaved = new Set<string>();
  for (const s of savesRes.data ?? []) {
    savesByPost.set(s.item_id, (savesByPost.get(s.item_id) ?? 0) + 1);
    if (viewerId && s.user_id === viewerId) viewerSaved.add(s.item_id);
  }

  return rows.map((row) => {
    const rawMedia = Array.isArray(row.media_urls) ? row.media_urls : [];
    const safeMedia = rawMedia
      .map((item) => (typeof item === 'string' ? sanitizeMediaUrl(item) : null))
      .filter((u): u is string => Boolean(u));

    const authorName =
      row.author?.display_name || row.author?.username || 'TechTotsGen Member';
    return {
      id: row.id,
      authorId: row.author_id,
      author: {
        id: row.author?.id ?? row.author_id,
        displayName: authorName,
        username: row.author?.username || 'member',
        avatarUrl: row.author?.avatar_url ?? null,
        primaryRole: row.author?.primary_role ?? 'learner',
      },
      communityId: row.community_id,
      communitySlug: row.community?.slug ?? null,
      communityName: row.community?.name ?? null,
      title: row.title,
      body: row.body,
      mediaUrls: safeMedia,
      topicTags: row.topic_tags ?? [],
      isAnnouncement: row.is_announcement,
      visibility: row.visibility,
      moderationStatus: row.moderation_status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      likesCount: likesByPost.get(row.id) ?? 0,
      commentsCount: commentsByPost.get(row.id) ?? 0,
      savesCount: savesByPost.get(row.id) ?? 0,
      viewerHasLiked: viewerLiked.has(row.id),
      viewerHasSaved: viewerSaved.has(row.id),
      postTypeLabel: row.is_announcement ? 'Announcement' : 'Community post',
    };
  });
}

export async function fetchHomeFeed(params: {
  filter: 'all' | 'following' | 'saved' | 'announcements';
  viewerId?: string | null;
  communityId?: string | null;
  tag?: string | null;
}): Promise<{ posts: FeedPost[]; isLive: boolean }> {
  if (!isSupabaseConfigured || !supabase) {
    let list = [...PREVIEW_POSTS];
    if (params.communityId) {
      list = list.filter((p) => p.communityId === params.communityId);
    }
    if (params.tag) {
      const needle = params.tag.toLowerCase();
      list = list.filter((p) => p.topicTags.some((t) => t.toLowerCase() === needle));
    }
    if (params.filter === 'announcements') {
      list = list.filter((p) => p.isAnnouncement);
    } else if (params.filter === 'saved') {
      list = list.filter((p) => p.viewerHasSaved);
    } else if (params.filter === 'following') {
      list = list.filter((p) => !p.isAnnouncement);
    }
    return { posts: list, isLive: false };
  }

  let followingIds: string[] = [];
  if (params.filter === 'following' && params.viewerId) {
    const { data: followRows, error: followErr } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', params.viewerId);
    if (followErr) throw followErr;
    followingIds = (followRows ?? []).map((f) => f.following_id);
    if (followingIds.length === 0) {
      return { posts: [], isLive: true };
    }
  }

  let savedIds: string[] = [];
  if (params.filter === 'saved') {
    if (!params.viewerId) return { posts: [], isLive: true };
    const { data: savedRows, error: savedErr } = await supabase
      .from('saved_items')
      .select('item_id')
      .eq('user_id', params.viewerId)
      .eq('item_type', 'post');
    if (savedErr) throw savedErr;
    savedIds = (savedRows ?? []).map((s) => s.item_id);
    if (savedIds.length === 0) {
      return { posts: [], isLive: true };
    }
  }

  let query = supabase
    .from('posts')
    .select(
      'id, author_id, community_id, title, body, media_urls, topic_tags, is_announcement, visibility, moderation_status, created_at, updated_at, author:profiles!posts_author_id_fkey(id, display_name, username, avatar_url, primary_role), community:communities(id, slug, name)',
    )
    .eq('moderation_status', 'approved')
    .order('created_at', { ascending: false })
    .limit(40);

  if (params.communityId) {
    query = query.eq('community_id', params.communityId);
  }
  if (params.tag) {
    query = query.contains('topic_tags', [params.tag]);
  }
  if (params.filter === 'announcements') {
    query = query.eq('is_announcement', true);
  } else if (params.filter === 'following' && followingIds.length > 0) {
    query = query.in('author_id', followingIds);
  } else if (params.filter === 'saved' && savedIds.length > 0) {
    query = query.in('id', savedIds);
  }

  const { data, error } = await query;
  if (error) {
    throw error;
  }

  const hydrated = await hydratePosts((data ?? []) as unknown as RawPostRow[], params.viewerId);
  return { posts: hydrated, isLive: true };
}

export async function fetchPostById(
  postId: string,
  viewerId?: string | null,
): Promise<{ post: FeedPost | null; isLive: boolean }> {
  if (!isSupabaseConfigured || !supabase) {
    const match = PREVIEW_POSTS.find((p) => p.id === postId) ?? null;
    return { post: match, isLive: false };
  }
  if (postId.startsWith('preview-')) {
    return { post: null, isLive: true };
  }

  const { data, error } = await supabase
    .from('posts')
    .select(
      'id, author_id, community_id, title, body, media_urls, topic_tags, is_announcement, visibility, moderation_status, created_at, updated_at, author:profiles!posts_author_id_fkey(id, display_name, username, avatar_url, primary_role), community:communities(id, slug, name)',
    )
    .eq('id', postId)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data) return { post: null, isLive: true };

  const hydrated = await hydratePosts([data as unknown as RawPostRow], viewerId);
  return { post: hydrated[0] ?? null, isLive: true };
}

export async function uploadPostMedia(userId: string, file: File): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase Storage is not configured yet.');
  }
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, WebP, or GIF image.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image size must be 5 MB or smaller.');
  }
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const safeExt = /^[a-z0-9]{2,5}$/.test(ext) ? ext : 'jpg';
  const filePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

  const { error: uploadError } = await supabase.storage
    .from('post-media')
    .upload(filePath, file, { upsert: false, contentType: file.type });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('post-media').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function createPost(params: {
  authorId: string;
  authorSummary: AuthorSummary;
  title?: string;
  body: string;
  communityId?: string | null;
  visibility?: PostVisibility;
  topicTags?: string[];
  mediaUrls?: string[];
  isAnnouncement?: boolean;
}): Promise<FeedPost> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  let moderationStatus: 'approved' | 'pending' = 'approved';
  if (params.communityId) {
    const { data: comm } = await supabase
      .from('communities')
      .select('require_post_approval')
      .eq('id', params.communityId)
      .maybeSingle();
    if (comm?.require_post_approval) {
      moderationStatus = 'pending';
    }
  }

  const combinedTags = Array.from(
    new Set([...(params.topicTags ?? []), ...parseHashtags(params.body)]),
  ).slice(0, 6);

  const safeUrls = (params.mediaUrls ?? [])
    .map((u) => sanitizeMediaUrl(u))
    .filter((u): u is string => Boolean(u));

  const { data, error } = await supabase
    .from('posts')
    .insert({
      author_id: params.authorId,
      community_id: params.communityId ?? null,
      title: params.title?.trim() || null,
      body: params.body.trim(),
      media_urls: safeUrls,
      topic_tags: combinedTags,
      is_announcement: Boolean(params.isAnnouncement),
      visibility: params.visibility ?? 'public',
      moderation_status: moderationStatus,
    })
    .select(
      'id, author_id, community_id, title, body, media_urls, topic_tags, is_announcement, visibility, moderation_status, created_at, updated_at, community:communities(id, slug, name)',
    )
    .single();

  if (error) throw error;

  const row = data as unknown as RawPostRow;
  return {
    id: row.id,
    authorId: row.author_id,
    author: params.authorSummary,
    communityId: row.community_id,
    communitySlug: row.community?.slug ?? null,
    communityName: row.community?.name ?? null,
    title: row.title,
    body: row.body,
    mediaUrls: safeUrls,
    topicTags: row.topic_tags ?? [],
    isAnnouncement: row.is_announcement,
    visibility: row.visibility,
    moderationStatus: row.moderation_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    likesCount: 0,
    commentsCount: 0,
    savesCount: 0,
    viewerHasLiked: false,
    viewerHasSaved: false,
    postTypeLabel: row.is_announcement ? 'Announcement' : 'Community post',
  };
}

export async function updatePost(
  postId: string,
  authorId: string,
  body: string,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  if (!authorId) throw new Error('Please sign in to edit this post.');
  const { error } = await supabase
    .from('posts')
    .update({
      body: body.trim(),
      topic_tags: parseHashtags(body),
      updated_at: new Date().toISOString(),
    })
    .eq('id', postId)
    .eq('author_id', authorId);
  if (error) throw error;
}

export async function deletePost(postId: string, authorId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  if (!authorId) throw new Error('Please sign in to delete this post.');
  const { error } = await supabase
    .from('posts')
    .delete()
    .eq('id', postId)
    .eq('author_id', authorId);
  if (error) throw error;
}

export async function togglePostReaction(
  postId: string,
  userId: string,
  currentlyLiked: boolean,
): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return !currentlyLiked;
  if (!userId) throw new Error('Please sign in to react to posts.');
  if (currentlyLiked) {
    const { error } = await supabase
      .from('reactions')
      .delete()
      .eq('user_id', userId)
      .eq('target_type', 'post')
      .eq('target_id', postId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase.from('reactions').upsert(
    {
      user_id: userId,
      target_type: 'post',
      target_id: postId,
      reaction_type: 'like',
    },
    { onConflict: 'user_id,target_type,target_id' },
  );
  if (error) throw error;
  return true;
}

export async function togglePostBookmark(
  postId: string,
  userId: string,
  currentlySaved: boolean,
): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return !currentlySaved;
  if (!userId) throw new Error('Please sign in to save posts.');
  if (currentlySaved) {
    const { error } = await supabase
      .from('saved_items')
      .delete()
      .eq('user_id', userId)
      .eq('item_type', 'post')
      .eq('item_id', postId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase.from('saved_items').upsert(
    {
      user_id: userId,
      item_type: 'post',
      item_id: postId,
    },
    { onConflict: 'user_id,item_type,item_id' },
  );
  if (error) throw error;
  return true;
}

export async function fetchComments(
  targetType: 'post' | 'video' | 'discussion' | 'project',
  targetId: string,
): Promise<CommentItem[]> {
  if (!isSupabaseConfigured || !supabase) {
    return PREVIEW_COMMENTS[targetId] ?? [];
  }

  const { data, error } = await supabase
    .from('comments')
    .select(
      'id, author_id, target_type, target_id, parent_id, body, created_at, author:profiles!comments_author_id_fkey(id, display_name, username, avatar_url, primary_role)',
    )
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .eq('moderation_status', 'approved')
    .order('created_at', { ascending: true });

  if (error) throw error;

  const flat: CommentItem[] = (data ?? []).map((row) => {
    const author = Array.isArray(row.author) ? row.author[0] : row.author;
    return {
      id: row.id,
      authorId: row.author_id,
      author: {
        id: author?.id ?? row.author_id,
        displayName: author?.display_name || author?.username || 'Member',
        username: author?.username || 'member',
        avatarUrl: author?.avatar_url ?? null,
        primaryRole: author?.primary_role ?? 'learner',
      },
      targetType: row.target_type,
      targetId: row.target_id,
      parentId: row.parent_id,
      body: row.body,
      createdAt: row.created_at,
      replies: [],
    };
  });

  const byId = new Map<string, CommentItem>();
  const roots: CommentItem[] = [];
  for (const item of flat) byId.set(item.id, item);
  for (const item of flat) {
    if (item.parentId && byId.has(item.parentId)) {
      byId.get(item.parentId)!.replies.push(item);
    } else {
      roots.push(item);
    }
  }
  return roots;
}

export async function createComment(params: {
  authorId: string;
  authorSummary: AuthorSummary;
  targetType: 'post' | 'video' | 'discussion' | 'project';
  targetId: string;
  parentId?: string | null;
  body: string;
}): Promise<CommentItem> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const { data, error } = await supabase
    .from('comments')
    .insert({
      author_id: params.authorId,
      target_type: params.targetType,
      target_id: params.targetId,
      parent_id: params.parentId ?? null,
      body: params.body.trim(),
    })
    .select('id, author_id, target_type, target_id, parent_id, body, created_at')
    .single();

  if (error) throw error;

  return {
    id: data.id,
    authorId: data.author_id,
    author: params.authorSummary,
    targetType: data.target_type,
    targetId: data.target_id,
    parentId: data.parent_id,
    body: data.body,
    createdAt: data.created_at,
    replies: [],
  };
}

export async function submitContentReport(params: {
  reporterId: string;
  targetType: 'post' | 'comment' | 'video' | 'user' | 'community' | 'message';
  targetId: string;
  reason: string;
  details?: string;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  const { error } = await supabase.from('reports').insert({
    reporter_id: params.reporterId,
    target_type: params.targetType,
    target_id: params.targetId,
    reason: params.reason.trim(),
    details: params.details?.trim() ?? '',
  });
  if (error) throw error;
}

export async function fetchTrendingTopics(): Promise<TrendingTopic[]> {
  if (!isSupabaseConfigured || !supabase) return PREVIEW_TRENDING_TOPICS;

  const { data, error } = await supabase
    .from('posts')
    .select('topic_tags')
    .eq('moderation_status', 'approved')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) throw error;
  if (!data || data.length === 0) return [];

  const counts = new Map<string, number>();
  for (const row of data) {
    for (const tag of row.topic_tags ?? []) {
      const clean = tag.replace(/^#/, '').trim();
      if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, postsCount]) => ({ tag, postsCount }))
    .sort((a, b) => b.postsCount - a.postsCount)
    .slice(0, 5);
}
