import { z } from 'zod';
import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AuthorSummary,
  EventItem,
  EventRegistration,
  EventScheduleSlot,
} from '../types/domain';
import { PRESET_AVATARS } from './onboardingService';
import { sanitizeMediaUrl } from './socialService';

export const EVENT_TRACK_OPTIONS = [
  'Robotics & Embedded',
  'Creative Code & UI',
  'Youth Faith & Ethics',
  'General Audience',
] as const;

export const createEventSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, 'Event title must be at least 4 characters.')
    .max(140, 'Event title must be 140 characters or fewer.'),
  description: z
    .string()
    .trim()
    .min(10, 'Please include a short overview of the event.')
    .max(1500, 'Description must be 1500 characters or fewer.'),
  category: z.string().trim().min(2).max(40).default('showcase'),
  startsAt: z.string().min(1, 'Please select a start date and time.'),
  endsAt: z.string().min(1, 'Please select an end date and time.'),
  locationLabel: z
    .string()
    .trim()
    .min(2, 'Please provide a location or room label.')
    .max(120),
  capacity: z.coerce
    .number()
    .int()
    .min(5, 'Capacity must be at least 5 attendees.')
    .max(5000, 'Capacity cannot exceed 5,000.'),
});

export const registerEventSchema = z.object({
  attendeeName: z
    .string()
    .trim()
    .min(2, 'Please enter the attendee name for the ticket.')
    .max(80, 'Attendee name must be 80 characters or fewer.'),
  trackInterest: z.string().trim().min(2, 'Select a track interest.').max(80),
});

function buildTicketCode(eventId: string, userId: string): string {
  let hash = 0;
  const seed = `${eventId}:${userId}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9000;
  }
  return `#TTG-${1000 + Math.abs(hash)}`;
}

const PREVIEW_ORGANIZERS: Record<string, AuthorSummary> = {
  david: {
    id: 'preview-david',
    displayName: 'David Kim',
    username: 'david_py',
    avatarUrl: PRESET_AVATARS[1].url,
    primaryRole: 'mentor',
  },
  amara: {
    id: 'preview-amara',
    displayName: 'Amara Okafor',
    username: 'amara_robotics',
    avatarUrl: PRESET_AVATARS[0].url,
    primaryRole: 'creator',
  },
};

export const PREVIEW_EVENTS: EventItem[] = [
  {
    id: 'preview-event-showcase-2026',
    organizerId: PREVIEW_ORGANIZERS.david.id,
    organizer: PREVIEW_ORGANIZERS.david,
    title: 'TechTotsGen Annual Curiosity Showcase 2026',
    description:
      'Present student robotics kits, creative code projects, and youth engineering demos live to families, educators, and mentors across the community.',
    category: 'Showcase',
    startsAt: '2026-12-18T17:00:00.000Z',
    endsAt: '2026-12-18T19:30:00.000Z',
    locationLabel: 'Virtual Summit · Main Stage',
    capacity: 200,
    confirmedCount: 158,
    bannerUrl: '/src/assets/images/nigerian_showcase_stage_1797094463353.jpg',
    schedule: [
      {
        time: '10:00 AM',
        title: 'Opening Keynote: Sparking Curiosity in Every Builder',
        speaker: 'David Kim',
      },
      {
        time: '10:45 AM',
        title: 'Live Rover & Servo Hardware Demos',
        speaker: 'Amara Okafor',
      },
      {
        time: '11:30 AM',
        title: 'Accessible UI & Game Design Lightning Talks',
        speaker: 'Jordan Cole',
      },
    ],
    viewerRegistration: null,
    createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'preview-event-robotics-lab',
    organizerId: PREVIEW_ORGANIZERS.amara.id,
    organizer: PREVIEW_ORGANIZERS.amara,
    title: 'Winter Robotics & Telemetry Build Sprint',
    description:
      'Hands-on weekend workshop calibrating two-axis servo arms, reading distance sensors in Python, and logging live rover milestones.',
    category: 'Workshop',
    startsAt: '2026-12-21T16:00:00.000Z',
    endsAt: '2026-12-21T18:00:00.000Z',
    locationLabel: 'Hardware Hall · Lab B',
    capacity: 60,
    confirmedCount: 44,
    bannerUrl: '/src/assets/images/nigerian_watch_robotics_1797094463878.jpg',
    schedule: [
      {
        time: '09:00 AM',
        title: 'Hardware Safety & Servo Wiring Check',
        speaker: 'Amara Okafor',
      },
      {
        time: '09:45 AM',
        title: 'Python Telemetry Stream Integration',
        speaker: 'David Kim',
      },
    ],
    viewerRegistration: null,
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'preview-event-design-jam',
    organizerId: PREVIEW_ORGANIZERS.david.id,
    organizer: PREVIEW_ORGANIZERS.david,
    title: 'Accessible Design Systems & Dual-Theme Jam',
    description:
      'Learn how to design calm, WCAG-compliant dark and light interfaces for youth education tools without visual clutter.',
    category: 'Design Jam',
    startsAt: '2026-12-27T18:00:00.000Z',
    endsAt: '2026-12-27T19:30:00.000Z',
    locationLabel: 'Creative Studio · Room 2',
    capacity: 120,
    confirmedCount: 72,
    bannerUrl: '/src/assets/images/nigerian_live_mentor_1797094461408.jpg',
    schedule: [
      {
        time: '01:00 PM',
        title: 'Color Tokens, Contrast & Tabular Typography',
        speaker: 'David Kim',
      },
    ],
    viewerRegistration: null,
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  },
];

