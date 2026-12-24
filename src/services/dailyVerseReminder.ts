import {
  getDailyVerseForDate,
  getLocalDayKey,
  shortenVerseText,
  type DailyVerse,
} from '../lib/dailyVerse';

const NOTIFIED_KEY_PREFIX = 'techtotsgen:daily-verse-notified:';
const ENABLED_KEY = 'techtotsgen:daily-verse-reminders';

export type DailyVerseReminderPermission = NotificationPermission | 'unsupported';

function readStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Reminders are best effort; private browsing can block storage.
  }
}

export function dailyVerseReminderSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getDailyVerseReminderPermission(): DailyVerseReminderPermission {
  if (!dailyVerseReminderSupported()) return 'unsupported';
  return Notification.permission;
}

export function isDailyVerseReminderEnabled(): boolean {
  if (!dailyVerseReminderSupported()) return false;
  if (readStorage(ENABLED_KEY) === 'off') return false;
  return Notification.permission === 'granted';
}

/** Asks the browser for permission and turns the daily reminder on. */
export async function requestDailyVerseReminder(): Promise<DailyVerseReminderPermission> {
  if (!dailyVerseReminderSupported()) return 'unsupported';
  if (Notification.permission === 'granted') {
    writeStorage(ENABLED_KEY, 'on');
    return 'granted';
  }
  if (Notification.permission === 'denied') return 'denied';

  try {
    const permission = await Notification.requestPermission();
    writeStorage(ENABLED_KEY, permission === 'granted' ? 'on' : 'off');
    return permission;
  } catch {
    return Notification.permission;
  }
}

export function disableDailyVerseReminder(): void {
  writeStorage(ENABLED_KEY, 'off');
}

function notifiedKey(date: Date): string {
  return `${NOTIFIED_KEY_PREFIX}${getLocalDayKey(date)}`;
}

export function hasNotifiedDailyVerse(date: Date = new Date()): boolean {
  return readStorage(notifiedKey(date)) === '1';
}

export function markDailyVerseNotified(date: Date = new Date()): void {
  writeStorage(notifiedKey(date), '1');
}

export function dailyVerseReminderUrl(verse: DailyVerse = getDailyVerseForDate()): string {
  return `/learning/reading/${verse.bookSlug}/${verse.chapter}`;
}

async function getServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) return existing;
    const ready = navigator.serviceWorker.ready;
    return await Promise.race([
      ready,
      new Promise<null>((resolve) => {
        window.setTimeout(() => resolve(null), 1500);
      }),
    ]);
  } catch {
    return null;
  }
}

/**
 * Shows today's verse reminder once per day. Returns true only when a
 * notification was actually shown, so callers can retry later otherwise.
 */
export async function showDailyVerseReminder(
  verse: DailyVerse = getDailyVerseForDate(),
  date: Date = new Date(),
): Promise<boolean> {
  if (!isDailyVerseReminderEnabled() || hasNotifiedDailyVerse(date)) return false;

  const title = 'Your verse for today';
  const options: NotificationOptions = {
    body: `${verse.reference} — ${shortenVerseText(verse.text)}`,
    icon: '/icon.svg',
    badge: '/favicon.ico',
    tag: `daily-verse-${getLocalDayKey(date)}`,
    data: { url: dailyVerseReminderUrl(verse) },
  };

  try {
    const registration = await getServiceWorkerRegistration();
    if (registration) {
      await registration.showNotification(title, options);
    } else {
      new Notification(title, options);
    }
    markDailyVerseNotified(date);
    return true;
  } catch {
    return false;
  }
}
