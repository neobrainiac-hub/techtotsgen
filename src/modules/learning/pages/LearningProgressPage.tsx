import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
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
import { fetchWatchCatalog } from '../../../services/watchService';
import { deriveArcadeLevel, totalEarnedXp } from '../components/learningXp';
import type {
  ArcadeAchievement,
  BibleHistoryEntry,
  BibleNote,
  BibleReadingPlan,
  VideoItem,
} from '../../../types/domain';

interface ProgressBarProps {
  label: string;
  detail: string;
  ratio: number;
}

function ProgressBar({ label, detail, ratio }: ProgressBarProps) {
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
          {label}
        </span>
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          {detail}
        </span>
      </div>
      <div className="h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high overflow-hidden">
        <div
          className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all"
          style={{ width: `${Math.round(pct)}%` }}
          role="progressbar"
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={label}
        />
      </div>
    </div>
  );
}

interface ProgressData {
  plans: BibleReadingPlan[];
  history: BibleHistoryEntry[];
  notes: BibleNote[];
  videos: VideoItem[];
  achievements: ArcadeAchievement[];
}

export function LearningProgressPage() {
  const { user } = useAuth();
  const [data, setData] = useState<ProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProgress = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const viewerId = user?.id ?? null;
      const [plans, history, notes, catalog, arcadeRes] = await Promise.all([
        fetchBiblePlans(viewerId),
        fetchBibleHistory(viewerId),
        fetchBibleNotes(viewerId),
        fetchWatchCatalog(viewerId),
        fetchArcadeHub(viewerId),
      ]);
      setData({
        plans,
        history,
        notes,
        videos: catalog.videos,
        achievements: arcadeRes.achievements,
      });
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  const stats = useMemo(() => {
    if (!data) return null;
    return computeBibleStudyStats(data.history, data.notes, data.plans);
  }, [data]);

  const totalXp = useMemo(
    () => (data ? totalEarnedXp(data.achievements) : 0),
    [data],
  );
  const levelInfo = useMemo(() => deriveArcadeLevel(totalXp), [totalXp]);

  const earnedBadges = useMemo(
    () => (data ? data.achievements.filter((a) => Boolean(a.earnedAt)).length : 0),
    [data],
  );

  const savedLessons = useMemo(
    () => (data ? data.videos.filter((v) => v.viewerHasSaved).length : 0),
    [data],
  );

  const totalLessons = useMemo(() => (data ? data.videos.length : 0), [data]);

  return (
    <AppShell title="Learning progress">
      <div className="max-w-6xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-1">
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            Your progress
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            A plain, honest look at what you have actually read, watched, and earned.
          </p>
        </div>

        {error && (
          <ErrorBanner
            title="Could not load your progress"
            message={error}
            onRetry={loadProgress}
          />
        )}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : !data || !stats ? (
          <EmptyState
            icon="insights"
            title="No progress recorded yet"
            description="Read a Bible chapter, save a lesson, or play an arcade challenge to start tracking progress."
          />
        ) : (
          <div className="flex flex-col gap-gutter-lg">
            <Card surface="low" padding="lg" className="flex flex-col gap-gutter-md">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Bible study
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {stats.uniqueChaptersCount}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Chapters read
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {stats.streakDays}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    {stats.streakDays === 1 ? 'Streak day' : 'Streak days'}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {data.plans.filter((p) => p.progress).length}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Plans joined
                  </span>
                </div>
              </div>
              {stats.activePlan && stats.activePlan.progress ? (
                <ProgressBar
                  label={`${stats.activePlan.title} · day ${stats.activePlan.progress.currentDay}`}
                  detail={`${stats.activePlan.progress.completedDays.length} of ${stats.activePlan.totalDays} days completed`}
                  ratio={
                    stats.activePlan.totalDays > 0
                      ? stats.activePlan.progress.completedDays.length /
                        stats.activePlan.totalDays
                      : 0
                  }
                />
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  You have not started a reading plan yet — join one under Reading &amp; plans.
                </p>
              )}
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {stats.notesCount} study {stats.notesCount === 1 ? 'note' : 'notes'} written ·{' '}
                {data.history.length} reading {data.history.length === 1 ? 'entry' : 'entries'}{' '}
                logged
              </p>
            </Card>

            <Card surface="low" padding="lg" className="flex flex-col gap-gutter-md">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Arcade XP &amp; level
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {totalXp}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Achievement XP
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {levelInfo.level}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Level (500 XP each)
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {earnedBadges}/{data.achievements.length}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Badges earned
                  </span>
                </div>
              </div>
              <ProgressBar
                label={`Level ${levelInfo.level} progress`}
                detail={`${levelInfo.levelXp} / 500 XP · ${levelInfo.xpToNextLevel} XP to level ${
                  levelInfo.level + 1
                }`}
                ratio={levelInfo.levelProgress}
              />
            </Card>

            <Card surface="low" padding="lg" className="flex flex-col gap-gutter-md">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Lessons &amp; courses
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {savedLessons}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Saved lessons
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {totalLessons}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Lessons in the library
                  </span>
                </div>
              </div>
              {totalLessons > 0 ? (
                <ProgressBar
                  label="Library saved"
                  detail={`${savedLessons} of ${totalLessons} lessons saved`}
                  ratio={savedLessons / totalLessons}
                />
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  The lesson library is empty right now, so there is nothing to count yet.
                </p>
              )}
            </Card>

            <Card surface="base" padding="lg">
              <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                {stats.uniqueChaptersCount === 0 && totalXp === 0 && savedLessons === 0
                  ? 'You are at the very start — every number on this page grows from your first chapter, lesson, or game.'
                  : `So far you have read ${stats.uniqueChaptersCount} unique chapters across ${stats.streakDays} ${
                      stats.streakDays === 1 ? 'day' : 'days'
                    }, saved ${savedLessons} of ${totalLessons} lessons, and earned ${totalXp} XP (
                  level ${levelInfo.level}). Keep one steady habit going and these numbers take care of themselves.`}
              </p>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
