import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';

import { configureSupabaseForTests } from '../src/lib/supabase.ts';
import {
  fetchBibleBookmarks,
  fetchBibleHistory,
  fetchBiblePlans,
  logBibleChapterHistory,
  toggleBibleBookmark,
} from '../src/services/bibleService.ts';
import {
  fetchCommunityDiscussions,
  moderateCommunityPost,
} from '../src/services/communitiesService.ts';
import {
  cancelEventRegistration,
  fetchEvents,
  registerForEvent,
} from '../src/services/eventsService.ts';
import { fetchProfileBundle } from '../src/services/profileService.ts';
import {
  createSupportTicket,
  deleteOwnAccount,
  fetchModerationSupportTickets,
  resolveSafetyReport,
  updateSupportTicketStatus,
} from '../src/services/supportService.ts';
import { publishVideo, recordVideoView } from '../src/services/watchService.ts';
import type { EventItem, SafetyReportItem } from '../src/types/domain.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function installMemorySessionStorage() {
  const store = new Map<string, string>();
  const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');

  const shim: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };

  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    writable: true,
    value: shim,
  });

  return {
    store,
    restore() {
      if (prevDescriptor) {
        Object.defineProperty(globalThis, 'sessionStorage', prevDescriptor);
      } else {
        delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
      }
    },
  };
}

function createMockQuery(result: { data: unknown; error: unknown; count?: number | null }) {
  const builder: Record<string, unknown> = {
    select: () => builder,
    insert: () => builder,
    update: () => builder,
    upsert: () => builder,
    delete: () => builder,
    eq: () => builder,
    neq: () => builder,
    ilike: () => builder,
    in: () => builder,
    or: () => builder,
    is: () => builder,
    order: () => builder,
    limit: () => builder,
    single: async () => {
      if (result.error) return result;
      if (Array.isArray(result.data)) {
        return result.data[0]
          ? { data: result.data[0], error: null }
          : {
              data: null,
              error: Object.assign(new Error('No rows'), { code: 'PGRST116' }),
            };
      }
      return result;
    },
    maybeSingle: async () => {
      if (result.error) return result;
      if (Array.isArray(result.data)) {
        return { data: result.data[0] ?? null, error: null };
      }
      return result;
    },
    then: (
      onFulfilled?: (val: { data: unknown; error: unknown; count?: number | null }) => unknown,
      onRejected?: (err: unknown) => unknown,
    ) => Promise.resolve(result).then(onFulfilled, onRejected),
  };
  return builder;
}

function createRecordingSupabase(handlers: {
  from?: (table: string, op: string, payload?: unknown) => {
    data: unknown;
    error: unknown;
    count?: number | null;
  };
  rpc?: (fn: string, args?: Record<string, unknown>) => { data: unknown; error: unknown };
}) {
  const calls: Array<{ kind: 'from' | 'rpc'; name: string; op?: string; args?: unknown }> = [];

  const client = {
    auth: {
      signOut: async () => ({ error: null }),
    },
    from: (table: string) => {
      let op = 'select';
      let payload: unknown;
      const proxy: Record<string, unknown> = {
        select: () => proxy,
        insert: (data: unknown) => {
          op = 'insert';
          payload = data;
          return proxy;
        },
        update: (data: unknown) => {
          op = 'update';
          payload = data;
          return proxy;
        },
        upsert: (data: unknown) => {
          op = 'upsert';
          payload = data;
          return proxy;
        },
        delete: () => {
          op = 'delete';
          return proxy;
        },
        eq: () => proxy,
        neq: () => proxy,
        ilike: () => proxy,
        in: () => proxy,
        or: () => proxy,
        is: () => proxy,
        order: () => proxy,
        limit: () => proxy,
        single: async () => {
          calls.push({ kind: 'from', name: table, op, args: payload });
          const res = handlers.from
            ? handlers.from(table, op, payload)
            : { data: null, error: null };
          return createMockQuery(res).single as never as Promise<unknown>;
        },
        maybeSingle: async () => {
          calls.push({ kind: 'from', name: table, op, args: payload });
          const res = handlers.from
            ? handlers.from(table, op, payload)
            : { data: null, error: null };
          if (res.error) return res;
          if (Array.isArray(res.data)) return { data: res.data[0] ?? null, error: null };
          return res;
        },
        then: (
          onFulfilled?: (val: { data: unknown; error: unknown; count?: number | null }) => unknown,
          onRejected?: (err: unknown) => unknown,
        ) => {
          calls.push({ kind: 'from', name: table, op, args: payload });
          const res = handlers.from
            ? handlers.from(table, op, payload)
            : { data: [], error: null };
          return Promise.resolve(res).then(onFulfilled, onRejected);
        },
      };
      // Fix single to return unwrapped object rather than function
      proxy.single = async () => {
        calls.push({ kind: 'from', name: table, op, args: payload });
        const res = handlers.from
          ? handlers.from(table, op, payload)
          : { data: null, error: null };
        if (res.error) return res;
        if (Array.isArray(res.data)) {
          return res.data[0]
            ? { data: res.data[0], error: null }
            : { data: null, error: Object.assign(new Error('No rows'), { code: 'PGRST116' }) };
        }
        return res;
      };
      return proxy;
    },
    rpc: (fn: string, args?: Record<string, unknown>) => {
      calls.push({ kind: 'rpc', name: fn, args });
      const res = handlers.rpc ? handlers.rpc(fn, args) : { data: [], error: null };
      return createMockQuery(res);
    },
  } as unknown as SupabaseClient;

  return { client, calls };
}

