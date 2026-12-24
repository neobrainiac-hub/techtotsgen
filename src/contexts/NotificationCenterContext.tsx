import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { isDailyVerseUnread } from '../lib/dailyVerseSeen';
import { useAuth } from './AuthContext';
import {
  fetchNotificationCounts,
  subscribeNotifications,
  type NotificationCounts,
} from '../services/notificationsService';

interface NotificationCenterValue extends NotificationCounts {
  /** Re-reads the unread notification and unread message counts. */
  refresh: () => Promise<void>;
}

const EMPTY_COUNTS: NotificationCounts = { unreadNotifications: 0, unreadMessages: 0 };

const NotificationCenterContext = createContext<NotificationCenterValue | undefined>(undefined);

export function NotificationCenterProvider({ children }: { children: ReactNode }) {
  const { user, isConfigured } = useAuth();
  const [counts, setCounts] = useState<NotificationCounts>(EMPTY_COUNTS);

  const userId = user?.id ?? null;

  const refresh = useCallback(async () => {
    if (!isConfigured || !userId) {
      setCounts(EMPTY_COUNTS);
      return;
    }
    try {
      const next = await fetchNotificationCounts(userId);
      // Today's verse is listed as a notification but is generated on the
      // device, so it adds one unread until the member opens it.
      setCounts({
        ...next,
        unreadNotifications:
          next.unreadNotifications + (isDailyVerseUnread() ? 1 : 0),
      });
    } catch {
      // Badges are advisory: a failed count must never break navigation.
    }
  }, [isConfigured, userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!isConfigured || !userId) return;
    return subscribeNotifications(userId, () => {
      void refresh();
    });
  }, [isConfigured, userId, refresh]);

  const value = useMemo(() => ({ ...counts, refresh }), [counts, refresh]);

  return (
    <NotificationCenterContext.Provider value={value}>
      {children}
    </NotificationCenterContext.Provider>
  );
}

export function useNotificationCenter(): NotificationCenterValue {
  const context = useContext(NotificationCenterContext);
  return context ?? { ...EMPTY_COUNTS, refresh: async () => {} };
}
