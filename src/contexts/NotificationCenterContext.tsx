import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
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
      setCounts(await fetchNotificationCounts(userId));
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
