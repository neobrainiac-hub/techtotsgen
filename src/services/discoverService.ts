import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
import type { DiscoverCardItem, SuggestedCreator, TrendingTopic } from '../types/domain';
import { PRESET_AVATARS } from './onboardingService';
import { PREVIEW_TRENDING_TOPICS, sanitizeMediaUrl } from './socialService';

export type DiscoverCategory = 'all' | 'stem' | 'design' | 'coding' | 'faith';

export const PREVIEW_DISCOVER_CARDS: DiscoverCardItem[] = [
  {
    id: 'disc-robotics-guild',
    kind: 'Community',
    title: 'Young Builders & Robotics Guild',
    summary: '4,820 members · Weekly hardware challenges and mentor reviews.',
    category: 'stem',
    keywords: 'robotics guild python hardware servo electronics stem',
    imageUrl: '/src/assets/images/nigerian_makerspace_lab_1797094461772.jpg',
    actionLabel: 'Open community',
    actionPath: '/communities/young-builders-guild',
  },
  {
    id: 'disc-design-series',
    kind: 'Watch Series',
    title: 'Design Systems & Creative Code',
    summary: '18 lessons · Color tokens, spacing grids, and responsive craft.',
    category: 'design',
    keywords: 'design systems ui workshop dark mode creative code tokens',
    imageUrl: '/src/assets/images/nigerian_live_mentor_1797094461408.jpg',
    actionLabel: 'View series',
    actionPath: '/posts/preview-post-ui-tokens',
  },
  {
    id: 'disc-python-arm',
    kind: 'Post',
    title: 'Two-Axis Servo Arm Inverse Kinematics',
    summary: 'Live Python telemetry walkthrough and angle clamping guide.',
    category: 'coding',
    keywords: 'python coding servo kinematics prototype robotics',
    imageUrl: '/src/assets/images/nigerian_watch_robotics_1797094463878.jpg',
    actionLabel: 'Open thread',
    actionPath: '/posts/preview-post-robotics-arm',
  },
  {
    id: 'disc-faith-circle',
    kind: 'Community',
    title: 'Faith & Scripture Circle',
    summary: '1,540 members · Weekly Bible reading plans, study notes, and discussions.',
    category: 'faith',
    keywords: 'faith bible scripture proverbs study circle reading plan',
    imageUrl: '/src/assets/images/community_faith_scripture_1797091596804.jpg',
    actionLabel: 'Open community',
    actionPath: '/communities/faith-scripture-circle',
  },
];

export const PREVIEW_DISCOVER_PEOPLE: SuggestedCreator[] = [
  {
    id: 'preview-amara',
    displayName: 'Amara Okafor',
    username: 'amara_robotics',
    subtitle: 'Robotics Mentor',
    avatarUrl: PRESET_AVATARS[0].url,
  },
  {
    id: 'preview-david',
    displayName: 'David Kim',
    username: 'david_py',
    subtitle: 'Python & UI Systems',
    avatarUrl: PRESET_AVATARS[1].url,
  },
  {
    id: 'preview-jordan',
    displayName: 'Jordan Cole',
    username: 'jordan_builds',
    subtitle: 'Student Maker',
    avatarUrl: PRESET_AVATARS[2].url,
  },
];

type RawProfileRow = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  primary_role: 'learner' | 'creator' | 'mentor' | null;
};

const PRESET_AVATAR_URLS = new Set(PRESET_AVATARS.map((a) => a.url));

function mapProfileRows(rows: RawProfileRow[]): SuggestedCreator[] {
  return rows
    .filter((p) => typeof p.username === 'string' && p.username)
    .map((p) => ({
      id: String(p.id),
      displayName: p.display_name || p.username || 'Creator',
      username: String(p.username),
      subtitle: p.primary_role === 'mentor' ? 'Verified Mentor' : 'Creator & Builder',
      avatarUrl:
        typeof p.avatar_url === 'string' && PRESET_AVATAR_URLS.has(p.avatar_url)
          ? p.avatar_url
          : sanitizeMediaUrl(typeof p.avatar_url === 'string' ? p.avatar_url : null),
    }));
}

