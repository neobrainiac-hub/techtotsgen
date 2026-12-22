import assert from 'node:assert/strict';
import test from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';

import { initializeAuthSession } from '../src/contexts/AuthContext.tsx';
import {
  applyOptimisticCommunityJoin,
  applyOptimisticGroupApproval,
  applyOptimisticGroupMuted,
  applyOptimisticLiveHand,
  applyOptimisticMilestoneToggle,
  applyOptimisticPostDelete,
  applyOptimisticPostLike,
  applyOptimisticPostSave,
  applyOptimisticPostUpdate,
  applyOptimisticSinglePostLike,
  applyOptimisticSinglePostSave,
  applyOptimisticSinglePostUpdate,
  executeWithRollback,
} from '../src/lib/optimistic.ts';
import {
  configureSupabaseForTests,
  isProductionEnvironment,
} from '../src/lib/supabase.ts';
import {
  resolveGuestRouteDecision,
  resolveRequireAuthDecision,
} from '../src/routes/RouteGuards.tsx';
import { fetchArcadeHub } from '../src/services/arcadeService.ts';
import {
  createBibleNote,
  fetchBibleBookmarks,
  fetchBibleHistory,
  fetchBibleNotes,
  fetchBiblePlans,
  saveReaderFontSizePreference,
  toggleBibleBookmark,
} from '../src/services/bibleService.ts';
import { searchDiscoverEcosystem } from '../src/services/discoverService.ts';
import {
  fetchEventById,
  fetchEvents,
  registerForEvent,
} from '../src/services/eventsService.ts';
import {
  blockAccount,
  fetchBlockedAccounts,
  fetchProfileBundle,
} from '../src/services/profileService.ts';
import {
  fetchProjectsHub,
  fetchProjectWorkspace,
} from '../src/services/projectsService.ts';
import {
  createResource,
  fetchResources,
  toggleSaveResource,
} from '../src/services/resourcesService.ts';
import {
  fetchHomeFeed,
  fetchPostById,
  fetchTrendingTopics,
} from '../src/services/socialService.ts';
import {
  createSupportTicket,
  fetchSafetyReports,
  fetchSupportTickets,
  submitSafetyReport,
} from '../src/services/supportService.ts';
import type {
  CommunitySummary,
  ConversationSummary,
  FeedPost,
  LiveParticipant,
  ProjectWorkspace,
} from '../src/types/domain.ts';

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

function createMockQuery(result: { data: unknown; error: unknown }) {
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
              error: Object.assign(new Error('JSON object requested, multiple (or no) rows returned'), {
                code: 'PGRST116',
              }),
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
      onFulfilled?: (val: { data: unknown; error: unknown }) => unknown,
      onRejected?: (err: unknown) => unknown,
    ) => Promise.resolve(result).then(onFulfilled, onRejected),
  };
  return builder;
}

function createMockSupabase(handlers: {
  from?: (table: string) => { data: unknown; error: unknown };
  rpc?: (fn: string, args?: Record<string, unknown>) => { data: unknown; error: unknown };
}): SupabaseClient {
  return {
    from: (table: string) =>
      createMockQuery(
        handlers.from ? handlers.from(table) : { data: [], error: null },
      ),
    rpc: (fn: string, args?: Record<string, unknown>) =>
      createMockQuery(
        handlers.rpc ? handlers.rpc(fn, args) : { data: [], error: null },
      ),
  } as unknown as SupabaseClient;
}

const SAMPLE_AUTHOR = {
  id: 'user-1',
  displayName: 'Jordan Cole',
  username: 'jordan_builds',
  avatarUrl: null,
  primaryRole: 'learner' as const,
};

