import { useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { showDailyVerseReminder } from '../services/dailyVerseReminder';

const CHECK_INTERVAL_MS = 15 * 60 * 1000;

/**
 * Gives signed-in members one reminder a day to read the verse of the day.
 * Runs on open, when the app returns to the foreground, and periodically so a
 * session left open across midnight still gets the new day's verse.
 */
export function DailyVerseReminder() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) return;

    let active = true;
    const check = () => {
      if (!active) return;
      void showDailyVerseReminder();
    };

    check();
    const handleVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    const timer = window.setInterval(check, CHECK_INTERVAL_MS);

    document.addEventListener('visibilitychange', handleVisible);
    window.addEventListener('focus', check);
    window.addEventListener('online', check);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisible);
      window.removeEventListener('focus', check);
      window.removeEventListener('online', check);
    };
  }, [userId]);

  return null;
}
