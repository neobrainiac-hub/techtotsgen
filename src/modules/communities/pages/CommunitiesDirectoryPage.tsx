import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  fetchCommunitiesDirectory,
  toggleJoinCommunity,
} from '../../../services/communitiesService';
import type { CommunitySummary } from '../../../types/domain';
import { CreateCommunityModal } from '../components/CreateCommunityModal';

function CommunityCard({
  community,
  onToggleJoin,
}: {
  community: CommunitySummary;
  onToggleJoin: (c: CommunitySummary) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const isJoined = community.viewerMembershipStatus === 'active';
  const canManage =
    community.viewerRole === 'owner' || community.viewerRole === 'moderator';

  return (
    <Card surface="low" padding="lg" className="h-full flex flex-col gap-gutter-md">
      {community.coverUrl && !imgFailed ? (
        <img
          src={community.coverUrl}
          alt={community.name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full aspect-video object-cover rounded-lg border border-light-outline-variant dark:border-dark-outline-variant"
        />
      ) : (
        <div className="w-full aspect-video rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center">
          <MaterialIcon name="groups" size="xl" className="text-light-primary dark:text-dark-primary" />
        </div>
      )}

      <div className="flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span
            className={`font-label text-label-md ${
              isJoined
                ? 'text-light-success dark:text-dark-success'
                : 'text-light-primary dark:text-dark-primary'
            }`}
          >
            {isJoined ? 'Joined' : community.youthSafeOnly ? 'Moderated club' : 'Open club'}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {community.membersCount.toLocaleString()} members
          </span>
        </div>

        <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
          {community.name}
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {community.description}
        </p>
      </div>

      <footer className="mt-auto pt-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
        {isJoined ? (
          <Link
            to={`/explore/communities/${community.slug}`}
            className="min-h-[40px] inline-flex items-center justify-center px-gutter-md py-2 rounded-lg bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:border-light-outline dark:hover:border-dark-outline hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap shadow-xs"
          >
            Open space
          </Link>
        ) : (
          <Button type="button" variant="primary" size="md" onClick={() => onToggleJoin(community)}>
            Join community
          </Button>
        )}

        <div className="flex items-center gap-gutter-sm">
          {canManage ? (
            <Link
              to={`/explore/communities/${community.slug}/manage`}
              className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline"
            >
              Manage
            </Link>
          ) : (
            <Link
              to={`/explore/communities/${community.slug}`}
              className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline"
            >
              Preview
            </Link>
          )}
        </div>
      </footer>
    </Card>
  );
}

export function CommunitiesDirectoryPage() {
  const navigate = useNavigate();
  const { user, isConfigured } = useAuth();
  const [communities, setCommunities] = useState<CommunitySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCommunitiesDirectory(user?.id ?? null);
      setCommunities(res.communities);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const handleOpenCreate = () => {
    if (isConfigured && !user) {
      navigate('/auth/signin?next=/communities');
      return;
    }
    setCreateOpen(true);
  };

  const handleToggleJoin = async (target: CommunitySummary) => {
    if (isConfigured && !user) {
      navigate(`/auth/signin?next=/communities`);
      return;
    }

    const nextStatus = target.viewerMembershipStatus === 'active' ? 'none' : 'active';
    setCommunities((prev) =>
      prev.map((c) =>
        c.id === target.id
          ? {
              ...c,
              viewerMembershipStatus: nextStatus,
              membersCount: Math.max(1, c.membersCount + (nextStatus === 'active' ? 1 : -1)),
            }
          : c,
      ),
    );

    if (isConfigured && user) {
      try {
        await toggleJoinCommunity(target.id, user.id, target.viewerMembershipStatus);
      } catch (err) {
        setError(formatAuthError(err));
        void loadDirectory();
      }
    }
  };

  return (
    <AppShell
      title="Communities"
      primaryAction={
        <Button type="button" variant="primary" size="sm" onClick={handleOpenCreate}>
          <MaterialIcon name="add" size="md" />
          <span className="hidden sm:inline">Create community</span>
          <span className="sm:hidden">Create</span>
        </Button>
      }
    >
      <div className="flex flex-col gap-gutter-lg">
        {error && <ErrorBanner title="Could not load communities" message={error} onRetry={loadDirectory} />}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
            <LoadingSkeleton rows={5} />
            <LoadingSkeleton rows={5} />
            <LoadingSkeleton rows={5} />
          </div>
        ) : communities.length === 0 ? (
          <EmptyState
            icon="groups"
            title="No communities yet"
            description="Launch the first moderated topic club for learners, creators, and mentors."
            action={
              <Button type="button" variant="primary" onClick={handleOpenCreate}>
                Create community
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {communities.map((comm) => (
              <CommunityCard key={comm.id} community={comm} onToggleJoin={handleToggleJoin} />
            ))}
          </div>
        )}
      </div>

      <CreateCommunityModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => setCommunities((prev) => [created, ...prev])}
      />
    </AppShell>
  );
}