interface RawEventRow {
  id: string;
  organizer_id: string;
  title: string;
  description: string;
  category?: string | null;
  starts_at: string;
  ends_at: string;
  location_label: string;
  capacity: number;
  banner_url: string | null;
  schedule_json?: unknown;
  created_at: string;
  organizer?: {
    id: string;
    display_name: string | null;
    username: string | null;
    avatar_url: string | null;
    primary_role: 'learner' | 'creator' | 'mentor' | null;
  } | null;
}

function parseSchedule(raw: unknown): EventScheduleSlot[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      time: typeof item.time === 'string' ? item.time : 'TBA',
      title: typeof item.title === 'string' ? item.title : 'Session block',
      speaker: typeof item.speaker === 'string' ? item.speaker : 'TechTotsGen Mentor',
    }));
}

function mapRawEvent(
  row: RawEventRow,
  counts: { confirmedCount: number; waitlistCount: number },
  viewerRegistration: EventRegistration | null,
): EventItem {
  const org = Array.isArray(row.organizer) ? row.organizer[0] : row.organizer;
  return {
    id: row.id,
    organizerId: row.organizer_id,
    organizer: {
      id: org?.id ?? row.organizer_id,
      displayName: org?.display_name || org?.username || 'TechTotsGen Organizer',
      username: org?.username || 'organizer',
      avatarUrl: org?.avatar_url ?? null,
      primaryRole: org?.primary_role ?? 'mentor',
    },
    title: row.title,
    description: row.description,
    category: row.category || 'Showcase',
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    locationLabel: row.location_label,
    capacity: row.capacity,
    confirmedCount: counts.confirmedCount,
    waitlistCount: counts.waitlistCount,
    bannerUrl: sanitizeMediaUrl(row.banner_url),
    schedule: parseSchedule(row.schedule_json),
    viewerRegistration,
    createdAt: row.created_at,
  };
}

const PREVIEW_REG_STORAGE_KEY = 'techtotsgen_preview_event_regs';

function readPreviewRegistrations(): Record<string, EventRegistration> {
  try {
    if (typeof sessionStorage === 'undefined') return {};
    const raw = sessionStorage.getItem(PREVIEW_REG_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, EventRegistration>) : {};
  } catch {
    return {};
  }
}

