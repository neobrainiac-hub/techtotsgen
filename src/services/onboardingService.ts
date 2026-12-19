import { z } from 'zod';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  InterestItem,
  NotificationSettings,
  PrimaryRole,
  SuggestedCommunity,
  SuggestedCreator,
} from '../types/domain';

export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

export const personalInfoSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required.').max(60),
  lastName: z.string().trim().min(1, 'Last name is required.').max(60),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please select a valid date of birth.')
    .refine((val) => {
      const dob = new Date(`${val}T00:00:00`);
      const now = new Date();
      return !Number.isNaN(dob.getTime()) && dob <= now && dob.getFullYear() >= 1900;
    }, 'Date of birth cannot be in the future.'),
  primaryRole: z.enum(['learner', 'creator', 'mentor']),
});

export const identitySchema = z.object({
  username: z
    .string()
    .trim()
    .regex(USERNAME_REGEX, 'Username must be 3-20 characters using letters, numbers, and underscores only.'),
  bio: z.string().trim().max(240, 'Bio must be 240 characters or fewer.').optional().default(''),
});

export function calculateAgeFromDob(dobString: string | null | undefined): number | null {
  if (!dobString) return null;
  const parts = dobString.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [year, month, day] = parts;
  const today = new Date();
  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

// Local SVG studio preset portraits (clean, dependency-free, Nigerian studio portrait tones)
export const PRESET_AVATARS = [
  {
    id: 'studio-purple',
    label: 'Lagos Violet',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="#7C3AED"/><circle cx="60" cy="45" r="20" fill="#8D5524"/><path d="M24 106c4-20 18-32 36-32s32 12 36 32" fill="#8D5524"/></svg>',
    )}`,
  },
  {
    id: 'studio-slate',
    label: 'Abuja Indigo',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="#3B1E6F"/><circle cx="60" cy="45" r="20" fill="#6B3E26"/><path d="M24 106c4-20 18-32 36-32s32 12 36 32" fill="#6B3E26"/></svg>',
    )}`,
  },
  {
    id: 'studio-amber',
    label: 'Naija Copper',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="#713700"/><circle cx="60" cy="45" r="20" fill="#A66A3E"/><path d="M24 106c4-20 18-32 36-32s32 12 36 32" fill="#A66A3E"/></svg>',
    )}`,
  },
];

export const DEFAULT_INTEREST_CATALOG: InterestItem[] = [
  { id: 'topic-software-coding', slug: 'software-coding', label: 'Software & Coding', category: 'topic' },
  { id: 'topic-robotics-hardware', slug: 'robotics-hardware', label: 'Robotics & Hardware', category: 'topic' },
  { id: 'topic-ui-ux-design', slug: 'ui-ux-design', label: 'UI/UX Design', category: 'topic' },
  { id: 'topic-science-space', slug: 'science-space', label: 'Science & Space', category: 'topic' },
  { id: 'topic-logic-games-arcade', slug: 'logic-games-arcade', label: 'Logic Games & Arcade', category: 'topic' },
  { id: 'topic-faith-bible-study', slug: 'faith-bible-study', label: 'Faith & Bible Study', category: 'topic' },
  { id: 'topic-digital-music', slug: 'digital-music', label: 'Digital Music', category: 'topic' },
  { id: 'topic-creative-writing', slug: 'creative-writing', label: 'Creative Writing', category: 'topic' },
  {
    id: 'style-hands-on-team-projects',
    slug: 'hands-on-team-projects',
    label: 'Hands-on team projects',
    category: 'learning_style',
  },
  {
    id: 'style-short-video-lessons',
    slug: 'short-video-lessons',
    label: 'Short video lessons',
    category: 'learning_style',
  },
  {
    id: 'style-live-classrooms',
    slug: 'live-classrooms',
    label: 'Live classrooms',
    category: 'learning_style',
  },
  {
    id: 'style-daily-reading-challenges',
    slug: 'daily-reading-challenges',
    label: 'Daily reading & challenges',
    category: 'learning_style',
  },
];

export const LEARNING_STYLE_DESCRIPTIONS: Record<string, string> = {
  'hands-on-team-projects': 'Build real prototypes with peers and mentors.',
  'short-video-lessons': 'Bite-sized visual walkthroughs in Watch.',
  'live-classrooms': 'Interactive Q&A workshops with instructors.',
  'daily-reading-challenges': 'Structured plans and arcade logic puzzles.',
};

export const PREVIEW_SUGGESTED_CREATORS: SuggestedCreator[] = [
  {
    id: 'preview-creator-jordan',
    displayName: 'Jordan Cole',
    username: 'jordan_ui',
    subtitle: 'UI Systems Mentor',
    avatarUrl: PRESET_AVATARS[0].url,
  },
  {
    id: 'preview-creator-amara',
    displayName: 'Amara Osei',
    username: 'amara_robotics',
    subtitle: 'Robotics & Hardware Lead',
    avatarUrl: PRESET_AVATARS[1].url,
  },
  {
    id: 'preview-creator-david',
    displayName: 'David Kim',
    username: 'david_logic',
    subtitle: 'Python & Logic Educator',
    avatarUrl: PRESET_AVATARS[2].url,
  },
];

export const PREVIEW_SUGGESTED_COMMUNITIES: SuggestedCommunity[] = [
  {
    id: 'preview-comm-builders',
    slug: 'young-builders-guild',
    name: 'Young Builders Guild',
    subtitle: 'Moderated · Hardware & Prototyping',
  },
  {
    id: 'preview-comm-code',
    slug: 'creative-code-studio',
    name: 'Creative Code Studio',
    subtitle: 'Moderated · Interactive Web & Python',
  },
];

export async function saveStep1PersonalInfo(
  userId: string,
  payload: {
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    primaryRole: PrimaryRole;
  },
) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const displayName = `${payload.firstName.trim()} ${payload.lastName.trim()}`.trim();
  const { error: profileErr } = await supabase
    .from('profiles')
    .update({
      first_name: payload.firstName.trim(),
      last_name: payload.lastName.trim(),
      display_name: displayName,
      date_of_birth: payload.dateOfBirth,
      primary_role: payload.primaryRole,
    })
    .eq('id', userId);

  if (profileErr) throw profileErr;

  const { data: ownProfile } = await supabase
    .rpc('get_own_profile')
    .maybeSingle();

  const age = calculateAgeFromDob(payload.dateOfBirth);
  const isMinor =
    ownProfile && typeof ownProfile === 'object' && 'is_minor' in ownProfile
      ? Boolean((ownProfile as { is_minor?: unknown }).is_minor)
      : age === null || age < 18;

  // Enforce strict Youth Safeguard privacy defaults when server computes is_minor = true
  if (isMinor) {
    const { error: prefErr } = await supabase
      .from('user_preferences')
      .upsert(
        {
          user_id: userId,
          dm_permission: 'followers',
          discoverable_profile: false,
        },
        { onConflict: 'user_id' },
      );
    if (prefErr) throw prefErr;
  }

  return ownProfile;
}

export async function checkUsernameAvailability(
  username: string,
  currentUserId?: string,
): Promise<{ available: boolean; error?: string }> {
  const cleaned = username.trim();
  if (!USERNAME_REGEX.test(cleaned)) {
    return { available: false, error: 'Invalid format' };
  }

  if (!isSupabaseConfigured || !supabase) {
    return { available: true };
  }

  const { data: rpcAvailable, error: rpcErr } = await supabase.rpc('is_username_available', {
    p_username: cleaned,
  });

  if (!rpcErr && typeof rpcAvailable === 'boolean') {
    return { available: rpcAvailable };
  }

  if (rpcErr && rpcErr.code !== 'PGRST202') {
    return { available: false, error: 'Unable to check' };
  }

  let query = supabase.from('profiles').select('id').ilike('username', cleaned);
  if (currentUserId) {
    query = query.neq('id', currentUserId);
  }

  const { data, error } = await query.maybeSingle();
  if (error) {
    return { available: false, error: 'Unable to check' };
  }
  return { available: !data };
}

export async function uploadProfileAvatar(userId: string, file: File): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image must be 5 MB or smaller.');
  }

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const filePath = `${userId}/avatar-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, { upsert: true, contentType: file.type });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function saveStep2Identity(
  userId: string,
  payload: {
    username: string;
    bio: string;
    avatarUrl: string | null;
  },
) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      username: payload.username.trim(),
      bio: payload.bio.trim(),
      avatar_url: payload.avatarUrl,
    })
    .eq('id', userId);

  if (error) throw error;
}