const SAMPLE_POST: FeedPost = {
  id: '11111111-1111-4111-8111-111111111111',
  authorId: 'user-1',
  author: SAMPLE_AUTHOR,
  communityId: null,
  communitySlug: null,
  communityName: null,
  title: 'Rover telemetry checkpoint',
  body: 'Initial post body',
  mediaUrls: [],
  topicTags: ['robotics'],
  isAnnouncement: false,
  visibility: 'public',
  moderationStatus: 'approved',
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
  likesCount: 4,
  commentsCount: 1,
  savesCount: 2,
  viewerHasLiked: false,
  viewerHasSaved: false,
};

test('live mode never writes fake sessionStorage success when database writes fail', async () => {
  const storage = installMemorySessionStorage();
  const dbError = Object.assign(new Error('permission denied by RLS policy'), {
    code: '42501',
  });

  configureSupabaseForTests({
    isConfigured: true,
    client: createMockSupabase({
      from: () => ({ data: null, error: dbError }),
      rpc: () => ({ data: null, error: dbError }),
    }),
  });

  try {
    await assert.rejects(
      () =>
        createSupportTicket('user-1', {
          topic: 'Bug Report',
          message: 'Submitting a real support request that must fail honestly.',
        }),
      /permission denied/i,
    );
    assert.equal(storage.store.size, 0, 'createSupportTicket must not fall back to sessionStorage');

    await assert.rejects(
      () =>
        submitSafetyReport('user-1', {
          reason: 'Spam or suspicious links',
          targetType: 'general',
          details: 'Detailed safety report payload for error honesty check.',
        }),
      /permission denied/i,
    );
    assert.equal(storage.store.size, 0, 'submitSafetyReport must not fall back to sessionStorage');

    await assert.rejects(
      () => blockAccount('user-1', 'user-2'),
      /permission denied/i,
    );
    assert.equal(storage.store.size, 0, 'blockAccount must not fall back to sessionStorage');

    await assert.rejects(
      () => toggleSaveResource('user-1', '22222222-2222-4222-8222-222222222222'),
      /permission denied/i,
    );
    await assert.rejects(
      () =>
        createResource('user-1', 'Jordan Cole', {
          title: 'Robotics Safety Checklist',
          summary: 'A concise safety reference for servo power rails.',
          category: 'stem',
          format: 'guide',
          ageGroup: 'Ages 10–18',
          contentMarkdown: 'Verify regulated 5V supply and common ground before energizing.',
        }),
      /permission denied/i,
    );
    assert.equal(storage.store.size, 0, 'resourcesService must not write to sessionStorage in live mode');

    await assert.rejects(
      () =>
        createBibleNote('user-1', {
          bookName: 'John',
          chapter: 15,
          verse: 5,
          noteText: 'Reflection note that must fail honestly.',
        }),
      /permission denied/i,
    );
    await assert.rejects(
      () =>
        toggleBibleBookmark('user-1', {
          bookName: 'John',
          chapter: 15,
          verse: 5,
          translation: 'BSB',
          excerpt: 'I am the vine...',
        }),
      /permission denied/i,
    );
    await assert.rejects(
      () => saveReaderFontSizePreference('user-1', 'lg'),
      /permission denied/i,
    );
    assert.equal(storage.store.size, 0, 'bibleService must not write sessionStorage when live DB fails');

    await assert.rejects(
      () =>
        registerForEvent({
          event: {
            id: '33333333-3333-4333-8333-333333333333',
            organizerId: 'org-1',
            organizer: SAMPLE_AUTHOR,
            title: 'Live Robotics Lab',
            description: 'Workshop',
            category: 'Workshop',
            startsAt: '2026-12-20T12:00:00.000Z',
            endsAt: '2026-12-20T14:00:00.000Z',
            locationLabel: 'Lab B',
            capacity: 50,
            confirmedCount: 10,
            bannerUrl: null,
            schedule: [],
            viewerRegistration: null,
            createdAt: '2026-12-01T12:00:00.000Z',
          },
          userId: 'user-1',
          attendeeName: 'Jordan Cole',
          trackInterest: 'Robotics & Embedded',
        }),
      /permission denied/i,
    );
    assert.equal(storage.store.size, 0, 'registerForEvent must not fall back to sessionStorage');
  } finally {
    configureSupabaseForTests(null);
    storage.restore();
  }
});