function writePreviewRegistration(eventId: string, reg: EventRegistration | null): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    const map = readPreviewRegistrations();
    if (reg) {
      map[eventId] = reg;
    } else {
      delete map[eventId];
    }
    sessionStorage.setItem(PREVIEW_REG_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

async function loadEventCountsMap(): Promise<
  Map<string, { confirmedCount: number; waitlistCount: number }>
> {
  const client = supabase!;
  let countsRes = await client.rpc('get_event_registration_counts');
  if (
    countsRes.error &&
    (isSchemaMissingError(countsRes.error) || countsRes.error.code === 'PGRST202')
  ) {
    countsRes = await client.rpc('get_event_confirmed_counts');
  }
  if (countsRes.error) throw countsRes.error;

  const countsMap = new Map<string, { confirmedCount: number; waitlistCount: number }>();
  for (const row of (countsRes.data ?? []) as Array<{
    event_id: string;
    confirmed_count?: number;
    waitlist_count?: number;
  }>) {
    countsMap.set(row.event_id, {
      confirmedCount: Number(row.confirmed_count) || 0,
      waitlistCount: Number(row.waitlist_count) || 0,
    });
  }
  return countsMap;
}

export async function fetchEvents(
  viewerId?: string | null,
): Promise<{ events: EventItem[]; isLive: boolean }> {
  const client = supabase;
  const fallbackResult = () => {
    const previewRegs = readPreviewRegistrations();
    return {
      events: PREVIEW_EVENTS.map((ev) => {
        const reg = previewRegs[ev.id] ?? ev.viewerRegistration;
        const confirmedBump = reg?.status === 'confirmed' ? 1 : 0;
        const waitlistBump = reg?.status === 'waitlist' ? 1 : 0;
        return {
          ...ev,
          confirmedCount: ev.confirmedCount + confirmedBump,
          waitlistCount: (ev.waitlistCount ?? 0) + waitlistBump,
          viewerRegistration: reg,
        };
      }),
      isLive: false,
    };
  };

  if (!isSupabaseConfigured || !client) {
    return fallbackResult();
  }

  const [eventsRes, countsMap, viewerRegsRes] = await Promise.all([
    client
      .from('events')
      .select(
        'id, organizer_id, title, description, category, starts_at, ends_at, location_label, capacity, banner_url, schedule_json, created_at, organizer:profiles!events_organizer_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .order('starts_at', { ascending: true }),
    loadEventCountsMap(),
    viewerId
      ? client
          .from('event_registrations')
          .select('event_id, user_id, track_interest, status, ticket_code, attendee_name, registered_at')
          .eq('user_id', viewerId)
      : Promise.resolve({ data: [], error: null }),
  ]);

  let rows = (eventsRes.data ?? []) as unknown as RawEventRow[];
  if (eventsRes.error) {
    const isColumnOrSchemaErr =
      isSchemaMissingError(eventsRes.error) || eventsRes.error.code === '42703';
    if (!isColumnOrSchemaErr) {
      throw eventsRes.error;
    }
    const baseEventsRes = await client
      .from('events')
      .select(
        'id, organizer_id, title, description, starts_at, ends_at, location_label, capacity, banner_url, created_at, organizer:profiles!events_organizer_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .order('starts_at', { ascending: true });
    if (baseEventsRes.error) {
      throw baseEventsRes.error;
    }
    rows = (baseEventsRes.data ?? []) as unknown as RawEventRow[];
  }

  if (viewerRegsRes.error) throw viewerRegsRes.error;

  if (rows.length === 0) {
    return { events: [], isLive: true };
  }

  const regMap = new Map<string, EventRegistration>();
  for (const reg of viewerRegsRes.data ?? []) {
    if (reg.status === 'cancelled') continue;
    regMap.set(reg.event_id, {
      eventId: reg.event_id,
      userId: reg.user_id,
      trackInterest: reg.track_interest,
      status: reg.status,
      ticketCode: reg.ticket_code || buildTicketCode(reg.event_id, reg.user_id),
      attendeeName: reg.attendee_name || 'Registered Builder',
      registeredAt: reg.registered_at,
    });
  }

  return {
    events: rows.map((row) =>
      mapRawEvent(
        row,
        countsMap.get(row.id) ?? { confirmedCount: 0, waitlistCount: 0 },
        regMap.get(row.id) ?? null,
      ),
    ),
    isLive: true,
  };
}

export async function fetchEventById(
  eventId: string,
  viewerId?: string | null,
): Promise<{ event: EventItem | null; isLive: boolean }> {
  if (!isSupabaseConfigured || !supabase) {
    const previewRegs = readPreviewRegistrations();
    const match = PREVIEW_EVENTS.find((e) => e.id === eventId) ?? null;
    if (!match) return { event: null, isLive: false };
    const reg = previewRegs[match.id] ?? match.viewerRegistration;
    const confirmedBump = reg?.status === 'confirmed' ? 1 : 0;
    const waitlistBump = reg?.status === 'waitlist' ? 1 : 0;
    return {
      event: {
        ...match,
        confirmedCount: match.confirmedCount + confirmedBump,
        waitlistCount: (match.waitlistCount ?? 0) + waitlistBump,
        viewerRegistration: reg,
      },
      isLive: false,
    };
  }
  if (eventId.startsWith('preview-')) {
    return { event: null, isLive: true };
  }

  const [eventRes, countsMap, regRes] = await Promise.all([
    supabase
      .from('events')
      .select(
        'id, organizer_id, title, description, category, starts_at, ends_at, location_label, capacity, banner_url, schedule_json, created_at, organizer:profiles!events_organizer_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .eq('id', eventId)
      .maybeSingle(),
    loadEventCountsMap(),
    viewerId
      ? supabase
          .from('event_registrations')
          .select('event_id, user_id, track_interest, status, ticket_code, attendee_name, registered_at')
          .eq('event_id', eventId)
          .eq('user_id', viewerId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (eventRes.error) throw eventRes.error;
  if (regRes.error) throw regRes.error;
  if (!eventRes.data) return { event: null, isLive: true };

  const reg = regRes.data;
  const viewerReg: EventRegistration | null =
    reg && reg.status !== 'cancelled'
      ? {
          eventId: reg.event_id,
          userId: reg.user_id,
          trackInterest: reg.track_interest,
          status: reg.status,
          ticketCode: reg.ticket_code || buildTicketCode(reg.event_id, reg.user_id),
          attendeeName: reg.attendee_name || 'Registered Builder',
          registeredAt: reg.registered_at,
        }
      : null;

  return {
    event: mapRawEvent(
      eventRes.data as unknown as RawEventRow,
      countsMap.get(eventId) ?? { confirmedCount: 0, waitlistCount: 0 },
      viewerReg,
    ),
    isLive: true,
  };
}

export async function registerForEvent(params: {
  event: EventItem;
  userId: string;
  attendeeName: string;
  trackInterest: string;
}): Promise<EventRegistration & { confirmedCount?: number; waitlistCount?: number }> {
  const ticketCode = buildTicketCode(params.event.id, params.userId);
  const previewStatus: 'confirmed' | 'waitlist' =
    params.event.confirmedCount >= params.event.capacity ? 'waitlist' : 'confirmed';

  if (!isSupabaseConfigured || !supabase) {
    const existingMap = readPreviewRegistrations();
    const existing = existingMap[params.event.id];
    if (existing && (existing.status === 'confirmed' || existing.status === 'waitlist')) {
      throw new Error('You are already registered for this event.');
    }
    const localReg: EventRegistration = {
      eventId: params.event.id,
      userId: params.userId,
      attendeeName: params.attendeeName.trim(),
      trackInterest: params.trackInterest,
      status: previewStatus,
      ticketCode,
      registeredAt: new Date().toISOString(),
    };
    writePreviewRegistration(params.event.id, localReg);
    return {
      ...localReg,
      confirmedCount:
        previewStatus === 'confirmed'
          ? params.event.confirmedCount + 1
          : params.event.confirmedCount,
      waitlistCount:
        previewStatus === 'waitlist'
          ? (params.event.waitlistCount ?? 0) + 1
          : (params.event.waitlistCount ?? 0),
    };
  }

  if (!params.userId) {
    throw new Error('Please sign in to register for this event.');
  }
  if (params.event.id.startsWith('preview-')) {
    throw new Error('Preview events cannot accept registrations in live mode.');
  }

  const { data, error } = await supabase.rpc('register_for_event', {
    p_event_id: params.event.id,
    p_attendee_name: params.attendeeName.trim(),
    p_track_interest: params.trackInterest,
  });

  if (error) throw error;
  if (!data || typeof data !== 'object') {
    throw new Error('Could not complete event registration.');
  }

  const rec = data as Record<string, unknown>;
  return {
    eventId: String(rec.event_id ?? params.event.id),
    userId: String(rec.user_id ?? params.userId),
    trackInterest: String(rec.track_interest ?? params.trackInterest),
    status: (rec.status as EventRegistration['status']) ?? 'confirmed',
    ticketCode: String(rec.ticket_code || ticketCode),
    attendeeName: String(rec.attendee_name || params.attendeeName.trim()),
    registeredAt: String(rec.registered_at ?? new Date().toISOString()),
    confirmedCount: typeof rec.confirmed_count === 'number' ? rec.confirmed_count : undefined,
    waitlistCount: typeof rec.waitlist_count === 'number' ? rec.waitlist_count : undefined,
  };
}

export async function cancelEventRegistration(
  eventId: string,
  userId: string,
): Promise<{
  cancelled: boolean;
  promotedUserId: string | null;
  confirmedCount?: number;
  waitlistCount?: number;
}> {
  if (!isSupabaseConfigured || !supabase) {
    const existing = readPreviewRegistrations()[eventId];
    writePreviewRegistration(eventId, null);
    return {
      cancelled: Boolean(existing),
      promotedUserId: null,
    };
  }
  if (!userId) {
    throw new Error('Please sign in to manage your registration.');
  }
  if (eventId.startsWith('preview-')) {
    throw new Error('Preview event registrations cannot be modified in live mode.');
  }

  const { data, error } = await supabase.rpc('cancel_event_registration', {
    p_event_id: eventId,
  });
  if (error) throw error;

  const rec = (data ?? {}) as Record<string, unknown>;
  return {
    cancelled: Boolean(rec.cancelled),
    promotedUserId: rec.promoted_user_id ? String(rec.promoted_user_id) : null,
    confirmedCount: typeof rec.confirmed_count === 'number' ? rec.confirmed_count : undefined,
    waitlistCount: typeof rec.waitlist_count === 'number' ? rec.waitlist_count : undefined,
  };
}

export async function createEvent(params: {
  organizerId: string;
  organizerSummary: AuthorSummary;
  title: string;
  description: string;
  category: string;
  startsAt: string;
  endsAt: string;
  locationLabel: string;
  capacity: number;
}): Promise<EventItem> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const startsIso = new Date(params.startsAt).toISOString();
  const endsIso = new Date(params.endsAt).toISOString();

  const { data, error } = await supabase
    .from('events')
    .insert({
      organizer_id: params.organizerId,
      title: params.title.trim(),
      description: params.description.trim(),
      category: params.category.trim() || 'Showcase',
      starts_at: startsIso,
      ends_at: endsIso,
      location_label: params.locationLabel.trim(),
      capacity: params.capacity,
      banner_url: '/src/assets/images/nigerian_showcase_stage_1797094463353.jpg',
    })
    .select('id, organizer_id, title, description, category, starts_at, ends_at, location_label, capacity, banner_url, schedule_json, created_at')
    .single();

  if (error) throw error;

  return {
    id: data.id,
    organizerId: data.organizer_id,
    organizer: params.organizerSummary,
    title: data.title,
    description: data.description,
    category: data.category || 'Showcase',
    startsAt: data.starts_at,
    endsAt: data.ends_at,
    locationLabel: data.location_label,
    capacity: data.capacity,
    confirmedCount: 0,
    waitlistCount: 0,
    bannerUrl: sanitizeMediaUrl(data.banner_url),
    schedule: [],
    viewerRegistration: null,
    createdAt: data.created_at,
  };
}