test('Migration 010 static containment, transactional RPCs, and schema alignment verification', () => {
  const sql = fs.readFileSync(
    path.join(REPO_ROOT, 'supabase/migrations/010_transactional_rpcs_and_schema_alignment.sql'),
    'utf8',
  );

  // Never use DROP ... CASCADE or silent exception swallowing
  assert.equal(/\bdrop\b[\s\S]{0,80}\bcascade\b/i.test(sql), false, 'DROP CASCADE is forbidden');
  assert.equal(/when\s+others\s+then\s+null/i.test(sql), false, 'Silent error swallowing is forbidden');

  // Every SECURITY DEFINER block declares an explicit safe search_path starting with pg_catalog
  const definerMatches = Array.from(
    sql.matchAll(/create or replace function\s+([a-z0-9_.]+)[\s\S]*?as \$\$/gi),
  );
  assert.ok(definerMatches.length >= 12, 'Expected Migration 010 SECURITY DEFINER functions');
  for (const m of definerMatches) {
    assert.match(
      m[0],
      /security definer/i,
      `Function ${m[1]} should declare SECURITY DEFINER`,
    );
    assert.match(
      m[0],
      /set search_path = pg_catalog,\s*public(?:,\s*auth)?/i,
      `Function ${m[1]} must pin search_path starting with pg_catalog, public`,
    );
  }

  // A. Event capacity, locking & FIFO waitlist promotion
  assert.match(sql, /drop policy if exists "event_reg_insert_own" on public\.event_registrations/i);
  assert.match(sql, /drop policy if exists "event_reg_update_own" on public\.event_registrations/i);
  assert.match(sql, /drop policy if exists "event_reg_delete_own" on public\.event_registrations/i);
  assert.match(sql, /create or replace function public\.guard_event_registration_write\(\)/i);
  assert.match(sql, /create or replace function public\.register_for_event\(/i);
  assert.match(sql, /from public\.events e\s+where e\.id = p_event_id\s+for update/i);
  assert.match(sql, /create or replace function public\.cancel_event_registration\(/i);
  assert.match(sql, /order by er\.registered_at asc,\s*er\.user_id asc\s+limit 1\s+for update/i);
  assert.match(sql, /create or replace function public\.get_event_registration_counts\(\)/i);

  // B. Safety report & community moderation RPCs + immutability guards
  assert.match(sql, /alter table public\.reports[\s\S]*add column if not exists resolved_by/i);
  assert.match(sql, /create or replace function public\.guard_report_update\(\)/i);
  assert.match(sql, /create or replace function public\.guard_moderation_action_immutable\(\)/i);
  assert.match(sql, /create or replace function public\.resolve_safety_report\(/i);
  assert.match(sql, /create or replace function public\.moderate_community_post\(/i);
  assert.match(sql, /create or replace function public\.guard_video_write\(\)/i);

  // C. Hardened account deletion JSONB response & Edge Function architecture doc
  assert.match(sql, /create or replace function public\.delete_own_account\(\)\s+returns jsonb/i);
  assert.match(sql, /'auth_deleted'/);
  assert.match(sql, /'requires_admin_auth_cleanup'/);
  assert.match(sql, /when foreign_key_violation then/i);
  assert.match(sql, /when insufficient_privilege then/i);
  assert.match(sql, /Edge Function Architecture Note/i);

  // D. Schema alignment columns, triggers, constraints & RPCs
  assert.match(sql, /alter table public\.bible_history[\s\S]*add column if not exists translation/i);
  assert.match(sql, /alter table public\.bible_bookmarks[\s\S]*add column if not exists excerpt/i);
  assert.match(sql, /create or replace function public\.sync_reading_plan_participants_count\(\)/i);
  assert.match(sql, /create or replace function public\.record_video_view\(/i);
  assert.match(sql, /create or replace function public\.get_discussion_reply_counts\(/i);
  assert.match(sql, /create policy "support_tickets_update_mod" on public\.support_tickets/i);
  assert.match(sql, /create or replace function public\.guard_support_ticket_write\(\)/i);
});

test('eventsService uses transactional RPCs for registration, cancellation, and waitlist counts', async () => {
  const { client, calls } = createRecordingSupabase({
    from: (table) => {
      if (table === 'events') {
        return {
          data: [
            {
              id: 'ev-1',
              organizer_id: 'org-1',
              title: 'Robotics Showcase',
              description: 'Demo day',
              category: 'Showcase',
              starts_at: '2026-12-20T15:00:00.000Z',
              ends_at: '2026-12-20T17:00:00.000Z',
              location_label: 'Main Stage',
              capacity: 2,
              banner_url: null,
              schedule_json: [],
              created_at: '2026-12-01T00:00:00.000Z',
              organizer: {
                id: 'org-1',
                display_name: 'David Kim',
                username: 'david_py',
                avatar_url: null,
                primary_role: 'mentor',
              },
            },
          ],
          error: null,
        };
      }
      return { data: [], error: null };
    },
    rpc: (fn) => {
      if (fn === 'get_event_registration_counts') {
        return {
          data: [{ event_id: 'ev-1', confirmed_count: 2, waitlist_count: 3 }],
          error: null,
        };
      }
      if (fn === 'register_for_event') {
        return {
          data: {
            event_id: 'ev-1',
            user_id: 'user-1',
            track_interest: 'Robotics & Embedded',
            status: 'waitlist',
            ticket_code: '#TTG-A1B2C3',
            attendee_name: 'Jordan Cole',
            registered_at: '2026-12-14T10:00:00.000Z',
            confirmed_count: 2,
            waitlist_count: 4,
          },
          error: null,
        };
      }
      if (fn === 'cancel_event_registration') {
        return {
          data: {
            cancelled: true,
            promoted_user_id: 'user-2',
            confirmed_count: 2,
            waitlist_count: 3,
          },
          error: null,
        };
      }
      return { data: [], error: null };
    },
  });

  configureSupabaseForTests({ isConfigured: true, client });
  try {
    const dir = await fetchEvents('user-1');
    assert.equal(dir.events.length, 1);
    assert.equal(dir.events[0].confirmedCount, 2);
    assert.equal(dir.events[0].waitlistCount, 3);

    const sampleEvent: EventItem = dir.events[0];
    const reg = await registerForEvent({
      event: sampleEvent,
      userId: 'user-1',
      attendeeName: 'Jordan Cole',
      trackInterest: 'Robotics & Embedded',
    });
    assert.equal(reg.status, 'waitlist');
    assert.equal(reg.confirmedCount, 2);
    assert.equal(reg.waitlistCount, 4);

    const cancel = await cancelEventRegistration('ev-1', 'user-1');
    assert.equal(cancel.cancelled, true);
    assert.equal(cancel.promotedUserId, 'user-2');
    assert.equal(cancel.waitlistCount, 3);

    assert.equal(
      calls.some((c) => c.kind === 'from' && c.name === 'event_registrations' && c.op !== 'select'),
      false,
      'Live registration/cancellation must not write directly to event_registrations',
    );
  } finally {
    configureSupabaseForTests(null);
  }
});

test('eventsService preview mode prevents duplicate active registrations and assigns waitlist at capacity', async () => {
  const storage = installMemorySessionStorage();
  configureSupabaseForTests({ isConfigured: false, client: null });
  try {
    const fullEvent: EventItem = {
      id: 'preview-event-full',
      organizerId: 'org-1',
      organizer: {
        id: 'org-1',
        displayName: 'Host',
        username: 'host',
        avatarUrl: null,
      },
      title: 'Full Sprint',
      description: 'At capacity',
      category: 'Workshop',
      startsAt: '2026-12-20T15:00:00.000Z',
      endsAt: '2026-12-20T17:00:00.000Z',
      locationLabel: 'Lab A',
      capacity: 10,
      confirmedCount: 10,
      waitlistCount: 0,
      bannerUrl: null,
      schedule: [],
      viewerRegistration: null,
      createdAt: '2026-12-01T00:00:00.000Z',
    };

    const first = await registerForEvent({
      event: fullEvent,
      userId: 'preview-user',
      attendeeName: 'Jordan Cole',
      trackInterest: 'General Audience',
    });
    assert.equal(first.status, 'waitlist');

    await assert.rejects(
      () =>
        registerForEvent({
          event: fullEvent,
          userId: 'preview-user',
          attendeeName: 'Jordan Cole',
          trackInterest: 'General Audience',
        }),
      /already registered/i,
    );
  } finally {
    configureSupabaseForTests(null);
    storage.restore();
  }
});

test('supportService & communitiesService use atomic moderation RPCs, ticket triage, and structured account deletion', async () => {
  const { client, calls } = createRecordingSupabase({
    from: (table, op) => {
      if (table === 'support_tickets' && op === 'select') {
        return {
          data: [
            {
              id: 'tick-1',
              user_id: 'user-9',
              topic: 'Accessibility',
              message: 'Caption toggle question',
              status: 'open',
              created_at: '2026-12-10T00:00:00.000Z',
              updated_at: '2026-12-10T00:00:00.000Z',
              moderator_notes: '',
            },
          ],
          error: null,
        };
      }
      if (table === 'support_tickets' && op === 'update') {
        return {
          data: {
            id: 'tick-1',
            user_id: 'user-9',
            topic: 'Accessibility',
            message: 'Caption toggle question',
            status: 'resolved',
            created_at: '2026-12-10T00:00:00.000Z',
            updated_at: '2026-12-14T00:00:00.000Z',
            moderator_notes: 'Enabled keyboard shortcut fix.',
          },
          error: null,
        };
      }
      return { data: [], error: null };
    },
    rpc: (fn) => {
      if (fn === 'delete_own_account') {
        return {
          data: {
            auth_deleted: false,
            mode: 'anonymized',
            requires_admin_auth_cleanup: true,
            reason: 'foreign_key_violation',
          },
          error: null,
        };
      }
      return { data: { ok: true }, error: null };
    },
  });

  configureSupabaseForTests({ isConfigured: true, client });
  try {
    const report: SafetyReportItem = {
      id: 'rep-1',
      reporterId: 'user-2',
      targetType: 'post',
      targetId: 'post-1',
      reason: 'Spam',
      details: 'Link spam',
      status: 'open',
      createdAt: '2026-12-14T00:00:00.000Z',
    };
    await resolveSafetyReport('mod-1', report, 'remove', 'Removed post');
    await moderateCommunityPost('post-2', 'mod-1', 'approve', 'Approved for showcase');

    const modTickets = await fetchModerationSupportTickets('mod-1');
    assert.equal(modTickets.length, 1);
    const updatedTicket = await updateSupportTicketStatus(
      'tick-1',
      'resolved',
      'Enabled keyboard shortcut fix.',
    );
    assert.equal(updatedTicket.status, 'resolved');
    assert.equal(updatedTicket.moderatorNotes, 'Enabled keyboard shortcut fix.');

    const delResult = await deleteOwnAccount('user-1');
    assert.equal(delResult.authDeleted, false);
    assert.equal(delResult.mode, 'anonymized');
    assert.equal(delResult.requiresAdminAuthCleanup, true);
    assert.equal(delResult.reason, 'foreign_key_violation');

    assert.ok(calls.some((c) => c.kind === 'rpc' && c.name === 'resolve_safety_report'));
    assert.ok(calls.some((c) => c.kind === 'rpc' && c.name === 'moderate_community_post'));
    assert.equal(
      calls.some((c) => c.kind === 'from' && c.name === 'reports' && c.op === 'update'),
      false,
    );
    assert.equal(
      calls.some((c) => c.kind === 'from' && c.name === 'moderation_actions' && c.op === 'insert'),
      false,
    );
  } finally {
    configureSupabaseForTests(null);
  }

  // Preview mode ticket triage
  const storage = installMemorySessionStorage();
  configureSupabaseForTests({ isConfigured: false, client: null });
  try {
    const created = await createSupportTicket(null, {
      topic: 'Bug Report',
      message: 'Preview ticket for local triage validation.',
    });
    const resolved = await updateSupportTicketStatus(
      created.id,
      'resolved',
      'Fixed in preview session.',
    );
    assert.equal(resolved.status, 'resolved');
    assert.equal(resolved.moderatorNotes, 'Fixed in preview session.');
  } finally {
    configureSupabaseForTests(null);
    storage.restore();
  }
});

test('schema alignment: bible, profile, watch, and discussions services read/write real columns and RPCs', async () => {
  let bookmarkSaved = false;
  const { client, calls } = createRecordingSupabase({
    from: (table, op) => {
      if (table === 'bible_reading_plans') {
        return {
          data: [
            {
              id: 'plan-1',
              slug: 'wisdom',
              title: 'Wisdom Plan',
              description: 'Daily study',
              total_days: 7,
              category: 'Wisdom',
              minutes_per_day: 5,
              participants_count: 0,
              daily_readings: [],
            },
          ],
          error: null,
        };
      }
      if (table === 'bible_bookmarks') {
        if (op === 'insert') {
          bookmarkSaved = true;
          return { data: null, error: null };
        }
        return {
          data: bookmarkSaved
            ? [
                {
                  id: 'bm-1',
                  user_id: 'user-1',
                  book_name: 'Proverbs',
                  chapter: 3,
                  verse: 5,
                  translation: 'BSB',
                  excerpt: 'Trust in the LORD with all your heart',
                  created_at: '2026-12-14T00:00:00.000Z',
                },
              ]
            : [],
          error: null,
        };
      }
      if (table === 'bible_history') {
        if (op === 'select') {
          return {
            data: [
              {
                id: 'hist-1',
                user_id: 'user-1',
                book_name: 'John',
                chapter: 15,
                translation: 'KJV',
                read_at: '2026-12-14T00:00:00.000Z',
              },
            ],
            error: null,
          };
        }
        return { data: null, error: null };
      }
      if (table === 'posts') {
        return {
          data: [
            {
              id: 'post-1',
              author_id: 'user-1',
              community_id: null,
              title: 'Servo Arm Milestone',
              body: 'Tested ultrasonic feedback loop.',
              media_urls: [],
              topic_tags: ['robotics'],
              is_announcement: false,
              visibility: 'public',
              moderation_status: 'approved',
              created_at: '2026-12-14T00:00:00.000Z',
              updated_at: '2026-12-14T00:00:00.000Z',
            },
          ],
          error: null,
          count: 42,
        };
      }
      if (table === 'reactions') {
        return {
          data: [
            { target_type: 'post', target_id: 'post-1', user_id: 'user-1' },
            { target_type: 'post', target_id: 'post-1', user_id: 'user-2' },
          ],
          error: null,
        };
      }
      if (table === 'comments') {
        return {
          data: [{ target_id: 'post-1' }, { target_id: 'post-1' }, { target_id: 'post-1' }],
          error: null,
        };
      }
      if (table === 'saved_items') {
        return {
          data: [
            { id: 'save-1', item_type: 'video', item_id: 'vid-1', user_id: 'user-1', created_at: '2026-12-14T00:00:00.000Z' },
            { id: 'save-2', item_type: 'resource', item_id: 'res-1', user_id: 'user-1', created_at: '2026-12-14T00:00:00.000Z' },
          ],
          error: null,
        };
      }
      if (table === 'resources') {
        return {
          data: [
            { id: 'res-1', title: 'Robotics Lab Sheet', format_detail: 'PDF · 4 pages', author_label: 'Mentor Ada' },
          ],
          error: null,
        };
      }
      if (table === 'videos') {
        if (op === 'insert') {
          return {
            data: {
              id: 'vid-new',
              creator_id: 'user-1',
              title: 'Zero fallback check',
              description: '',
              category: 'stem',
              video_url: 'https://example.com/v.mp4',
              thumbnail_url: null,
              duration_seconds: 0,
              views_count: 0,
              is_published: true,
              created_at: '2026-12-14T00:00:00.000Z',
            },
            error: null,
          };
        }
        return {
          data: [{ id: 'vid-1', title: 'PID Loop Lesson', category: 'stem' }],
          error: null,
        };
      }
      if (table === 'community_discussions') {
        return {
          data: [
            {
              id: 'disc-1',
              community_id: 'comm-1',
              author_id: 'user-1',
              title: 'Best sensor?',
              body: 'Comparing LiDAR and ultrasonic',
              is_pinned: false,
              is_locked: false,
              created_at: '2026-12-14T00:00:00.000Z',
            },
          ],
          error: null,
        };
      }
      return { data: [], error: null };
    },
    rpc: (fn) => {
      if (fn === 'get_own_profile') {
        return {
          data: {
            id: 'user-1',
            username: 'jordan_builds',
            first_name: 'Jordan',
            last_name: 'Cole',
            display_name: 'Jordan Cole',
            bio: 'Builder',
            avatar_url: null,
            date_of_birth: null,
            is_minor: false,
            primary_role: 'learner',
            platform_role: 'user',
            onboarding_completed: true,
          },
          error: null,
        };
      }
      if (fn === 'record_video_view') {
        return { data: 17, error: null };
      }
      if (fn === 'get_discussion_reply_counts') {
        return {
          data: [{ discussion_id: 'disc-1', reply_count: 6 }],
          error: null,
        };
      }
      return { data: [], error: null };
    },
  });

  configureSupabaseForTests({ isConfigured: true, client });
  try {
    // Bible checks: 0 participants is preserved (no 250 fallback), real excerpt & translation
    const plans = await fetchBiblePlans('user-1');
    assert.equal(plans[0].participantsCount, 0);

    await toggleBibleBookmark('user-1', {
      bookName: 'Proverbs',
      chapter: 3,
      verse: 5,
      translation: 'BSB',
      excerpt: 'Trust in the LORD with all your heart',
    });
    const bmInsert = calls.find((c) => c.kind === 'from' && c.name === 'bible_bookmarks' && c.op === 'insert');
    assert.equal((bmInsert?.args as Record<string, unknown>)?.excerpt, 'Trust in the LORD with all your heart');

    const bookmarks = await fetchBibleBookmarks('user-1');
    assert.equal(bookmarks[0].excerpt, 'Trust in the LORD with all your heart');

    await logBibleChapterHistory('user-1', 'Psalms', 23, 'ASV');
    const histInsert = calls.find((c) => c.kind === 'from' && c.name === 'bible_history' && c.op === 'insert');
    assert.equal((histInsert?.args as Record<string, unknown>)?.translation, 'ASV');

    const history = await fetchBibleHistory('user-1');
    assert.equal(history[0].translation, 'KJV');

    // Profile checks: total postsCount, post engagement counts, real saved item metadata
    const bundle = await fetchProfileBundle(undefined, 'user-1', null);
    assert.ok(bundle);
    assert.equal(bundle.postsCount, 42);
    assert.equal(bundle.posts[0].likesCount, 2);
    assert.equal(bundle.posts[0].commentsCount, 3);
    assert.equal(bundle.posts[0].viewerHasLiked, true);
    const savedVideo = bundle.savedItems.find((s) => s.itemType === 'video');
    assert.equal(savedVideo?.title, 'PID Loop Lesson');
    const savedResource = bundle.savedItems.find((s) => s.itemType === 'resource');
    assert.equal(savedResource?.title, 'Robotics Lab Sheet');
    assert.equal(savedResource?.subtitle, 'Saved from Resources · Mentor Ada');
    const savedBible = bundle.savedItems.find((s) => s.itemType === 'bible');
    assert.equal(savedBible?.subtitle, 'Trust in the LORD with all your heart');

    // Watch checks: no 180s fallback, record_video_view RPC
    await publishVideo({
      creatorId: 'user-1',
      title: 'Zero fallback check',
      description: '',
      category: 'stem',
      videoUrl: 'https://example.com/v.mp4',
      thumbnailUrl: null,
    });
    const videoInsert = calls.find((c) => c.kind === 'from' && c.name === 'videos' && c.op === 'insert');
    assert.equal((videoInsert?.args as Record<string, unknown>)?.duration_seconds, 0);

    const viewCount = await recordVideoView('vid-1');
    assert.equal(viewCount, 17);
    assert.equal(await recordVideoView('preview-vid-1'), null);

    // Discussions check: real reply count via RPC
    const discussions = await fetchCommunityDiscussions('comm-1');
    assert.equal(discussions[0].repliesCount, 6);
  } finally {
    configureSupabaseForTests(null);
  }
});
