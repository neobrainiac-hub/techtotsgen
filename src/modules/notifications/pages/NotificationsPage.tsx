import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { useNotificationCenter } from '../../../contexts/NotificationCenterContext';
import { getDailyVerseForDate } from '../../../lib/dailyVerse';
import { isDailyVerseUnread, markDailyVerseSeen } from '../../../lib/dailyVerseSeen';
import { formatAuthError } from '../../../services/authService';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from '../../../services/notificationsService';
import { formatRelativeTime } from '../../../services/socialService';

function notificationIcon(type: string): string {
  if (type === 'message') return 'chat';
  if (type === 'message_request') return 'mark_chat_unread';
  return 'notifications';
}

export function NotificationsPage() {
  const { user, isConfigured } = useAuth();
  const { refresh } = useNotificationCenter();
  const navigate = useNavigate();

  const dailyVerse = getDailyVerseForDate();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [verseUnread, setVerseUnread] = useState(() => isDailyVerseUnread());

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setNotifications(await fetchNotifications(user?.id ?? null));
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const unreadCount = useMemo(
    () =>
      notifications.filter((item) => !item.isRead).length + (verseUnread ? 1 : 0),
    [notifications, verseUnread],
  );

  const handleOpen = async (notification: AppNotification) => {
    if (!notification.isRead) {
      setNotifications((prev) =>
        prev.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item)),
      );
      try {
        await markNotificationRead(notification.id);
        await refresh();
      } catch {
        // Reading a notification must never block opening its destination.
      }
    }

    if (notification.referenceUrl) {
      navigate(notification.referenceUrl);
    }
  };

  const handleMarkAllRead = async () => {
    markDailyVerseSeen();
    setVerseUnread(false);
    if (!isConfigured || !user) {
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      return;
    }
    setMarkingAll(true);
    setError(null);
    try {
      await markAllNotificationsRead(user.id);
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      await refresh();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setMarkingAll(false);
    }
  };

  const openDailyVerse = () => {
    markDailyVerseSeen();
    setVerseUnread(false);
    void refresh();
    navigate(`/learning/reading/${dailyVerse.bookSlug}/${dailyVerse.chapter}`);
  };

  return (
    <AppShell
      title="Notifications"
      primaryAction={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => void handleMarkAllRead()}
          disabled={markingAll || unreadCount === 0}
        >
          <MaterialIcon name="done_all" size="md" />
          <span className="hidden sm:inline">Mark all read</span>
          <span className="sm:hidden">Read</span>
        </Button>
      }
    >
      <div className="max-w-3xl flex flex-col gap-gutter-md">
        {error && (
          <ErrorBanner title="Notifications notice" message={error} onRetry={loadNotifications} />
        )}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <Card surface="low" padding="none" className="overflow-hidden">
            <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                All activity
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {unreadCount} unread
              </span>
            </div>

            <ul className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {/* The verse of the day arrives as a notification every morning. */}
              <li>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={openDailyVerse}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openDailyVerse();
                    }
                  }}
                  className={`p-gutter-md flex items-start gap-gutter-sm cursor-pointer transition-colors ${
                    verseUnread
                      ? 'bg-light-secondary-container/40 hover:bg-light-secondary-container/60 dark:bg-dark-surface-container-high'
                      : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <div className="w-9 h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0 text-light-primary dark:text-dark-primary">
                    <MaterialIcon name="menu_book" size="md" />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-baseline justify-between gap-gutter-sm">
                      <span className="font-body text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                        Verse of the day
                      </span>
                      <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                        Today
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                      “{dailyVerse.text}”
                    </p>
                    <span className="inline-flex items-center gap-0.5 font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                      {dailyVerse.reference}
                      <MaterialIcon name="chevron_right" size="sm" />
                    </span>
                  </div>

                  {verseUnread && (
                    <span
                      aria-label="Unread"
                      className="mt-2 w-2 h-2 rounded-full bg-light-primary dark:bg-dark-primary shrink-0"
                    />
                  )}
                </div>
              </li>

              {notifications.length === 0 ? (
                <li className="p-gutter-md">
                  <EmptyState
                    icon="notifications"
                    title="No notifications yet"
                    description="New messages, message requests, and account updates will appear here."
                  />
                </li>
              ) : (
                notifications.map((notification) => (
                <li key={notification.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => void handleOpen(notification)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void handleOpen(notification);
                      }
                    }}
                    className={`p-gutter-md flex items-start gap-gutter-sm cursor-pointer transition-colors ${
                      notification.isRead
                        ? 'bg-transparent hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                        : 'bg-light-secondary-container/40 dark:bg-dark-surface-container-high hover:bg-light-secondary-container/60'
                    }`}
                  >
                    {notification.actor ? (
                      <Avatar
                        src={notification.actor.avatarUrl}
                        name={notification.actor.displayName}
                        size="md"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0 text-light-primary dark:text-dark-primary">
                        <MaterialIcon name={notificationIcon(notification.type)} size="md" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <span
                        className={`font-body text-body-md text-pretty ${
                          notification.isRead
                            ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            : 'text-light-on-surface dark:text-dark-on-surface font-semibold'
                        }`}
                      >
                        {notification.title}
                      </span>
                      <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {formatRelativeTime(notification.createdAt)}
                      </span>
                    </div>

                    {!notification.isRead && (
                      <span
                        aria-label="Unread"
                        className="mt-2 w-2 h-2 rounded-full bg-light-primary dark:bg-dark-primary shrink-0"
                      />
                    )}
                  </div>
                </li>
                ))
              )}
            </ul>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
