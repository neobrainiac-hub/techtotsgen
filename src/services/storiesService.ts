import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
import { PRESET_AVATARS } from './onboardingService';
import { sanitizeMediaUrl } from './socialService';

export const STORY_LIFETIME_HOURS = 24;
export const STORY_IMAGE_DURATION_MS = 5000;

export const STORY_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const STORY_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
export const STORY_MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const STORY_MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export type StoryMediaType = 'image' | 'video';

export interface StoryAuthor {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
}

export interface StoryItem {
  id: string;
  authorId: string;
  author: StoryAuthor;
  mediaUrl: string;
  mediaType: StoryMediaType;
  createdAt: string;
  expiresAt: string;
}

export interface StoryGroup {
  authorId: string;
  author: StoryAuthor;
  stories: StoryItem[];
}

interface StoryRow {
  id: string;
  author_id: string;
  media_url: string;
  media_type: string;
  created_at: string;
  expires_at: string;
  author:
    | { id: string; display_name: string | null; username: string | null; avatar_url: string | null }
    | { id: string; display_name: string | null; username: string | null; avatar_url: string | null }[]
    | null;
}

const STORY_SELECT =
  'id, author_id, media_url, media_type, created_at, expires_at, author:profiles!stories_author_id_fkey(id, display_name, username, avatar_url)';

export function storyMediaTypeForFile(file: File): StoryMediaType | null {
  if (STORY_IMAGE_TYPES.includes(file.type)) return 'image';
  if (STORY_VIDEO_TYPES.includes(file.type)) return 'video';
  return null;
}

/** Returns a human-readable reason the file cannot be posted as a story, or null when it can. */
export function storyMediaError(file: File): string | null {
  const mediaType = storyMediaTypeForFile(file);
  if (!mediaType) {
    return 'Stories only accept a photo (JPG, PNG, WebP, GIF) or a video (MP4, WebM, MOV).';
  }
  if (mediaType === 'video' && file.size > STORY_MAX_VIDEO_BYTES) {
    return 'Story videos must be 50 MB or smaller.';
  }
  if (mediaType === 'image' && file.size > STORY_MAX_IMAGE_BYTES) {
    return 'Story photos must be 10 MB or smaller.';
  }
  return null;
}

export function isStoryActive(expiresAt: string, now: number = Date.now()): boolean {
  const expiry = new Date(expiresAt).getTime();
  return Number.isFinite(expiry) && expiry > now;
}

export function formatStoryTimeLeft(expiresAt: string, now: number = Date.now()): string {
  const remaining = new Date(expiresAt).getTime() - now;
  if (!Number.isFinite(remaining) || remaining <= 0) return 'Expired';
  const hours = Math.floor(remaining / 3_600_000);
  if (hours >= 1) return `${hours}h left`;
  const minutes = Math.max(1, Math.floor(remaining / 60_000));
  return `${minutes}m left`;
}

function storyAuthorFromRow(row: StoryRow): StoryAuthor {
  const profile = Array.isArray(row.author) ? row.author[0] : row.author;
  return {
    id: profile?.id ?? row.author_id,
    displayName: profile?.display_name || profile?.username || 'TechTotsGen Member',
    username: profile?.username || 'member',
    avatarUrl: profile?.avatar_url ?? null,
  };
}

function mapStoryRow(row: StoryRow): StoryItem {
  return {
    id: row.id,
    authorId: row.author_id,
    author: storyAuthorFromRow(row),
    mediaUrl: sanitizeMediaUrl(row.media_url) ?? row.media_url,
    mediaType: row.media_type === 'video' ? 'video' : 'image',
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

/** Groups stories per author, newest group first, stories oldest first. */
export function groupStories(items: StoryItem[]): StoryGroup[] {
  const groups = new Map<string, StoryGroup>();
  for (const item of items) {
    const existing = groups.get(item.authorId);
    if (existing) {
      existing.stories.push(item);
    } else {
      groups.set(item.authorId, { authorId: item.authorId, author: item.author, stories: [item] });
    }
  }
  for (const group of groups.values()) {
    group.stories.sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  }
  const latest = (group: StoryGroup) =>
    Math.max(...group.stories.map((story) => new Date(story.createdAt).getTime()));
  return Array.from(groups.values()).sort((a, b) => latest(b) - latest(a));
}

const PREVIEW_STORY_GROUPS: StoryGroup[] = [
  {
    authorId: 'preview-amara',
    author: {
      id: 'preview-amara',
      displayName: 'Amara Okafor',
      username: 'amara_robotics',
      avatarUrl: PRESET_AVATARS[0].url,
    },
    stories: [
      {
        id: 'preview-story-amara-1',
        authorId: 'preview-amara',
        author: {
          id: 'preview-amara',
          displayName: 'Amara Okafor',
          username: 'amara_robotics',
          avatarUrl: PRESET_AVATARS[0].url,
        },
        mediaUrl: '/src/assets/images/feed_robotic_arm_lab_1797091598088.jpg',
        mediaType: 'image',
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() + 22 * 60 * 60 * 1000).toISOString(),
      },
    ],
  },
  {
    authorId: 'preview-david',
    author: {
      id: 'preview-david',
      displayName: 'David Kim',
      username: 'david_py',
      avatarUrl: PRESET_AVATARS[1].url,
    },
    stories: [
      {
        id: 'preview-story-david-1',
        authorId: 'preview-david',
        author: {
          id: 'preview-david',
          displayName: 'David Kim',
          username: 'david_py',
          avatarUrl: PRESET_AVATARS[1].url,
        },
        mediaUrl: '/src/assets/images/feed_ui_systems_studio_1797091597836.jpg',
        mediaType: 'image',
        createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() + 19 * 60 * 60 * 1000).toISOString(),
      },
    ],
  },
];