/** Direct profiles lookup used when the discover RPC is not deployed. */
async function queryProfilesByTerm(term: string, limit: number): Promise<RawProfileRow[]> {
  if (!supabase) return [];
  const select = 'id, username, display_name, avatar_url, primary_role';
  const [byUsername, byDisplayName] = await Promise.all([
    supabase
      .from('profiles')
      .select(select)
      .eq('status', 'active')
      .ilike('username', `%${term}%`)
      .limit(limit),
    supabase
      .from('profiles')
      .select(select)
      .eq('status', 'active')
      .ilike('display_name', `%${term}%`)
      .limit(limit),
  ]);
  const err = byUsername.error ?? byDisplayName.error;
  if (err) {
    if (isSchemaMissingError(err)) return [];
    throw err;
  }
  const seen = new Set<string>();
  const merged: RawProfileRow[] = [];
  for (const row of [
    ...((byUsername.data ?? []) as RawProfileRow[]),
    ...((byDisplayName.data ?? []) as RawProfileRow[]),
  ]) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    merged.push(row);
  }
  return merged;
}

/** Finds people and creators by @username or display name, with a table fallback. */
export async function fetchDiscoverablePeople(
  query: string,
  viewerId?: string | null,
  limit = 12,
): Promise<SuggestedCreator[]> {
  const term = query.trim().replace(/^@/, '').trim();

  if (!isSupabaseConfigured || !supabase) {
    const needle = term.toLowerCase();
    return PREVIEW_DISCOVER_PEOPLE.filter(
      (person) =>
        !needle ||
        person.displayName.toLowerCase().includes(needle) ||
        person.username.toLowerCase().includes(needle),
    )
      .filter((person) => person.id !== viewerId)
      .slice(0, limit);
  }

  if (term) {
    const { data, error } = await supabase.rpc('get_discoverable_profiles', {
      p_query: term,
      p_roles: null,
      p_limit: limit,
    });
    if (!error && Array.isArray(data)) {
      return mapProfileRows(data as RawProfileRow[])
        .filter((person) => person.id !== viewerId)
        .slice(0, limit);
    }
    if (error && !isSchemaMissingError(error) && error.code !== 'PGRST202') {
      throw error;
    }
  }

  const rows = await queryProfilesByTerm(term, limit);
  return mapProfileRows(rows)
    .filter((person) => person.id !== viewerId)
    .slice(0, limit);
}

export async function searchCreators(
  query: string,
  viewerId?: string | null,
): Promise<SuggestedCreator[]> {
  return fetchDiscoverablePeople(query, viewerId, 12);
}

function mapCategorySlug(raw: string): DiscoverCardItem['category'] {
  const lower = raw.toLowerCase();
  if (lower.includes('faith') || lower.includes('bible')) return 'faith';
  if (lower.includes('design') || lower.includes('media')) return 'design';
  if (lower.includes('cod') || lower.includes('software') || lower.includes('python')) return 'coding';
  return 'stem';
}

