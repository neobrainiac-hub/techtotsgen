import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  computeBibleStudyStats,
  fetchBibleHistory,
  fetchBibleNotes,
  fetchBiblePlans,
} from '../../../services/bibleService';
import { fetchArcadeHub } from '../../../services/arcadeService';
import { fetchLiveSessions } from '../../../services/liveService';
import { fetchWatchCatalog, formatDuration } from '../../../services/watchService';
import { SectionCard } from '../components/SectionCard';
import { StatTile } from '../components/StatTile';
import { deriveArcadeLevel, totalEarnedXp } from '../components/learningXp';
import type {
  ArcadeAchievement,
  BibleHistoryEntry,
  BibleNote,
  BibleReadingPlan,
  LiveSessionItem,
  VideoItem,
} from '../../../types/domain';

const LEARNING_SECTIONS = [
  { to: '/learning/courses', label: 'Courses & classes', icon: 'school' },
  { to: '/learning/live', label: 'Live & recordings', icon: 'podcasts' },
  { to: '/learning/games', label: 'Games', icon: 'sports_esports' },
  { to: '/learning/reading', label: 'Reading & plans', icon: 'menu_book' },
  { to: '/learning/events', label: 'Events', icon: 'event' },
  { to: '/learning/progress', label: 'Progress', icon: 'insights' },
  { to: '/learning/achievements', label: 'Achievements', icon: 'emoji_events' },
] as const;

function formatSessionTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Scheduled';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

interface HubData {
  plans: BibleReadingPlan[];
  history: BibleHistoryEntry[];
  notes: BibleNote[];
  videos: VideoItem[];
  sessions: LiveSessionItem[];
  achievements: ArcadeAchievement[];
}