test('live mode throws on database failures instead of returning PREVIEW_* data across all 9 services', async () => {
  const dbError = Object.assign(new Error('upstream postgres failure'), {
    code: '500',
  });

  configureSupabaseForTests({
    isConfigured: true,
    client: createMockSupabase({
      from: () => ({ data: null, error: dbError }),
      rpc: () => ({ data: null, error: dbError }),
    }),
  });

  try {
    await assert.rejects(() => fetchSupportTickets('user-1'), /upstream postgres failure/);
    await assert.rejects(() => fetchSafetyReports('user-1'), /upstream postgres failure/);

    await assert.rejects(() => fetchProfileBundle(undefined, 'user-1', null), /upstream postgres failure/);
    await assert.rejects(() => fetchBlockedAccounts('user-1'), /upstream postgres failure/);

    await assert.rejects(
      () => searchDiscoverEcosystem({ query: '', category: 'all', viewerId: 'user-1' }),
      /upstream postgres failure/,
    );

    await assert.rejects(() => fetchHomeFeed({ filter: 'all', viewerId: 'user-1' }), /upstream postgres failure/);
    await assert.rejects(
      () => fetchPostById('44444444-4444-4444-8444-444444444444', 'user-1'),
      /upstream postgres failure/,
    );
    await assert.rejects(() => fetchTrendingTopics(), /upstream postgres failure/);

    await assert.rejects(() => fetchArcadeHub('user-1'), /upstream postgres failure/);

    await assert.rejects(() => fetchEvents('user-1'), /upstream postgres failure/);
    await assert.rejects(
      () => fetchEventById('55555555-5555-4555-8555-555555555555', 'user-1'),
      /upstream postgres failure/,
    );

    await assert.rejects(() => fetchProjectsHub('user-1'), /upstream postgres failure/);
    await assert.rejects(
      () => fetchProjectWorkspace('66666666-6666-4666-8666-666666666666', 'user-1'),
      /upstream postgres failure/,
    );

    await assert.rejects(() => fetchResources('user-1'), /upstream postgres failure/);

    await assert.rejects(() => fetchBiblePlans('user-1'), /upstream postgres failure/);
    await assert.rejects(() => fetchBibleBookmarks('user-1'), /upstream postgres failure/);
    await assert.rejects(() => fetchBibleNotes('user-1'), /upstream postgres failure/);
    await assert.rejects(() => fetchBibleHistory('user-1'), /upstream postgres failure/);
  } finally {
    configureSupabaseForTests(null);
  }
});