export async function searchDiscoverEcosystem(params: {
  query: string;
  category: DiscoverCategory;
  viewerId?: string | null;
}): Promise<{
  items: DiscoverCardItem[];
  people: SuggestedCreator[];
  followingIds: string[];
  trendingTopics: TrendingTopic[];
  isLive: boolean;
}> {
  const q = params.query.trim().toLowerCase();
  // People are matched on display name or username, so a leading "@" is not part of the term.
  const peopleQuery = q.replace(/^@/, '').trim();

  if (!isSupabaseConfigured || !supabase) {
    const filtered = PREVIEW_DISCOVER_CARDS.filter((item) => {
      const catMatch = params.category === 'all' || item.category === params.category;
      const textMatch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.keywords.includes(q);
      return catMatch && textMatch;
    });

    const filteredPeople = PREVIEW_DISCOVER_PEOPLE.filter(
      (person) =>
        !peopleQuery ||
        person.displayName.toLowerCase().includes(peopleQuery) ||
        person.username.toLowerCase().includes(peopleQuery),
    );

    return {
      items: filtered,
      people: filteredPeople,
      followingIds: [],
      trendingTopics: PREVIEW_TRENDING_TOPICS,
      isLive: false,
    };
  }

  const [communitiesRes, postsRes, followsRes, people] = await Promise.all([
    supabase
      .from('communities')
      .select('id, slug, name, description, category, cover_url')
      .eq('is_private', false)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('posts')
      .select('id, title, body, media_urls, topic_tags, visibility, moderation_status')
      .eq('moderation_status', 'approved')
      .eq('visibility', 'public')
      .order('created_at', { ascending: false })
      .limit(20),
    params.viewerId
      ? supabase.from('follows').select('following_id').eq('follower_id', params.viewerId)
      : Promise.resolve({ data: [] as Array<{ following_id: string }>, error: null }),
    fetchDiscoverablePeople(peopleQuery, params.viewerId, 12),
  ]);

  if (communitiesRes.error) throw communitiesRes.error;
  if (postsRes.error) throw postsRes.error;
  if (followsRes.error) throw followsRes.error;

  const items: DiscoverCardItem[] = [];

  for (const c of communitiesRes.data ?? []) {
    items.push({
      id: `comm-${c.id}`,
      kind: 'Community',
      title: c.name,
      summary: c.description || 'Topic club & mentor-guided workspace.',
      category: mapCategorySlug(c.category || c.name),
      keywords: `${c.name} ${c.description} ${c.category}`.toLowerCase(),
      imageUrl:
        sanitizeMediaUrl(c.cover_url) ||
        '/src/assets/images/nigerian_makerspace_lab_1797094461772.jpg',
      actionLabel: 'Open community',
      actionPath: `/communities/${c.slug}`,
    });
  }

  const tagCounts = new Map<string, number>();
  for (const p of postsRes.data ?? []) {
    const firstMedia =
      Array.isArray(p.media_urls) && typeof p.media_urls[0] === 'string'
        ? sanitizeMediaUrl(p.media_urls[0])
        : null;
    const tagStr = (p.topic_tags ?? []).join(' ');
    for (const rawTag of p.topic_tags ?? []) {
      const clean = String(rawTag).replace(/^#/, '').trim();
      if (clean) tagCounts.set(clean, (tagCounts.get(clean) ?? 0) + 1);
    }
    items.push({
      id: `post-${p.id}`,
      kind: 'Post',
      title: p.title || (p.body.length > 60 ? `${p.body.slice(0, 60)}...` : p.body),
      summary: p.body.length > 110 ? `${p.body.slice(0, 110)}...` : p.body,
      category: mapCategorySlug(tagStr || p.body),
      keywords: `${p.title ?? ''} ${p.body} ${tagStr}`.toLowerCase(),
      imageUrl: firstMedia,
      actionLabel: 'Open thread',
      actionPath: `/posts/${p.id}`,
    });
  }

  const filteredItems = items.filter((item) => {
    const catMatch = params.category === 'all' || item.category === params.category;
    const textMatch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.keywords.includes(q);
    return catMatch && textMatch;
  });

  const followingIds = (followsRes.data ?? []).map((f) => f.following_id);
  const trendingTopics: TrendingTopic[] = Array.from(tagCounts.entries())
    .map(([tag, postsCount]) => ({ tag, postsCount }))
    .sort((a, b) => b.postsCount - a.postsCount)
    .slice(0, 5);

  return {
    items: filteredItems,
    people,
    followingIds,
    trendingTopics,
    isLive: true,
  };
}

export async function toggleFollowUser(
  followerId: string,
  targetUserId: string,
  currentlyFollowing: boolean,
): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return !currentlyFollowing;
  if (!followerId) {
    throw new Error('Please sign in to follow members.');
  }
  if (targetUserId.startsWith('preview-')) {
    throw new Error('Preview profiles cannot be followed in live mode.');
  }
  if (currentlyFollowing) {
    const { error } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', followerId)
      .eq('following_id', targetUserId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase
    .from('follows')
    .upsert(
      { follower_id: followerId, following_id: targetUserId },
      { onConflict: 'follower_id,following_id' },
    );
  if (error) throw error;
  return true;
}