export function LearningHubPage() {
  const { user } = useAuth();
  const [data, setData] = useState<HubData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHub = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const viewerId = user?.id ?? null;
      const [plans, history, notes, catalog, liveRes, arcadeRes] = await Promise.all([
        fetchBiblePlans(viewerId),
        fetchBibleHistory(viewerId),
        fetchBibleNotes(viewerId),
        fetchWatchCatalog(viewerId),
        fetchLiveSessions(viewerId),
        fetchArcadeHub(viewerId),
      ]);
      setData({
        plans,
        history,
        notes,
        videos: catalog.videos,
        sessions: liveRes.sessions,
        achievements: arcadeRes.achievements,
      });
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadHub();
  }, [loadHub]);

  const planInProgress = useMemo(
    () =>
      data?.plans.find((p) => p.progress && p.progress.completedDays.length > 0) ?? null,
    [data],
  );

  const currentLesson = useMemo(() => {
    if (!data) return null;
    const saved = data.videos.find((v) => v.viewerHasSaved);
    return saved ?? data.videos[0] ?? null;
  }, [data]);

  const upcomingSessions = useMemo(() => {
    if (!data) return [];
    return data.sessions
      .filter((s) => s.status === 'live' || s.status === 'scheduled')
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'live' ? -1 : 1;
        return new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
      })
      .slice(0, 3);
  }, [data]);

  const stats = useMemo(() => {
    if (!data) return null;
    return computeBibleStudyStats(data.history, data.notes, data.plans);
  }, [data]);

  const totalXp = useMemo(
    () => (data ? totalEarnedXp(data.achievements) : 0),
    [data],
  );
  const levelInfo = useMemo(() => deriveArcadeLevel(totalXp), [totalXp]);

  const recommended = useMemo(() => (data ? data.videos.slice(0, 3) : []), [data]);

  return (
    <AppShell title="Learning">
      <div className="max-w-6xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-1">
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            Your learning hub
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Courses, live classrooms, games, reading plans, and your progress in one place.
          </p>
        </div>

        <nav
          aria-label="Learning sections"
          className="flex items-center gap-gutter-xs overflow-x-auto no-scrollbar max-w-full sm:flex-wrap pb-0.5"
        >
          {LEARNING_SECTIONS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `min-h-[38px] px-3 py-1.5 rounded font-label text-label-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors border cursor-pointer ${
                  isActive
                    ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container border-transparent'
                    : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`
              }
            >
              <MaterialIcon name={item.icon} size="sm" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {error && (
          <ErrorBanner
            title="Could not load your learning hub"
            message={error}
            onRetry={loadHub}
          />
        )}

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : (
          <div className="flex flex-col gap-gutter-lg">
            <SectionCard title="Continue learning" icon="play_circle">
              {!planInProgress && !currentLesson ? (
                <EmptyState
                  icon="auto_stories"
                  title="Nothing in progress yet"
                  description="Join a reading plan or open a lesson to pick up where you leave off next time."
                  action={
                    <Link to="/learning/reading/plans">
                      <Button variant="primary" size="sm">
                        Browse reading plans
                      </Button>
                    </Link>
                  }
                />
              ) : (
                <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {planInProgress && (
                    <Link
                      to="/learning/reading/plans"
                      className="flex items-center justify-between gap-gutter-sm py-2 px-2 rounded hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
                    >
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <MaterialIcon
                          name="menu_book"
                          size="md"
                          className="text-light-primary dark:text-dark-primary shrink-0"
                        />
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {planInProgress.title}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            Day {planInProgress.progress?.currentDay ?? 1} of{' '}
                            {planInProgress.totalDays} ·{' '}
                            {planInProgress.progress?.completedDays.length ?? 0} days read
                          </span>
                        </div>
                      </div>
                      <Badge variant="neutral">Bible plan</Badge>
                    </Link>
                  )}
                  {currentLesson && (
                    <Link
                      to={`/learning/courses/${currentLesson.id}`}
                      className="flex items-center justify-between gap-gutter-sm py-2 px-2 rounded hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
                    >
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <MaterialIcon
                          name="smart_display"
                          size="md"
                          className="text-light-primary dark:text-dark-primary shrink-0"
                        />
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {currentLesson.title}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {currentLesson.category} ·{' '}
                            {formatDuration(currentLesson.durationSeconds)} ·{' '}
                            {currentLesson.creator.displayName}
                          </span>
                        </div>
                      </div>
                      <Badge variant={currentLesson.viewerHasSaved ? 'success' : 'neutral'}>
                        {currentLesson.viewerHasSaved ? 'Saved lesson' : 'Latest lesson'}
                      </Badge>
                    </Link>
                  )}
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="Upcoming live sessions"
              icon="podcasts"
              actionLabel="All sessions"
              actionTo="/learning/live"
            >
              {upcomingSessions.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No live or scheduled sessions right now — check back soon or browse past
                  recordings.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {upcomingSessions.map((session) => {
                    const isLiveNow = session.status === 'live';
                    return (
                      <Link
                        key={session.id}
                        to={`/learning/live/${session.id}`}
                        className="flex items-center justify-between gap-gutter-sm py-2 px-2 rounded hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
                      >
                        <div className="flex items-center gap-gutter-sm min-w-0">
                          <MaterialIcon
                            name={isLiveNow ? 'sensors' : 'event'}
                            size="md"
                            className={`shrink-0 ${
                              isLiveNow
                                ? 'text-light-primary dark:text-dark-primary'
                                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            }`}
                          />
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {session.title}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {formatSessionTime(session.scheduledAt)} ·{' '}
                              {session.host.displayName}
                            </span>
                          </div>
                        </div>
                        <Badge variant={isLiveNow ? 'error' : 'neutral'}>
                          {isLiveNow ? 'LIVE' : 'Upcoming'}
                        </Badge>
                      </Link>
                    );
                  })}
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="Your progress"
              icon="insights"
              actionLabel="Full progress"
              actionTo="/learning/progress"
            >
              {stats ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                  <StatTile
                    icon="auto_stories"
                    label="Chapters read"
                    value={String(stats.uniqueChaptersCount)}
                    hint="Unique Bible chapters"
                    to="/learning/progress"
                  />
                  <StatTile
                    icon="local_fire_department"
                    label="Reading streak"
                    value={`${stats.streakDays} ${stats.streakDays === 1 ? 'day' : 'days'}`}
                    hint="Days with logged reading"
                    to="/learning/progress"
                  />
                  <StatTile
                    icon="emoji_events"
                    label="Arcade XP"
                    value={String(totalXp)}
                    hint={`Level ${levelInfo.level} · ${
                      data?.achievements.filter((a) => Boolean(a.earnedAt)).length ?? 0
                    } badges`}
                    to="/learning/achievements"
                  />
                </div>
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Your reading and arcade progress will appear here once you start learning.
                </p>
              )}
            </SectionCard>

            <SectionCard
              title="Recommended courses"
              icon="school"
              actionLabel="All courses"
              actionTo="/learning/courses"
            >
              {recommended.length === 0 ? (
                <EmptyState
                  icon="school"
                  title="No lessons available yet"
                  description="Mentor-published lessons will show up here as soon as the library grows."
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                  {recommended.map((video) => (
                    <Link
                      key={video.id}
                      to={`/learning/courses/${video.id}`}
                      className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low p-gutter-sm flex flex-col gap-1 hover:border-light-outline dark:hover:border-dark-outline transition-colors"
                    >
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface line-clamp-2">
                        {video.title}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {video.category} · {formatDuration(video.durationSeconds)}
                      </span>
                      <span className="font-body text-body-sm text-light-primary dark:text-dark-primary flex items-center gap-1 mt-auto">
                        <MaterialIcon name="play_circle" size="sm" />
                        <span>Open lesson</span>
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>
        )}
      </div>
    </AppShell>
  );
}