test('live mode distinguishes legitimate empty database results from preview fixtures across all 9 services', async () => {
  configureSupabaseForTests({
    isConfigured: true,
    client: createMockSupabase({
      from: () => ({ data: [], error: null }),
      rpc: () => ({ data: [], error: null }),
    }),
  });

  try {
    assert.deepEqual(await fetchSupportTickets('user-1'), []);
    assert.deepEqual(await fetchSafetyReports('user-1'), []);

    // Missing username in live mode returns null rather than PREVIEW_PUBLIC_PROFILES.jordan_ui
    assert.equal(await fetchProfileBundle('nonexistent_user', 'user-1', null), null);
    // Missing own profile throws honestly rather than substituting preview data
    await assert.rejects(
      () => fetchProfileBundle(undefined, 'user-1', null),
      /profile record could not be loaded/i,
    );
    assert.deepEqual(await fetchBlockedAccounts('user-1'), []);

    const discoverEmpty = await searchDiscoverEcosystem({
      query: '',
      category: 'all',
      viewerId: 'user-1',
    });
    assert.deepEqual(discoverEmpty, {
      items: [],
      people: [],
      followingIds: [],
      trendingTopics: [],
      isLive: true,
    });

    assert.deepEqual(await fetchHomeFeed({ filter: 'all', viewerId: 'user-1' }), {
      posts: [],
      isLive: true,
    });
    assert.deepEqual(
      await fetchPostById('44444444-4444-4444-8444-444444444444', 'user-1'),
      { post: null, isLive: true },
    );
    assert.deepEqual(await fetchTrendingTopics(), []);

    assert.deepEqual(await fetchArcadeHub('user-1'), {
      games: [],
      leaderboard: [],
      achievements: [],
      lobbies: [],
      isLive: true,
    });

    assert.deepEqual(await fetchEvents('user-1'), { events: [], isLive: true });
    assert.deepEqual(
      await fetchEventById('55555555-5555-4555-8555-555555555555', 'user-1'),
      { event: null, isLive: true },
    );

    assert.deepEqual(await fetchProjectsHub('user-1'), { projects: [], isLive: true });
    assert.deepEqual(
      await fetchProjectWorkspace('66666666-6666-4666-8666-666666666666', 'user-1'),
      { workspace: null, isLive: true },
    );

    assert.deepEqual(await fetchResources('user-1'), []);

    assert.deepEqual(await fetchBiblePlans('user-1'), []);
    assert.deepEqual(await fetchBibleBookmarks('user-1'), []);
    assert.deepEqual(await fetchBibleNotes('user-1'), []);
    assert.deepEqual(await fetchBibleHistory('user-1'), []);
  } finally {
    configureSupabaseForTests(null);
  }
});

test('RequireAuth and GuestOnlyRoute fail closed in production when unconfigured and surface recovery when profile/auth fails', () => {
  assert.equal(isProductionEnvironment({ PROD: true }), true);
  assert.equal(isProductionEnvironment({ MODE: 'production' }), true);
  assert.equal(isProductionEnvironment({ PROD: false, MODE: 'development' }), false);

  // Unconfigured in production MUST fail closed
  assert.equal(
    resolveRequireAuthDecision({
      isConfigured: false,
      isProduction: true,
      isLoading: false,
      hasUser: false,
      authError: null,
      profile: null,
      requireCompletedOnboarding: true,
    }),
    'unavailable',
  );
  assert.equal(
    resolveGuestRouteDecision({
      isConfigured: false,
      isProduction: true,
      isLoading: false,
      isRecoverySession: false,
      hasUser: false,
      authError: null,
      profile: null,
    }),
    'unavailable',
  );

  // Unconfigured in non-production still gates the workspace: no public preview,
  // visitors are sent to sign in (and the welcome screen stays open to guests).
  assert.equal(
    resolveRequireAuthDecision({
      isConfigured: false,
      isProduction: false,
      isLoading: false,
      hasUser: false,
      authError: null,
      profile: null,
      requireCompletedOnboarding: true,
    }),
    'redirect-signin',
  );
  assert.equal(
    resolveGuestRouteDecision({
      isConfigured: false,
      isProduction: false,
      isLoading: false,
      isRecoverySession: false,
      hasUser: false,
      authError: null,
      profile: null,
    }),
    'allow',
  );

  // Configured + authenticated user with missing profile or authError enters recovery instead of redirect loops
  assert.equal(
    resolveRequireAuthDecision({
      isConfigured: true,
      isProduction: true,
      isLoading: false,
      hasUser: true,
      authError: null,
      profile: null,
      requireCompletedOnboarding: true,
    }),
    'auth-error',
  );
  assert.equal(
    resolveGuestRouteDecision({
      isConfigured: true,
      isProduction: true,
      isLoading: false,
      isRecoverySession: false,
      hasUser: true,
      authError: 'Database connection lost',
      profile: { onboardingCompleted: true },
    }),
    'auth-error',
  );

  // Configured + unauthenticated with session initialization error exposes auth-error recovery
  assert.equal(
    resolveRequireAuthDecision({
      isConfigured: true,
      isProduction: true,
      isLoading: false,
      hasUser: false,
      authError: 'Session expired',
      profile: null,
      requireCompletedOnboarding: false,
    }),
    'auth-error',
  );

  // Configured + valid profile enforces onboarding and home redirects
  assert.equal(
    resolveRequireAuthDecision({
      isConfigured: true,
      isProduction: true,
      isLoading: false,
      hasUser: true,
      authError: null,
      profile: { onboardingCompleted: false },
      requireCompletedOnboarding: true,
    }),
    'redirect-onboarding',
  );
  assert.equal(
    resolveRequireAuthDecision({
      isConfigured: true,
      isProduction: true,
      isLoading: false,
      hasUser: true,
      authError: null,
      profile: { onboardingCompleted: true },
      requireCompletedOnboarding: true,
    }),
    'allow',
  );
  assert.equal(
    resolveGuestRouteDecision({
      isConfigured: true,
      isProduction: true,
      isLoading: false,
      isRecoverySession: false,
      hasUser: true,
      authError: null,
      profile: { onboardingCompleted: true },
    }),
    'redirect-home',
  );
});

