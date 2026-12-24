import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getDailyVerseForDate,
  getDailyVerseLibrarySize,
  getLocalDayKey,
  shortenVerseText,
} from '../src/lib/dailyVerse';
import { isNetworkError, retryOnNetworkError } from '../src/lib/network';
import {
  resolveEntryDecision,
  resolveGuestRouteDecision,
} from '../src/routes/RouteGuards';
import {
  disableDailyVerseReminder,
  hasNotifiedDailyVerse,
  isDailyVerseReminderEnabled,
  showDailyVerseReminder,
} from '../src/services/dailyVerseReminder';

test('the app entry opens Home for a signed-in member and sign-in only for guests', () => {
  assert.equal(
    resolveEntryDecision({
      isLoading: true,
      hasUser: true,
      profile: { onboardingCompleted: true },
    }),
    'loading',
  );
  assert.equal(
    resolveEntryDecision({
      isLoading: false,
      hasUser: true,
      profile: { onboardingCompleted: true },
    }),
    'redirect-home',
  );
  assert.equal(
    resolveEntryDecision({
      isLoading: false,
      hasUser: true,
      profile: { onboardingCompleted: false },
    }),
    'redirect-onboarding',
  );
  assert.equal(
    resolveEntryDecision({ isLoading: false, hasUser: false, profile: null }),
    'redirect-signin',
  );

  // The sign-in screen keeps showing the loading screen while a session restores.
  assert.equal(
    resolveGuestRouteDecision({
      isConfigured: true,
      isProduction: true,
      isLoading: true,
      isRecoverySession: false,
      hasUser: true,
      authError: null,
      profile: { onboardingCompleted: true },
    }),
    'loading',
  );
});

test('connection failures are retried instead of surfacing as errors', async () => {
  assert.equal(isNetworkError(new Error('Failed to fetch')), true);
  assert.equal(isNetworkError(new Error('TypeError: Load failed')), true);
  assert.equal(isNetworkError(new Error('Network request failed')), true);
  assert.equal(isNetworkError(new Error('Invalid refresh token')), false);
  assert.equal(isNetworkError(new Error('Email not confirmed')), false);
  assert.equal(isNetworkError(null), false);

  let attempts = 0;
  const result = await retryOnNetworkError(
    async () => {
      attempts += 1;
      if (attempts < 3) throw new Error('Failed to fetch');
      return 'restored';
    },
    { initialDelayMs: 1, maxDelayMs: 1 },
  );
  assert.equal(result, 'restored');
  assert.equal(attempts, 3);

  let realErrorAttempts = 0;
  await assert.rejects(
    () =>
      retryOnNetworkError(
        async () => {
          realErrorAttempts += 1;
          throw new Error('Invalid refresh token');
        },
        { initialDelayMs: 1, maxDelayMs: 1 },
      ),
    /Invalid refresh token/,
  );
  assert.equal(realErrorAttempts, 1);

  let staleAttempts = 0;
  await assert.rejects(() =>
    retryOnNetworkError(
      async () => {
        staleAttempts += 1;
        throw new Error('Failed to fetch');
      },
      { initialDelayMs: 1, maxDelayMs: 1, isActive: () => false },
    ),
  );
  assert.equal(staleAttempts, 1);
});

test('the daily verse changes each day and is stable within a day', () => {
  assert.ok(getDailyVerseLibrarySize() >= 28);

  const firstDay = new Date(2026, 0, 1);
  const sameDayLater = new Date(2026, 0, 1, 23, 59);
  const secondDay = new Date(2026, 0, 2);

  assert.equal(
    getDailyVerseForDate(firstDay).reference,
    getDailyVerseForDate(sameDayLater).reference,
  );
  assert.notEqual(
    getDailyVerseForDate(firstDay).reference,
    getDailyVerseForDate(secondDay).reference,
  );

  // A full run through the library never repeats a verse two days running.
  const references = new Set<string>();
  for (let day = 0; day < getDailyVerseLibrarySize(); day += 1) {
    const verse = getDailyVerseForDate(new Date(2026, 0, 1 + day));
    assert.ok(verse.text.length > 20);
    assert.ok(verse.reference.includes(String(verse.chapter)));
    assert.equal(verse.translation, 'BSB');
    references.add(verse.reference);
  }
  assert.equal(references.size, getDailyVerseLibrarySize());
});

test('daily keys and notification text follow the local calendar day', () => {
  assert.equal(getLocalDayKey(new Date(2026, 11, 24)), '2026-12-24');
  assert.equal(getLocalDayKey(new Date(2026, 0, 5)), '2026-01-05');

  const text = 'Trust in the LORD with all your heart, and lean not on your own understanding.';
  assert.equal(shortenVerseText('Short verse.', 120), 'Short verse.');
  assert.ok(shortenVerseText(text, 40).length <= 41);
  assert.ok(shortenVerseText(text, 40).endsWith('…'));
});

test('the verse reminder fires at most once a day', async () => {
  const store = new Map<string, string>();
  const storage: Storage = {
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

  const shown: string[] = [];
  class FakeNotification {
    static permission = 'granted';
    constructor(title: string) {
      shown.push(title);
    }
  }

  const globals = globalThis as Record<string, unknown>;
  const previousWindow = globals.window;
  const previousNotification = globals.Notification;
  globals.window = {
    localStorage: storage,
    Notification: FakeNotification,
  } as unknown as Window;
  globals.Notification = FakeNotification;

  try {
    const today = new Date(2026, 11, 24, 9);
    const tomorrow = new Date(2026, 11, 25, 9);

    assert.equal(isDailyVerseReminderEnabled(), true);
    assert.equal(hasNotifiedDailyVerse(today), false);

    assert.equal(await showDailyVerseReminder(undefined, today), true);
    assert.equal(shown.length, 1);
    assert.equal(hasNotifiedDailyVerse(today), true);

    // A second check on the same day must not notify again.
    assert.equal(await showDailyVerseReminder(undefined, today), false);
    assert.equal(shown.length, 1);

    // The next day gets its own reminder and its own verse.
    assert.equal(await showDailyVerseReminder(undefined, tomorrow), true);
    assert.equal(shown.length, 2);
    assert.notEqual(
      getDailyVerseForDate(today).reference,
      getDailyVerseForDate(tomorrow).reference,
    );

    disableDailyVerseReminder();
    assert.equal(isDailyVerseReminderEnabled(), false);
    assert.equal(await showDailyVerseReminder(undefined, new Date(2027, 0, 1)), false);
    assert.equal(shown.length, 2);
  } finally {
    globals.window = previousWindow;
    globals.Notification = previousNotification;
  }
});
