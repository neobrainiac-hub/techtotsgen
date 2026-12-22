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
  SuccessBanner,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  fetchCommunityBySlug,
  fetchCommunityManagementData,
  moderateCommunityPost,
  updateCommunitySettings,
  updateMemberRoleOrStatus,
} from '../../../services/communitiesService';
import type {
  CommunityMember,
  CommunitySummary,
  ModerationQueueItem,
} from '../../../types/domain';

export function CommunityManagementPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, isConfigured } = useAuth();

  const [community, setCommunity] = useState<CommunitySummary | null>(null);
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [queue, setQueue] = useState<ModerationQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadManagement = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const commRes = await fetchCommunityBySlug(slug, user?.id ?? null);
      setCommunity(commRes.community);
      if (commRes.community) {
        const mgmt = await fetchCommunityManagementData(commRes.community.id);
        setMembers(mgmt.members);
        setQueue(mgmt.queue);
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [slug, user?.id]);

  useEffect(() => {
    void loadManagement();
  }, [loadManagement]);

  const isOwner = isConfigured
    ? community?.viewerRole === 'owner' || Boolean(user?.id && community?.createdBy === user.id)
    : community?.viewerRole !== 'moderator';
  const canManage =
    !isConfigured ||
    community?.viewerRole === 'owner' ||
    community?.viewerRole === 'moderator' ||
    Boolean(user?.id && community?.createdBy === user.id);

  const handleRoleToggle = async (member: CommunityMember) => {
    if (!community || member.role === 'owner' || !isOwner) return;
    const nextRole = member.role === 'moderator' ? 'member' : 'moderator';
    setMembers((prev) =>
      prev.map((m) => (m.userId === member.userId ? { ...m, role: nextRole } : m)),
    );
    if (isConfigured) {
      try {
        await updateMemberRoleOrStatus(community.id, member.userId, { role: nextRole });
      } catch (err) {
        setError(formatAuthError(err));
        void loadManagement();
      }
    }
  };

  const handleQueueDecision = async (item: ModerationQueueItem, action: 'approve' | 'remove') => {
    if (!canManage) return;
    setQueue((prev) => prev.filter((q) => q.id !== item.id));
    setStatusMessage(
      action === 'approve'
        ? 'Post approved and published to the community feed.'
        : 'Post removed and author notified.',
    );

    if (isConfigured && user) {
      try {
        await moderateCommunityPost(item.targetId, user.id, action);
      } catch (err) {
        setError(formatAuthError(err));
        void loadManagement();
      }
    }
  };

  const handleSettingChange = async (
    key: 'youthSafeOnly' | 'requirePostApproval' | 'isPrivate',
    nextVal: boolean,
  ) => {
    if (!community || !canManage) return;
    const isModeratorAllowed = key === 'youthSafeOnly' || key === 'requirePostApproval';
    if (!isOwner && !isModeratorAllowed) {
      setError('Only the community owner can change community privacy or identity settings.');
      return;
    }
    setCommunity((prev) => (prev ? { ...prev, [key]: nextVal } : prev));
    if (isConfigured) {
      try {
        await updateCommunitySettings(
          community.id,
          { [key]: nextVal },
          isOwner ? 'owner' : community.viewerRole,
        );
      } catch (err) {
        setError(formatAuthError(err));
        void loadManagement();
      }
    }
  };

  return (
    <AppShell title="Community management">
      <div className="max-w-5xl flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-sm">
          <Link
            to={community ? `/explore/communities/${community.slug}` : '/explore/communities'}
            className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <MaterialIcon name="arrow_back" size="md" />
            <span>Back to {community?.name || 'Communities'}</span>
          </Link>
        </div>

        {error && <ErrorBanner title="Management update failed" message={error} />}

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : !community ? (
          <EmptyState
            icon="tune"
            title="Community not found"
            description="Return to the directory to select a community."
            action={
              <Link to="/explore/communities">
                <Button variant="primary">Browse communities</Button>
              </Link>
            }
          />
        ) : !canManage ? (
          <EmptyState
            icon="lock"
            title="Moderator access required"
            description="Only the community owner and appointed moderators can manage members and moderation settings."
            action={
              <Link to={`/explore/communities/${community.slug}`}>
                <Button variant="primary">Return to community</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
            {/* Member Directory */}
            <Card surface="low" padding="lg" className="lg:col-span-7 flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Member directory
                </h2>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {members.length} listed
                </span>
              </div>

              <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {members.map((member) => (
                  <div
                    key={member.userId}
                    className="py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm"
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <Avatar
                        src={member.profile.avatarUrl}
                        name={member.profile.displayName}
                        size="md"
                      />
                      <div className="min-w-0">
                        <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface block truncate">
                          {member.profile.displayName}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate block">
                          @{member.profile.username}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-gutter-sm shrink-0">
                      {member.role === 'owner' ? (
                        <Badge variant="numeric">Admin</Badge>
                      ) : member.role === 'moderator' ? (
                        <Badge variant="success">Moderator</Badge>
                      ) : (
                        <Badge variant="neutral">Member</Badge>
                      )}

                      {isOwner && member.role !== 'owner' && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRoleToggle(member)}
                        >
                          {member.role === 'moderator' ? 'Set member' : 'Make mod'}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Moderation Queue & Community Settings */}
            <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
              <Card surface="low" padding="lg" className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Moderation queue
                  </h2>
                  <Badge variant={queue.length > 0 ? 'warning' : 'success'}>
                    {queue.length} {queue.length === 1 ? 'item' : 'items'}
                  </Badge>
                </div>

                {statusMessage && <SuccessBanner title="Updated" message={statusMessage} />}

                {queue.length === 0 ? (
                  <p className="font-body text-body-sm text-light-success dark:text-dark-success">
                    Queue clear. All posts reviewed.
                  </p>
                ) : (
                  queue.map((item) => (
                    <div
                      key={item.id}
                      className="p-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm"
                    >
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {item.summary}
                      </span>
                      <div className="flex gap-gutter-sm">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => handleQueueDecision(item, 'approve')}
                        >
                          Approve
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => handleQueueDecision(item, 'remove')}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </Card>

              <Card surface="low" padding="lg" className="flex flex-col gap-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Community settings
                </h2>

                <label className="min-h-[44px] flex items-center justify-between gap-gutter-sm cursor-pointer">
                  <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                    Youth-safe link filtering
                  </span>
                  <input
                    type="checkbox"
                    checked={community.youthSafeOnly}
                    onChange={(e) => handleSettingChange('youthSafeOnly', e.target.checked)}
                    className="w-4 h-4 shrink-0 rounded border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary-container"
                  />
                </label>

                <label className="min-h-[44px] flex items-center justify-between gap-gutter-sm cursor-pointer">
                  <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                    Require mentor approval to post
                  </span>
                  <input
                    type="checkbox"
                    checked={community.requirePostApproval}
                    onChange={(e) =>
                      handleSettingChange('requirePostApproval', e.target.checked)
                    }
                    className="w-4 h-4 shrink-0 rounded border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary-container"
                  />
                </label>

                <label
                  className={`min-h-[44px] flex items-center justify-between gap-gutter-sm ${
                    isOwner ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                  }`}
                >
                  <div className="flex flex-col">
                    <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                      Private invite-only club
                    </span>
                    {!isOwner && (
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Owner-only setting
                      </span>
                    )}
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isOwner}
                    checked={community.isPrivate}
                    onChange={(e) => handleSettingChange('isPrivate', e.target.checked)}
                    className="w-4 h-4 shrink-0 rounded border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary-container disabled:opacity-50"
                  />
                </label>
                {!isOwner && (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Privacy, slug, name, description, category, and cover settings are restricted to the community owner.
                  </p>
                )}
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