test('initializeAuthSession surfaces getSession errors instead of swallowing them', async () => {
  let capturedSession: unknown = 'unset';
  let capturedError: string | null = null;
  let loadedUserCalled = false;
  let finished = false;

  await initializeAuthSession({
    getSession: async () => ({
      data: { session: null },
      error: new Error('Invalid refresh token'),
    }),
    loadUserRecords: async () => {
      loadedUserCalled = true;
    },
    onSession: (s) => {
      capturedSession = s;
    },
    onAuthError: (msg) => {
      capturedError = msg;
    },
    onFinishLoading: () => {
      finished = true;
    },
  });

  assert.equal(capturedSession, null);
  assert.equal(capturedError, 'Invalid refresh token');
  assert.equal(loadedUserCalled, false);
  assert.equal(finished, true);

  let thrownFinished = false;
  let thrownError: string | null = null;
  await initializeAuthSession({
    getSession: async () => {
      throw new Error('Network unreachable');
    },
    loadUserRecords: async () => {},
    onSession: () => {},
    onAuthError: (msg) => {
      thrownError = msg;
    },
    onFinishLoading: () => {
      thrownFinished = true;
    },
  });

  assert.equal(thrownError, 'Network unreachable');
  assert.equal(thrownFinished, true);
});

test('optimistic mutation helpers roll back state cleanly on failure across home, community, group chat, live classroom, and projects', async () => {
  // 1. Feed posts: like, save (in 'saved' tab), update (rethrows), delete (rethrows)
  let feedState: FeedPost[] = [{ ...SAMPLE_POST, viewerHasSaved: true }];
  let lastError: unknown = null;

  const likeOk = await executeWithRollback({
    snapshot: feedState,
    optimisticValue: applyOptimisticPostLike(feedState, SAMPLE_POST.id),
    applyState: (next) => {
      feedState = next;
    },
    commit: async () => {
      throw new Error('Reaction failed');
    },
    onError: (err) => {
      lastError = err;
    },
  });
  assert.equal(likeOk, false);
  assert.equal(feedState[0].viewerHasLiked, false);
  assert.equal(feedState[0].likesCount, 4);
  assert.match(String((lastError as Error).message), /Reaction failed/);

  await executeWithRollback({
    snapshot: feedState,
    optimisticValue: applyOptimisticPostSave(feedState, SAMPLE_POST.id, 'saved'),
    applyState: (next) => {
      feedState = next;
    },
    commit: async () => {
      throw new Error('Bookmark failed');
    },
  });
  assert.equal(feedState.length, 1, 'Saved-tab post removed optimistically must restore on error');
  assert.equal(feedState[0].viewerHasSaved, true);

  await assert.rejects(
    () =>
      executeWithRollback({
        snapshot: feedState,
        optimisticValue: applyOptimisticPostUpdate(feedState, SAMPLE_POST.id, 'Edited body'),
        applyState: (next) => {
          feedState = next;
        },
        commit: async () => {
          throw new Error('Update failed');
        },
        rethrow: true,
      }),
    /Update failed/,
  );
  assert.equal(feedState[0].body, 'Initial post body');

  await assert.rejects(
    () =>
      executeWithRollback({
        snapshot: feedState,
        optimisticValue: applyOptimisticPostDelete(feedState, SAMPLE_POST.id),
        applyState: (next) => {
          feedState = next;
        },
        commit: async () => {
          throw new Error('Delete failed');
        },
        rethrow: true,
      }),
    /Delete failed/,
  );
  assert.equal(feedState.length, 1);

  // 2. Post detail single-post helpers
  let detailPost: FeedPost | null = { ...SAMPLE_POST };
  await executeWithRollback({
    snapshot: detailPost,
    optimisticValue: applyOptimisticSinglePostLike(detailPost),
    applyState: (next) => {
      detailPost = next;
    },
    commit: async () => {
      throw new Error('Detail like failed');
    },
  });
  assert.equal(detailPost?.likesCount, 4);
  assert.equal(detailPost?.viewerHasLiked, false);

  await executeWithRollback({
    snapshot: detailPost,
    optimisticValue: applyOptimisticSinglePostSave(detailPost),
    applyState: (next) => {
      detailPost = next;
    },
    commit: async () => {
      throw new Error('Detail save failed');
    },
  });
  assert.equal(detailPost?.savesCount, 2);
  assert.equal(detailPost?.viewerHasSaved, false);

  await assert.rejects(
    () =>
      executeWithRollback({
        snapshot: detailPost,
        optimisticValue: applyOptimisticSinglePostUpdate(detailPost, 'Changed'),
        applyState: (next) => {
          detailPost = next;
        },
        commit: async () => {
          throw new Error('Detail edit failed');
        },
        rethrow: true,
      }),
    /Detail edit failed/,
  );
  assert.equal(detailPost?.body, 'Initial post body');

  // 3. Community join rollback
  let community: CommunitySummary | null = {
    id: 'comm-1',
    slug: 'robotics',
    name: 'Robotics',
    description: 'Build bots',
    category: 'STEM',
    coverUrl: null,
    isPrivate: false,
    youthSafeOnly: true,
    requirePostApproval: false,
    createdBy: 'user-1',
    createdAt: '2026-12-10T10:00:00.000Z',
    membersCount: 12,
    viewerRole: 'none',
    viewerMembershipStatus: 'none',
  };
  await executeWithRollback({
    snapshot: community,
    optimisticValue: applyOptimisticCommunityJoin(community, 'active'),
    applyState: (next) => {
      community = next;
    },
    commit: async () => {
      throw new Error('Join failed');
    },
  });
  assert.equal(community?.viewerMembershipStatus, 'none');
  assert.equal(community?.membersCount, 12);

  // 4. Group chat settings rollback
  let group: ConversationSummary | null = {
    id: 'conv-1',
    type: 'group',
    title: 'Rover Team',
    subtitle: '3 members',
    avatarUrl: null,
    createdBy: 'user-1',
    createdAt: '2026-12-10T10:00:00.000Z',
    pinnedNotice: null,
    requireInviteApproval: true,
    lastMessageText: '',
    lastMessageAt: '2026-12-10T10:00:00.000Z',
    viewerIsMuted: false,
    viewerRequestStatus: 'accepted',
    membersCount: 3,
    participants: [],
  };
  await executeWithRollback({
    snapshot: group,
    optimisticValue: applyOptimisticGroupMuted(group, true),
    applyState: (next) => {
      group = next;
    },
    commit: async () => {
      throw new Error('Mute update failed');
    },
  });
  assert.equal(group?.viewerIsMuted, false);

  await executeWithRollback({
    snapshot: group,
    optimisticValue: applyOptimisticGroupApproval(group, false),
    applyState: (next) => {
      group = next;
    },
    commit: async () => {
      throw new Error('Approval update failed');
    },
  });
  assert.equal(group?.requireInviteApproval, true);

  // 5. Live classroom hand-raise rollback
  let handState: { handRaised: boolean; participants: LiveParticipant[] } = {
    handRaised: false,
    participants: [],
  };
  await executeWithRollback({
    snapshot: handState,
    optimisticValue: {
      handRaised: true,
      participants: applyOptimisticLiveHand(handState.participants, {
        sessionId: 'sess-1',
        userId: 'user-1',
        handRaised: true,
        profile: SAMPLE_AUTHOR,
      }),
    },
    applyState: (next) => {
      handState = next;
    },
    commit: async () => {
      throw new Error('Hand toggle failed');
    },
  });
  assert.equal(handState.handRaised, false);
  assert.equal(handState.participants.length, 0);

  // 6. Project milestone rollback
  let workspace: ProjectWorkspace | null = {
    project: {
      id: 'proj-1',
      ownerId: 'user-1',
      owner: SAMPLE_AUTHOR,
      title: 'Rover',
      summary: 'Summary',
      category: 'Robotics',
      visibility: 'public',
      status: 'active',
      repositoryLabel: 'rover',
      coverUrl: null,
      membersCount: 1,
      milestonesTotal: 1,
      milestonesCompleted: 0,
      viewerRole: 'lead',
      createdAt: '2026-12-10T10:00:00.000Z',
    },
    members: [],
    milestones: [
      {
        id: 'ms-1',
        projectId: 'proj-1',
        title: 'Wire servo',
        dueDate: null,
        isCompleted: false,
        createdAt: '2026-12-10T10:00:00.000Z',
      },
    ],
    submissions: [],
  };
  await executeWithRollback({
    snapshot: workspace,
    optimisticValue: applyOptimisticMilestoneToggle(workspace, 'ms-1', true),
    applyState: (next) => {
      workspace = next;
    },
    commit: async () => {
      throw new Error('Milestone toggle failed');
    },
  });
  assert.equal(workspace?.milestones[0].isCompleted, false);
});

