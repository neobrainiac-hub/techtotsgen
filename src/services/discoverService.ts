import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { DiscoverCardItem, SuggestedCreator, TrendingTopic } from '../types/domain';
import { PRESET_AVATARS } from './onboardingService';
import { PREVIEW_TRENDING_TOPICS } from './socialService';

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
        !q ||
        person.displayName.toLowerCase().includes(q) ||
        person.username.toLowerCase().includes(q),
    );

    return {
      items: filtered,
      people: filteredPeople,
      followingIds: [],
      trendingTopics: PREVIEW_TRENDING_TOPICS,
      isLive: false,
    };
  }

  const [communitiesRes, postsRes, profilesRes, followsRes] = await Promise.all([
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
    supabase
      .from('profiles')
      .select('id, display_name, username, avatar_url, primary_role')
      .eq('status', 'active')
      .eq('onboarding_completed', true)
      .limit(12),
    params.viewerId
      ? supabase.from('follows').select('following_id').eq('follower_id', params.viewerId)
      : Promise.resolve({ data: [] as Array<{ following_id: string }> }),
  ]);

  const items: DiscoverCardItem[] = [];

  for (const c of communitiesRes.data ?? []) {
    items.push({
      id: `comm-${c.id}`,
      kind: 'Community',
      title: c.name,
      summary: c.description || 'Topic club & mentor-guided workspace.',
      category: mapCategorySlug(c.category || c.name),
      keywords: `${c.name} ${c.description} ${c.category}`.toLowerCase(),
      imageUrl: c.cover_url || '/src/assets/images/nigerian_makerspace_lab_1797094461772.jpg',
      actionLabel: 'Open community',
      actionPath: `/communities/${c.slug}`,
    });
  }

  for (const p of postsRes.data ?? []) {
    const firstMedia = Array.isArray(p.media_urls) && typeof p.media_urls[0] === 'string'
      ? p.media_urls[0]
      : null;
    const tagStr = (p.topic_tags ?? []).join(' ');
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

  const mergedItems = items.length > 0 ? items : PREVIEW_DISCOVER_CARDS;
  const filteredItems = mergedItems.filter((item) => {
    const catMatch = params.category === 'all' || item.category === params.category;
    const textMatch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.keywords.includes(q);
    return catMatch && textMatch;
  });

  const livePeople: SuggestedCreator[] = (profilesRes.data ?? [])
    .filter((p) => p.id !== params.viewerId && p.username)
    .map((p) => ({
      id: p.id,
      displayName: p.display_name || p.username || 'Creator',
      username: p.username || 'creator',
      subtitle: p.primary_role === 'mentor' ? 'Verified Mentor' : 'Creator & Builder',
      avatarUrl: p.avatar_url ?? null,
    }));

  const people = (livePeople.length > 0 ? livePeople : PREVIEW_DISCOVER_PEOPLE).filter(
    (p) =>
      !q ||
      p.displayName.toLowerCase().includes(q) ||
      p.username.toLowerCase().includes(q),
  );

  const followingIds = (followsRes.data ?? []).map((f) => f.following_id);

  return {
    items: filteredItems,
    people,
    followingIds,
    trendingTopics: PREVIEW_TRENDING_TOPICS,
    isLive: true,
  };
}

export async function toggleFollowUser(
  followerId: string,
  targetUserId: string,
  currentlyFollowing: boolean,
): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return !currentlyFollowing;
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