export async function fetchInterestsCatalog(): Promise<InterestItem[]> {
  if (!isSupabaseConfigured || !supabase) {
    return DEFAULT_INTEREST_CATALOG;
  }

  const { data, error } = await supabase
    .from('interests')
    .select('id, slug, label, category')
    .order('label', { ascending: true });

  if (error || !data || data.length === 0) {
    return DEFAULT_INTEREST_CATALOG;
  }
  return data as InterestItem[];
}

export async function fetchUserSelectedInterestSlugs(userId: string): Promise<string[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase
    .from('user_interests')
    .select('interest_id, interests(slug)')
    .eq('user_id', userId);

  if (error || !data) return [];

  return data
    .map((row: Record<string, unknown>) => {
      const nested = row.interests as { slug?: string } | null;
      return nested?.slug ?? '';
    })
    .filter(Boolean);
}

export async function saveStep3Interests(userId: string, selectedSlugs: string[]) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const { data: interestRows, error: fetchErr } = await supabase
    .from('interests')
    .select('id, slug')
    .in('slug', selectedSlugs);

  if (fetchErr) throw fetchErr;

  const { error: deleteErr } = await supabase
    .from('user_interests')
    .delete()
    .eq('user_id', userId);

  if (deleteErr) throw deleteErr;

  if (interestRows && interestRows.length > 0) {
    const { error: insertErr } = await supabase.from('user_interests').insert(
      interestRows.map((row) => ({
        user_id: userId,
        interest_id: row.id,
      })),
    );
    if (insertErr) throw insertErr;
  }
}