test('intentional preview mode continues working when Supabase is unconfigured', async () => {
  const storage = installMemorySessionStorage();
  configureSupabaseForTests({ isConfigured: false, client: null });

  try {
    const ticket = await createSupportTicket(null, {
      topic: 'General Question',
      message: 'Preview support ticket submission should still work locally.',
    });
    assert.ok(ticket.id.startsWith('preview-ticket-'));
    assert.equal((await fetchSupportTickets(null)).length, 1);

    const feed = await fetchHomeFeed({ filter: 'all', viewerId: null });
    assert.equal(feed.isLive, false);
    assert.ok(feed.posts.length > 0);

    const discover = await searchDiscoverEcosystem({ query: '', category: 'all', viewerId: null });
    assert.equal(discover.isLive, false);
    assert.ok(discover.items.length > 0);

    const events = await fetchEvents(null);
    assert.equal(events.isLive, false);
    assert.ok(events.events.length > 0);

    const projects = await fetchProjectsHub(null);
    assert.equal(projects.isLive, false);
    assert.ok(projects.projects.length > 0);

    const arcade = await fetchArcadeHub(null);
    assert.equal(arcade.isLive, false);
    assert.ok(arcade.games.length > 0);

    const resources = await fetchResources(null);
    assert.ok(resources.length > 0);

    const plans = await fetchBiblePlans(null);
    assert.ok(plans.length > 0);
  } finally {
    configureSupabaseForTests(null);
    storage.restore();
  }
});
