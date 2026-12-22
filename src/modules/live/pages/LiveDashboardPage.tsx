import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  MaterialIcon,
  Modal,
  Tabs,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  createLiveSession,
  createLiveSessionSchema,
  endLiveSession,
  fetchLiveSessions,
  toggleSessionReminder,
} from '../../../services/liveService';
import type { LiveSessionItem } from '../../../types/domain';

type LiveTab = 'upcoming' | 'recordings' | 'manage';

function formatSessionDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Scheduled';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function LiveDashboardPage({ initialTab = 'upcoming' }: { initialTab?: LiveTab } = {}) {
  const { user, profile, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<LiveTab>(initialTab);
  const [sessions, setSessions] = useState<LiveSessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [scheduledAt, setScheduledAt] = useState(() => {
    const soon = new Date(Date.now() + 60 * 60 * 1000);
    return soon.toISOString().slice(0, 16);
  });
  const [isMentorModerated, setIsMentorModerated] = useState(true);
  const [startImmediately, setStartImmediately] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchLiveSessions(user?.id ?? null);
      setSessions(res.sessions);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const liveAndUpcoming = useMemo(
    () => sessions.filter((s) => s.status === 'live' || s.status === 'scheduled'),
    [sessions],
  );

  const recordings = useMemo(
    () => sessions.filter((s) => s.status === 'ended'),
    [sessions],
  );

  const myManagedSessions = useMemo(() => {
    if (!isConfigured || !user) return sessions.slice(0, 2);
    return sessions.filter((s) => s.hostId === user.id);
  }, [isConfigured, sessions, user]);

  const handleToggleReminder = async (session: LiveSessionItem) => {
    if (isConfigured && !user) {
      navigate('/auth/signin?next=/live');
      return;
    }

    const nextVal = !session.viewerReminderSet;
    setSessions((prev) =>
      prev.map((s) =>
        s.id === session.id ? { ...s, viewerReminderSet: nextVal } : s,
      ),
    );

    if (isConfigured && user) {
      try {
        await toggleSessionReminder(session.id, user.id, session.viewerReminderSet);
      } catch (err) {
        setError(formatAuthError(err));
        void loadSessions();
      }
    }
  };

  const handleCreateSession = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (isConfigured && !user) {
      navigate('/auth/signin?next=/live');
      return;
    }

    const parsed = createLiveSessionSchema.safeParse({
      title,
      topic,
      scheduledAt,
      isMentorModerated,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check your session details.');
      return;
    }

    const hostSummary = {
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'mentor',
    };

    if (!isConfigured || !user) {
      const localSession: LiveSessionItem = {
        id: `preview-live-${Date.now()}`,
        hostId: hostSummary.id,
        host: hostSummary,
        title: parsed.data.title,
        topic: parsed.data.topic,
        roomLabel: parsed.data.topic,
        scheduledAt: new Date(parsed.data.scheduledAt).toISOString(),
        status: startImmediately ? 'live' : 'scheduled',
        isMentorModerated: parsed.data.isMentorModerated,
        recordingUrl: null,
        thumbnailUrl: '/src/assets/images/nigerian_live_mentor_1797094461408.jpg',
        participantsCount: 1,
        viewerReminderSet: true,
      };
      setSessions((prev) => [localSession, ...prev]);
      setModalOpen(false);
      setTitle('');
      setTopic('');
      if (startImmediately) {
        navigate(`/learning/live/${localSession.id}`);
      }
      return;
    }

    setSubmitting(true);
    try {
      const created = await createLiveSession({
        hostId: user.id,
        hostSummary,
        title: parsed.data.title,
        topic: parsed.data.topic,
        scheduledAt: parsed.data.scheduledAt,
        isMentorModerated: parsed.data.isMentorModerated,
        startImmediately,
      });
      setSessions((prev) => [created, ...prev]);
      setModalOpen(false);
      setTitle('');
      setTopic('');
      if (startImmediately) {
        navigate(`/learning/live/${created.id}`);
      }
    } catch (err) {
      setFormError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEndSession = async (session: LiveSessionItem) => {
    setError(null);
    if (isConfigured && user) {
      try {
        await endLiveSession(session.id, session.recordingUrl);
      } catch (err) {
        setError(formatAuthError(err));
        return;
      }
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === session.id ? { ...s, status: 'ended' } : s)),
    );
  };

  return (
    <AppShell
      title="Live sessions"
      primaryAction={
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
        >
          <MaterialIcon name="podcasts" size="md" />
          <span className="hidden sm:inline">Schedule / Go live</span>
          <span className="sm:hidden">Go live</span>
        </Button>
      }
    >
      <div className="max-w-6xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Live Classrooms &amp; Workshops
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Join interactive mentor-guided workshops, Q&amp;As, and study rooms in real time.
          </p>
        </div>

        <Tabs
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as LiveTab)}
          items={[
            {
              id: 'upcoming',
              label: 'Live & upcoming',
              icon: 'podcasts',
              count: liveAndUpcoming.length,
            },
            {
              id: 'recordings',
              label: 'Recordings',
              icon: 'video_library',
              count: recordings.length,
            },
            {
              id: 'manage',
              label: 'Session management',
              icon: 'tune',
              count: myManagedSessions.length,
            },
          ]}
        />

        {error && <ErrorBanner title="Live rooms notice" message={error} onRetry={loadSessions} />}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : activeTab === 'upcoming' ? (
          liveAndUpcoming.length === 0 ? (
            <EmptyState
              icon="podcasts"
              title="No live or scheduled classes right now"
              description="Schedule an upcoming mentor workshop or open a live classroom room."
              action={
                <Button variant="primary" onClick={() => setModalOpen(true)}>
                  Schedule session
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              {liveAndUpcoming.map((session) => {
                const isLiveNow = session.status === 'live';
                return (
                  <Card
                    key={session.id}
                    surface="low"
                    padding="none"
                    className="overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-video bg-light-surface-container dark:bg-dark-surface-container">
                      {session.thumbnailUrl ? (
                        <img
                          src={session.thumbnailUrl}
                          alt={session.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <MaterialIcon name="podcasts" size="xl" />
                        </div>
                      )}
                      <div className="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-center gap-gutter-xs">
                        <Badge variant={isLiveNow ? 'error' : 'neutral'}>
                          {isLiveNow ? 'LIVE NOW' : 'UPCOMING'}
                        </Badge>
                        {session.isMentorModerated && (
                          <Badge variant="success">Mentor moderated</Badge>
                        )}
                      </div>
                    </div>

                    <div className="p-gutter-md sm:p-gutter-lg flex-1 flex flex-col justify-between gap-gutter-md">
                      <div className="flex flex-col gap-1">
                        <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                          {session.title}
                        </h3>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {session.roomLabel} ·{' '}
                          {isLiveNow
                            ? `${session.participantsCount} attending`
                            : formatSessionDate(session.scheduledAt)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                        <div className="flex items-center gap-gutter-xs min-w-0">
                          <Avatar
                            src={session.host.avatarUrl}
                            name={session.host.displayName}
                            size="sm"
                          />
                          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {session.host.displayName}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-gutter-xs shrink-0">
                          {!isLiveNow && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => void handleToggleReminder(session)}
                            >
                              <MaterialIcon
                                name={
                                  session.viewerReminderSet
                                    ? 'notifications_active'
                                    : 'notifications_none'
                                }
                                size="sm"
                              />
                              <span>
                                {session.viewerReminderSet ? 'Reminder on' : 'Remind me'}
                              </span>
                            </Button>
                          )}
                          <Link to={`/learning/live/${session.id}`}>
                            <Button variant="primary" size="sm">
                              {isLiveNow ? 'Join classroom' : 'Preview room'}
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )
        ) : activeTab === 'recordings' ? (
          recordings.length === 0 ? (
            <EmptyState
              icon="video_library"
              title="No session recordings yet"
              description="Completed workshops and Q&A replays will appear here after sessions conclude."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              {recordings.map((session) => (
                <Card key={session.id} surface="low" padding="lg" className="flex flex-col gap-gutter-md">
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex flex-col gap-1">
                      <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {session.title}
                      </h3>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {session.topic} · Hosted by {session.host.displayName} ·{' '}
                        {formatSessionDate(session.scheduledAt)}
                      </span>
                    </div>
                    <Badge variant="neutral">Replay</Badge>
                  </div>

                  <div className="flex justify-end">
                    <Link to={session.recordingUrl || '/learning/courses'}>
                      <Button variant="secondary" size="sm">
                        <MaterialIcon name="play_circle" size="sm" />
                        <span>Watch replay</span>
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )
        ) : myManagedSessions.length === 0 ? (
          <EmptyState
            icon="tune"
            title="You are not hosting any sessions yet"
            description="Launch a mentor workshop or coding study hall to manage attendance and room moderation."
            action={
              <Button variant="primary" onClick={() => setModalOpen(true)}>
                Host a live session
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {myManagedSessions.map((session) => (
              <Card
                key={session.id}
                surface="low"
                padding="lg"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-gutter-xs">
                    <Badge variant={session.status === 'live' ? 'error' : 'neutral'}>
                      {session.status.toUpperCase()}
                    </Badge>
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {session.title}
                    </h3>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {session.roomLabel} · {formatSessionDate(session.scheduledAt)} ·{' '}
                    {session.participantsCount} registered
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm">
                  {session.status !== 'ended' && (
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => void handleEndSession(session)}
                    >
                      <MaterialIcon name="call_end" size="sm" />
                      <span>End session</span>
                    </Button>
                  )}
                  <Link to={`/learning/live/${session.id}`}>
                    <Button variant="primary" size="sm">
                      {session.status === 'ended' ? 'Open classroom' : 'Open host classroom'}
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create / Schedule Live Session Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule or start live classroom"
      >
        <form onSubmit={handleCreateSession} className="flex flex-col gap-gutter-md" noValidate>
          {formError && <ErrorBanner title="Check session details" message={formError} />}

          <Input
            label="Session title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Robotics Arm Kinematics Office Hours"
            required
          />

          <Input
            label="Classroom / track label"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., STEM Makerspace"
            required
          />

          <Input
            label="Scheduled date &amp; time"
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
            required
          />

          <div className="flex flex-col gap-gutter-xs">
            <label className="min-h-[44px] flex items-center gap-gutter-sm cursor-pointer">
              <input
                type="checkbox"
                checked={isMentorModerated}
                onChange={(e) => setIsMentorModerated(e.target.checked)}
                className="w-4 h-4 shrink-0 accent-light-primary dark:accent-dark-primary"
              />
              <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                Enable mentor-moderated youth safety mode
              </span>
            </label>

            <label className="min-h-[44px] flex items-center gap-gutter-sm cursor-pointer">
              <input
                type="checkbox"
                checked={startImmediately}
                onChange={(e) => setStartImmediately(e.target.checked)}
                className="w-4 h-4 shrink-0 accent-light-primary dark:accent-dark-primary"
              />
              <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                Go live immediately and enter classroom
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting
                ? 'Creating...'
                : startImmediately
                  ? 'Start live classroom'
                  : 'Schedule session'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