export async function fetchSuggestedConnections(currentUserId: string): Promise<{
  creators: SuggestedCreator[];
  communities: SuggestedCommunity[];
}> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      creators: PREVIEW_SUGGESTED_CREATORS,
      communities: PREVIEW_SUGGESTED_COMMUNITIES,
    };
  }

  const [{ data: profileRows }, { data: communityRows }] = await Promise.all([
    supabase.rpc('get_discoverable_profiles', {
      p_query: '',
      p_roles: ['mentor', 'creator'],
      p_limit: 5,
    }),
    supabase
      .from('communities')
      .select('id, slug, name, description, youth_safe_only')
      .eq('is_private', false)
      .limit(4),
  ]);

  const creators: SuggestedCreator[] =
    Array.isArray(profileRows) && profileRows.length > 0
      ? profileRows
          .filter((r: Record<string, unknown>) => String(r.id) !== currentUserId)
          .map((r: Record<string, unknown>) => ({
            id: String(r.id),
            displayName: String(r.display_name || r.username || 'TechTotsGen Member'),
            username: String(r.username || 'member'),
            subtitle:
              typeof r.bio === 'string' && r.bio
                ? r.bio
                : r.primary_role === 'mentor'
                  ? 'Verified Mentor'
                  : 'Creator',
            avatarUrl: typeof r.avatar_url === 'string' ? r.avatar_url : null,
            isLiveRecord: true,
          }))
      : [];

  const communities: SuggestedCommunity[] =
    communityRows && communityRows.length > 0
      ? communityRows.map((c) => ({
          id: String(c.id),
          slug: String(c.slug),
          name: String(c.name),
          subtitle: c.description || (c.youth_safe_only ? 'Youth-Safe Moderated Club' : 'Community Club'),
          isLiveRecord: true,
        }))
      : [];

  return { creators, communities };
}

export async function completeOnboardingWorkflow(
  userId: string,
  payload: {
    followedCreatorIds: string[];
    joinedCommunityIds: string[];
    notificationSettings: NotificationSettings;
  },
) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  if (payload.followedCreatorIds.length > 0) {
    const { error: followErr } = await supabase.from('follows').upsert(
      payload.followedCreatorIds.map((targetId) => ({
        follower_id: userId,
        following_id: targetId,
      })),
      { onConflict: 'follower_id,following_id' },
    );
    if (followErr) throw followErr;
  }

  if (payload.joinedCommunityIds.length > 0) {
    for (const communityId of payload.joinedCommunityIds) {
      const { error: joinErr } = await supabase.rpc('join_community', {
        p_community_id: communityId,
      });
      if (joinErr) throw joinErr;
    }
  }

  const { error: prefsErr } = await supabase
    .from('user_preferences')
    .upsert(
      {
        user_id: userId,
        notification_settings: payload.notificationSettings,
      },
      { onConflict: 'user_id' },
    );

  if (prefsErr) throw prefsErr;

  const { error: profErr } = await supabase
    .from('profiles')
    .update({ onboarding_completed: true })
    .eq('id', userId);

  if (profErr) throw profErr;
}
