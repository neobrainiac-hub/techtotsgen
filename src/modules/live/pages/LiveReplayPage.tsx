import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import { fetchLiveSessionForReplay } from '../../../services/liveService';
import type { LiveSessionItem } from '../../../types/domain';
import { ReplayPlayer } from '../components/ReplayPlayer';

function formatSessionDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Session';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function LiveReplayPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { user } = useAuth();

  const [session, setSession] = useState<LiveSessionItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    setError(null);
    try {
      const found = await fetchLiveSessionForReplay(sessionId);
      setSession(found);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [sessionId, user?.id]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  return (
    <AppShell title={session ? `${session.title} · Replay` : 'Session replay'}>
      <div className="max-w-4xl flex flex-col gap-gutter-lg">
        <Link
          to="/learning/live"
          className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface w-fit"
        >
          <MaterialIcon name="arrow_back" size="md" />
          <span>Back to Live</span>
        </Link>

        {error && <ErrorBanner title="Replay unavailable" message={error} onRetry={loadSession} />}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : !session ? (
          <EmptyState
            icon="video_library"
            title="Replay not found"
            description="This session recording may have been removed or is unavailable."
            action={
              <Link to="/learning/live">
                <Button variant="primary">Return to Live</Button>
              </Link>
            }
          />
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex flex-wrap items-center gap-gutter-xs">
                  <Badge variant="neutral">Replay</Badge>
                  {session.isMentorModerated && <Badge variant="success">Mentor moderated</Badge>}
                </div>
                <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {session.title}
                </h1>
                <div className="flex flex-wrap items-center gap-gutter-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="inline-flex items-center gap-gutter-xs">
                    <Avatar
                      src={session.host.avatarUrl}
                      name={session.host.displayName}
                      size="sm"
                    />
                    <span>{session.host.displayName}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{session.roomLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatSessionDate(session.scheduledAt)}</span>
                </div>
              </div>
            </div>

            {session.recordingUrl ? (
              <Card surface="low" padding="md" className="flex flex-col gap-gutter-sm">
                <ReplayPlayer
                  src={session.recordingUrl}
                  poster={session.thumbnailUrl}
                  title={session.title}
                />
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Use pause, back 10 seconds, forward 10 seconds, or drag the timeline to review
                  any moment of the session.
                </p>
              </Card>
            ) : (
              <EmptyState
                icon="video_library"
                title="No recording for this session yet"
                description="The host has not attached a recording to this session. Check back after the replay finishes processing."
                action={
                  <Link to="/learning/live">
                    <Button variant="secondary">Browse other replays</Button>
                  </Link>
                }
              />
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
