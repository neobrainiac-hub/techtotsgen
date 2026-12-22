import { z } from 'zod';
import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
import type { PlaylistSummary, VideoItem } from '../types/domain';
import { PRESET_AVATARS } from './onboardingService';
import { sanitizeMediaUrl } from './socialService';

export const uploadVideoSchema = z.object({
  title: z.string().trim().min(3, 'Video title must be at least 3 characters.').max(140),
  description: z.string().trim().max(2000).optional().default(''),
  category: z.enum(['stem', 'coding', 'design', 'faith', 'general']).default('stem'),
});

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatViews(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}K views`;
  }
  return `${count} ${count === 1 ? 'view' : 'views'}`;
}

export const PREVIEW_VIDEOS: VideoItem[] = [
  {
    id: 'preview-video-design-tokens',
    creatorId: 'preview-david',
    creator: {
      id: 'preview-david',
      displayName: 'David Kim',
      username: 'david_py',
      avatarUrl: PRESET_AVATARS[1].url,
      primaryRole: 'mentor',
    },
    title: 'Design Systems: Dark Mode Tokens & Accessible Contrast',
    description:
      'Walkthrough of tonal surface elevation, WCAG AA contrast pairing, and responsive spacing grids used in TechTotsGen.',
    category: 'design',
    videoUrl: '',
    thumbnailUrl: '/src/assets/images/nigerian_live_mentor_1797094461408.jpg',
    durationSeconds: 860,
    viewsCount: 12400,
    isPublished: true,
    createdAt: new Date(Date.now() - 2 * 86400 * 1000).toISOString(),
    viewerHasSaved: true,
    viewerIsSubscribed: false,
  },
  {
    id: 'preview-video-servo-kinematics',
    creatorId: 'preview-amara',
    creator: {
      id: 'preview-amara',
      displayName: 'Amara Okafor',
      username: 'amara_robotics',
      avatarUrl: PRESET_AVATARS[0].url,
      primaryRole: 'creator',
    },
    title: 'Inverse Kinematics for Two-Axis Servo Arms',
    description:
      'Step-by-step robotics lab covering PWM signal clamping, Python telemetry logging, and safe servo calibration.',
    category: 'stem',
    videoUrl: '',
    thumbnailUrl: '/src/assets/images/nigerian_watch_robotics_1797094463878.jpg',
    durationSeconds: 1185,
    viewsCount: 8100,
    isPublished: true,
    createdAt: new Date(Date.now() - 4 * 86400 * 1000).toISOString(),
    viewerHasSaved: false,
    viewerIsSubscribed: true,
  },
  {
    id: 'preview-video-makerspace-essentials',
    creatorId: 'preview-jordan',
    creator: {
      id: 'preview-jordan',
      displayName: 'Young Builders Guild',
      username: 'jordan_builds',
      avatarUrl: PRESET_AVATARS[2].url,
      primaryRole: 'learner',
    },
    title: 'Makerspace Hardware Essentials',
    description:
      'Clean workbench habits, breadboard power rails, and microcontroller safety checks for first-time builders.',
    category: 'stem',
    videoUrl: '',
    thumbnailUrl: '/src/assets/images/nigerian_makerspace_lab_1797094461772.jpg',
    durationSeconds: 492,
    viewsCount: 4900,
    isPublished: true,
    createdAt: new Date(Date.now() - 6 * 86400 * 1000).toISOString(),
    viewerHasSaved: false,
    viewerIsSubscribed: false,
  },
  {
    id: 'preview-video-python-loops',
    creatorId: 'preview-david',
    creator: {
      id: 'preview-david',
      displayName: 'David Kim',
      username: 'david_py',
      avatarUrl: PRESET_AVATARS[1].url,
      primaryRole: 'mentor',
    },
    title: 'Python Loops & State Machines (Workshop Replay)',
    description:
      'Build clean finite state machines in Python to control robotics sensors and interactive arcade logic.',
    category: 'coding',
    videoUrl: '',
    thumbnailUrl: '/src/assets/images/nigerian_watch_coding_1797094461972.jpg',
    durationSeconds: 2880,
    viewsCount: 6200,
    isPublished: true,
    createdAt: new Date(Date.now() - 8 * 86400 * 1000).toISOString(),
    viewerHasSaved: false,
    viewerIsSubscribed: false,
  },
];

export const PREVIEW_PLAYLISTS: PlaylistSummary[] = [
  {
    id: 'preview-pl-robotics',
    ownerId: 'preview-current-user',
    title: 'Weekend Robotics Bootcamp',
    isPublic: false,
    videoIds: [
      'preview-video-servo-kinematics',
      'preview-video-makerspace-essentials',
    ],
    createdAt: new Date(Date.now() - 86400 * 1000).toISOString(),
  },
  {
    id: 'preview-pl-ui',
    ownerId: 'preview-david',
    title: 'UI & Typography Foundations',
    isPublic: true,
    videoIds: ['preview-video-design-tokens', 'preview-video-python-loops'],
    createdAt: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
  },
];

interface RawVideoRow {
  id: string;
  creator_id: string;
  title: string;
  description: string;
  category: string;
  video_url: string;
  thumbnail_url: string | null;
  duration_seconds: number;
  views_count: number;
  is_published: boolean;
  created_at: string;
  creator?: {
    id: string;
    display_name: string | null;
    username: string | null;
    avatar_url: string | null;
    primary_role: 'learner' | 'creator' | 'mentor' | null;
  } | null;
}

async function hydrateVideos(rows: RawVideoRow[], viewerId?: string | null): Promise<VideoItem[]> {
  if (rows.length === 0) return [];
  const client = supabase;
  if (!client) return [];

  const videoIds = rows.map((r) => r.id);
  const creatorIds = Array.from(new Set(rows.map((r) => r.creator_id)));

  const [savedRes, followsRes] = await Promise.all([
    viewerId
      ? client
          .from('saved_items')
          .select('item_id')
          .eq('user_id', viewerId)
          .eq('item_type', 'video')
          .in('item_id', videoIds)
      : Promise.resolve({ data: [] as Array<{ item_id: string }> }),
    viewerId
      ? client
          .from('follows')
          .select('following_id')
          .eq('follower_id', viewerId)
          .in('following_id', creatorIds)
      : Promise.resolve({ data: [] as Array<{ following_id: string }> }),
  ]);

  const savedSet = new Set((savedRes.data ?? []).map((s) => s.item_id));
  const subSet = new Set((followsRes.data ?? []).map((f) => f.following_id));

  return rows.map((row) => {
    const c = Array.isArray(row.creator) ? row.creator[0] : row.creator;
    return {
      id: row.id,
      creatorId: row.creator_id,
      creator: {
        id: c?.id ?? row.creator_id,
        displayName: c?.display_name || c?.username || 'Creator',
        username: c?.username || 'creator',
        avatarUrl: c?.avatar_url ?? null,
        primaryRole: c?.primary_role ?? 'creator',
      },
      title: row.title,
      description: row.description,
      category: row.category,
      videoUrl: sanitizeMediaUrl(row.video_url) ?? '',
      thumbnailUrl: sanitizeMediaUrl(row.thumbnail_url),
      durationSeconds: row.duration_seconds,
      viewsCount: row.views_count,
      isPublished: row.is_published,
      createdAt: row.created_at,
      viewerHasSaved: savedSet.has(row.id),
      viewerIsSubscribed: subSet.has(row.creator_id),
    };
  });
}

export async function fetchWatchCatalog(viewerId?: string | null): Promise<{
  videos: VideoItem[];
  playlists: PlaylistSummary[];
  isLive: boolean;
}> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return {
      videos: PREVIEW_VIDEOS,
      playlists: PREVIEW_PLAYLISTS,
      isLive: false,
    };
  }

  try {
    const [videosRes, playlistsRes] = await Promise.all([
      client
        .from('videos')
        .select(
          'id, creator_id, title, description, category, video_url, thumbnail_url, duration_seconds, views_count, is_published, created_at, creator:profiles!videos_creator_id_fkey(id, display_name, username, avatar_url, primary_role)',
        )
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(36),
      client
        .from('playlists')
        .select('id, owner_id, title, is_public, created_at, items:playlist_items(video_id)')
        .order('created_at', { ascending: false }),
    ]);

    if (videosRes.error) {
      if (isSchemaMissingError(videosRes.error)) {
        return {
          videos: PREVIEW_VIDEOS,
          playlists: PREVIEW_PLAYLISTS,
          isLive: false,
        };
      }
      throw videosRes.error;
    }

    const videos = await hydrateVideos(
      (videosRes.data ?? []) as unknown as RawVideoRow[],
      viewerId,
    );

    const playlists: PlaylistSummary[] = (playlistsRes.data ?? []).map((pl) => ({
      id: pl.id,
      ownerId: pl.owner_id,
      title: pl.title,
      isPublic: pl.is_public,
      videoIds: Array.isArray(pl.items) ? pl.items.map((i: { video_id: string }) => i.video_id) : [],
      createdAt: pl.created_at,
    }));

    return {
      videos,
      playlists,
      isLive: true,
    };
  } catch (err) {
    if (isSchemaMissingError(err)) {
      return {
        videos: PREVIEW_VIDEOS,
        playlists: PREVIEW_PLAYLISTS,
        isLive: false,
      };
    }
    throw err;
  }
}

export async function fetchVideoById(
  videoId: string,
  viewerId?: string | null,
): Promise<{ video: VideoItem | null; upNext: VideoItem[]; isLive: boolean }> {
  const client = supabase;
  if (!isSupabaseConfigured || !client || videoId.startsWith('preview-')) {
    const match =
      PREVIEW_VIDEOS.find((v) => v.id === videoId) ?? PREVIEW_VIDEOS[0];
    const upNext = PREVIEW_VIDEOS.filter((v) => v.id !== match.id);
    return { video: match, upNext, isLive: false };
  }

  const { data, error } = await client
    .from('videos')
    .select(
      'id, creator_id, title, description, category, video_url, thumbnail_url, duration_seconds, views_count, is_published, created_at, creator:profiles!videos_creator_id_fkey(id, display_name, username, avatar_url, primary_role)',
    )
    .eq('id', videoId)
    .maybeSingle();

  if (error) {
    if (isSchemaMissingError(error)) {
      const match = PREVIEW_VIDEOS[0];
      return { video: match, upNext: PREVIEW_VIDEOS.slice(1), isLive: false };
    }
    throw error;
  }
  if (!data) return { video: null, upNext: [], isLive: true };

  const [video] = await hydrateVideos([data as unknown as RawVideoRow], viewerId);
  const { data: related } = await client
    .from('videos')
    .select(
      'id, creator_id, title, description, category, video_url, thumbnail_url, duration_seconds, views_count, is_published, created_at, creator:profiles!videos_creator_id_fkey(id, display_name, username, avatar_url, primary_role)',
    )
    .eq('is_published', true)
    .neq('id', videoId)
    .order('created_at', { ascending: false })
    .limit(5);

  const upNext = await hydrateVideos(
    (related ?? []) as unknown as RawVideoRow[],
    viewerId,
  );

  return { video: video ?? null, upNext, isLive: true };
}

export async function toggleSaveVideo(
  videoId: string,
  userId: string,
  currentlySaved: boolean,
): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase || videoId.startsWith('preview-')) {
    return !currentlySaved;
  }
  if (currentlySaved) {
    const { error } = await supabase
      .from('saved_items')
      .delete()
      .eq('user_id', userId)
      .eq('item_type', 'video')
      .eq('item_id', videoId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase.from('saved_items').upsert(
    {
      user_id: userId,
      item_type: 'video',
      item_id: videoId,
    },
    { onConflict: 'user_id,item_type,item_id' },
  );
  if (error) throw error;
  return true;
}

export async function createPlaylistAndAddVideo(params: {
  ownerId: string;
  title: string;
  videoId: string;
  isPublic?: boolean;
}): Promise<PlaylistSummary> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const { data: pl, error: plError } = await supabase
    .from('playlists')
    .insert({
      owner_id: params.ownerId,
      title: params.title.trim(),
      is_public: Boolean(params.isPublic),
    })
    .select('id, owner_id, title, is_public, created_at')
    .single();

  if (plError) throw plError;

  await supabase.from('playlist_items').upsert(
    {
      playlist_id: pl.id,
      video_id: params.videoId,
      position: 0,
    },
    { onConflict: 'playlist_id,video_id' },
  );

  return {
    id: pl.id,
    ownerId: pl.owner_id,
    title: pl.title,
    isPublic: pl.is_public,
    videoIds: [params.videoId],
    createdAt: pl.created_at,
  };
}

export async function addVideoToPlaylist(playlistId: string, videoId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.from('playlist_items').upsert(
    {
      playlist_id: playlistId,
      video_id: videoId,
      position: 0,
    },
    { onConflict: 'playlist_id,video_id' },
  );
  if (error) throw error;
}

export async function uploadWatchAsset(
  userId: string,
  file: File,
  kind: 'video' | 'thumbnail',
): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase Storage is not configured yet.');
  }
  const allowedVideo = ['video/mp4', 'video/webm', 'video/quicktime'];
  const allowedImage = ['image/jpeg', 'image/png', 'image/webp'];
  if (kind === 'video' && !allowedVideo.includes(file.type)) {
    throw new Error('Please upload an MP4, WebM, or MOV video file.');
  }
  if (kind === 'thumbnail' && !allowedImage.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP thumbnail.');
  }
  if (file.size > 50 * 1024 * 1024) {
    throw new Error('File must be 50 MB or smaller for direct browser upload.');
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || (kind === 'video' ? 'mp4' : 'jpg');
  const safeExt = /^[a-z0-9]{2,5}$/.test(ext) ? ext : kind === 'video' ? 'mp4' : 'jpg';
  const filePath = `${userId}/${kind}-${Date.now()}.${safeExt}`;

  const { error: uploadError } = await supabase.storage
    .from('watch-media')
    .upload(filePath, file, { upsert: false, contentType: file.type });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('watch-media').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function recordVideoView(videoId: string): Promise<number | null> {
  if (!isSupabaseConfigured || !supabase || !videoId || videoId.startsWith('preview-')) {
    return null;
  }

  const { data, error } = await supabase.rpc('record_video_view', {
    p_video_id: videoId,
  });

  if (error) {
    if (isSchemaMissingError(error) || error.code === 'PGRST202') {
      return null;
    }
    throw error;
  }

  return typeof data === 'number' ? data : Number(data) || null;
}

/** Removes a video the creator uploaded. */
export async function deleteVideo(videoId: string, creatorId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase || videoId.startsWith('preview-')) return;
  const { error } = await supabase
    .from('videos')
    .delete()
    .eq('id', videoId)
    .eq('creator_id', creatorId);
  if (error) throw error;
}

export async function publishVideo(params: {
  creatorId: string;
  title: string;
  description: string;
  category: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  durationSeconds?: number;
}): Promise<VideoItem> {
  const safeVideoUrl = sanitizeMediaUrl(params.videoUrl);
  if (!safeVideoUrl) {
    throw new Error('Video URL must use https://, http://, or an approved media path.');
  }

  let safeThumbnailUrl: string | null = null;
  if (params.thumbnailUrl && params.thumbnailUrl.trim() !== '') {
    safeThumbnailUrl = sanitizeMediaUrl(params.thumbnailUrl);
    if (!safeThumbnailUrl) {
      throw new Error('Thumbnail URL must use https://, http://, or an approved media path.');
    }
  }

  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const normalizedDuration = Math.max(0, Math.round(params.durationSeconds ?? 0));

  const { data, error } = await supabase
    .from('videos')
    .insert({
      creator_id: params.creatorId,
      title: params.title.trim(),
      description: params.description.trim(),
      category: params.category,
      video_url: safeVideoUrl,
      thumbnail_url: safeThumbnailUrl,
      duration_seconds: normalizedDuration,
      is_published: true,
    })
    .select(
      'id, creator_id, title, description, category, video_url, thumbnail_url, duration_seconds, views_count, is_published, created_at, creator:profiles!videos_creator_id_fkey(id, display_name, username, avatar_url, primary_role)',
    )
    .single();

  if (error) throw error;
  const [hydrated] = await hydrateVideos([data as unknown as RawVideoRow], params.creatorId);
  return hydrated;
}
