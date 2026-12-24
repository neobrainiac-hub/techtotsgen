/**
 * Tracks whether the member has opened today's verse notification, so the
 * notification bell can count it as unread only until then. The verse is
 * generated locally rather than stored as a notification row, so its read
 * state lives on the device next to the rest of the verse reminder state.
 */
import { getLocalDayKey } from './dailyVerse';

const SEEN_KEY_PREFIX = 'techtotsgen:daily-verse-seen:';

function seenKey(date: Date = new Date()): string {
  return `${SEEN_KEY_PREFIX}${getLocalDayKey(date)}`;
}

/** True while today's verse notification has not been opened yet. */
export function isDailyVerseUnread(date: Date = new Date()): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(seenKey(date)) !== '1';
  } catch {
    // Private browsing can block storage; treat the verse as already read.
    return false;
  }
}

export function markDailyVerseSeen(date: Date = new Date()): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(seenKey(date), '1');
  } catch {
    // Best effort: the badge is advisory.
  }
}
