import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Badge,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import { fetchArcadeHub } from '../../../services/arcadeService';
import { SectionCard } from '../components/SectionCard';
import { totalEarnedXp } from '../components/learningXp';
import type { ArcadeAchievement } from '../../../types/domain';

function formatEarnedDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Unlocked';
  return `Unlocked ${date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
}

export function LearningAchievementsPage() {
  const { user } = useAuth();
  const [achievements, setAchievements] = useState<ArcadeAchievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAchievements = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchArcadeHub(user?.id ?? null);
      setAchievements(res.achievements);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadAchievements();
  }, [loadAchievements]);

  const unlocked = useMemo(
    () => achievements.filter((a) => Boolean(a.earnedAt)),
    [achievements],
  );
  const locked = useMemo(
    () => achievements.filter((a) => !a.earnedAt),
    [achievements],
  );
  const totalXp = useMemo(() => totalEarnedXp(achievements), [achievements]);

  const renderAchievement = (achievement: ArcadeAchievement) => {
    const isUnlocked = Boolean(achievement.earnedAt);
    return (
      <Card
        key={achievement.id}
        surface="low"
        padding="md"
        className={`flex flex-col gap-gutter-sm ${
          isUnlocked ? '' : 'opacity-75'
        }`}
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <MaterialIcon
              name={achievement.icon || 'emoji_events'}
              size="lg"
              className={`shrink-0 ${
                isUnlocked
                  ? 'text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            />
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                {achievement.title}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                +{achievement.xpReward} XP
              </span>
            </div>
          </div>
          <Badge variant={isUnlocked ? 'success' : 'neutral'}>
            {isUnlocked ? 'Unlocked' : 'Locked'}
          </Badge>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {achievement.description}
        </p>
        <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center gap-1 mt-auto">
          <MaterialIcon
            name={isUnlocked ? 'check_circle' : 'lock'}
            size="sm"
          />
          <span>
            {achievement.earnedAt
              ? formatEarnedDate(achievement.earnedAt)
              : 'Unlock condition not met yet'}
          </span>
        </span>
      </Card>
    );
  };

  return (
    <AppShell title="Achievements">
      <div className="max-w-6xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-1">
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            Learning achievements
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Badges earned through arcade challenges, plus the ones still waiting for you.
          </p>
        </div>

        {error && (
          <ErrorBanner
            title="Could not load achievements"
            message={error}
            onRetry={loadAchievements}
          />
        )}

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : achievements.length === 0 ? (
          <EmptyState
            icon="emoji_events"
            title="No achievements defined yet"
            description="Achievements will appear here as soon as the arcade defines its first badges."
          />
        ) : (
          <div className="flex flex-col gap-gutter-lg">
            <SectionCard title="Your badges" icon="military_tech">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {unlocked.length}/{achievements.length}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Unlocked
                  </span>
                </div>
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
                    {locked.length}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Still locked
                  </span>
                </div>
              </div>
            </SectionCard>

            {unlocked.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                {unlocked.map(renderAchievement)}
              </div>
            )}

            {locked.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                {locked.map(renderAchievement)}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