/** Session-only stories created while Supabase is not configured. */
const previewStories: StoryItem[] = [];

function previewGroups(): StoryGroup[] {
  return groupStories([...previewStories, ...PREVIEW_STORY_GROUPS.flatMap((g) => g.stories)]);
}

export async function uploadStoryMedia(
  userId: string,
  file: File,
): Promise<{ mediaUrl: string; mediaType: StoryMediaType }> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase Storage is not configured yet.');
  }
  const mediaType = storyMediaTypeForFile(file);
  const validationError = storyMediaError(file);
  if (!mediaType || validationError) {
    throw new Error(validationError ?? 'Stories only accept a photo or a video.');
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || (mediaType === 'video' ? 'mp4' : 'jpg');
  const safeExt = /^[a-z0-9]{2,5}$/.test(ext) ? ext : mediaType === 'video' ? 'mp4' : 'jpg';
  const filePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

  const { error: uploadError } = await supabase.storage
    .from('story-media')
    .upload(filePath, file, { upsert: false, contentType: file.type });
  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('story-media').getPublicUrl(filePath);
  return { mediaUrl: data.publicUrl, mediaType };
}

export async function createStory(params: {
  authorId: string;
  author: StoryAuthor;
  mediaUrl: string;
  mediaType: StoryMediaType;
}): Promise<StoryItem> {
  // Preview mode keeps the in-session object URL; the database path only accepts safe http(s) URLs.
  const mediaUrl = isSupabaseConfigured
    ? sanitizeMediaUrl(params.mediaUrl)
    : params.mediaUrl.trim() || null;
  if (!mediaUrl) {
    throw new Error('That story media could not be read. Please choose the file again.');
  }

  if (!isSupabaseConfigured || !supabase) {
    const now = Date.now();
    const previewStory: StoryItem = {
      id: `preview-story-${now}`,
      authorId: params.authorId,
      author: params.author,
      mediaUrl,
      mediaType: params.mediaType,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + STORY_LIFETIME_HOURS * 60 * 60 * 1000).toISOString(),
    };
    previewStories.unshift(previewStory);
    return previewStory;
  }

  const { data, error } = await supabase
    .from('stories')
    .insert({
      author_id: params.authorId,
      media_url: mediaUrl,
      media_type: params.mediaType,
    })
    .select(STORY_SELECT)
    .single();

  if (error) throw error;
  return mapStoryRow(data as unknown as StoryRow);
}

export async function fetchStoryGroups(): Promise<StoryGroup[]> {
  if (!isSupabaseConfigured || !supabase) return previewGroups();

  const { data, error } = await supabase
    .from('stories')
    .select(STORY_SELECT)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    if (isSchemaMissingError(error)) return [];
    throw error;
  }
  return groupStories(((data ?? []) as unknown as StoryRow[]).map(mapStoryRow));
}

export async function fetchStoryGroup(authorId: string): Promise<StoryGroup | null> {
  const groups = await fetchStoryGroups();
  return groups.find((group) => group.authorId === authorId) ?? null;
}

export async function deleteStory(storyId: string, authorId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const index = previewStories.findIndex((story) => story.id === storyId);
    if (index >= 0) previewStories.splice(index, 1);
    return;
  }

  const { error } = await supabase
    .from('stories')
    .delete()
    .eq('id', storyId)
    .eq('author_id', authorId);
  if (error && !isSchemaMissingError(error)) throw error;
}
