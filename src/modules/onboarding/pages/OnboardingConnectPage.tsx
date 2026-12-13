import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar, Button, ErrorBanner, MaterialIcon } from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  completeOnboardingWorkflow,
  fetchSuggestedConnections,
  PREVIEW_SUGGESTED_COMMUNITIES,
  PREVIEW_SUGGESTED_CREATORS,
} from '../../../services/onboardingService';
import type { SuggestedCommunity, SuggestedCreator } from '../../../types/domain';
import { OnboardingShell } from '../components/OnboardingShell';

export function OnboardingConnectPage() {
  const navigate = useNavigate();
  const { isConfigured, user, profile, refreshProfile } = useAuth();

  const [creators, setCreators] = useState<SuggestedCreator[]>(
    isConfigured ? [] : PREVIEW_SUGGESTED_CREATORS,
  );
  const [communities, setCommunities] = useState<SuggestedCommunity[]>(
    isConfigured ? [] : PREVIEW_SUGGESTED_COMMUNITIES,
  );
  const [loadingSuggestions, setLoadingSuggestions] = useState<boolean>(isConfigured);
  const [followedIds, setFollowedIds] = useState<string[]>(
    isConfigured ? [] : [PREVIEW_SUGGESTED_CREATORS[0].id],
  );
  const [joinedIds, setJoinedIds] = useState<string[]>(
    isConfigured ? [] : [PREVIEW_SUGGESTED_COMMUNITIES[0].id],
  );
  const [liveAlerts, setLiveAlerts] = useState(true);
  const [replyAlerts, setReplyAlerts] = useState(true);
  const [digestAlerts, setDigestAlerts] = useState(false);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isConfigured || !user) {
      setLoadingSuggestions(false);
      return;
    }
    let active = true;
    fetchSuggestedConnections(user.id)
      .then((res) => {
        if (!active) return;
        setCreators(res.creators);
        setCommunities(res.communities);
        if (res.creators[0]) setFollowedIds([res.creators[0].id]);
        if (res.communities[0]) setJoinedIds([res.communities[0].id]);
      })
      .finally(() => {
        if (active) setLoadingSuggestions(false);
      });

    return () => {
      active = false;
    };
  }, [isConfigured, user]);

  const toggleFollow = (id: string) => {
    setFollowedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleJoin = (id: string) => {
    setJoinedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleFinishSetup = async () => {
    setError(null);
    if (!isConfigured || !user) {
      setCompleted(true);
      return;
    }

    setSaving(true);
    try {
      await completeOnboardingWorkflow(user.id, {
        followedCreatorIds: followedIds.filter((id) =>
          creators.some((c) => c.id === id && c.isLiveRecord),
        ),
        joinedCommunityIds: joinedIds.filter((id) =>
          communities.some((c) => c.id === id && c.isLiveRecord),
        ),
        notificationSettings: {
          live: liveAlerts,
          replies: replyAlerts,
          mentions: replyAlerts,
          events: true,
          digest: digestAlerts,
        },
      });
      await refreshProfile();
      setCompleted(true);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSaving(false);
    }
  };

  const firstName = profile?.firstName || 'Explorer';
  const safeguardText = profile?.isMinor
    ? 'Youth Safeguard Mode active'
    : 'Personalized safety & privacy defaults';

  if (completed) {
    return (
      <OnboardingShell step={4}>
        <div className="w-full max-w-md p-gutter-md sm:p-gutter-xl rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-start gap-gutter-md">
          <div className="w-12 h-12 rounded-lg bg-light-success-container dark:bg-dark-success-container flex items-center justify-center text-light-on-success-container dark:text-dark-on-success-container">
            <MaterialIcon name="celebration" size="xl" />
          </div>
          <h1 className="font-headline text-headline-md">You&apos;re all set, {firstName}!</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Your TechTotsGen ecosystem is personalized with {safeguardText}, your chosen learning topics, and your
            notification preferences.
          </p>
          <Button variant="primary" className="w-full" onClick={() => navigate('/home', { replace: true })}>
            Enter TechTotsGen Home
          </Button>
        </div>
      </OnboardingShell>
    );
  }

  return (
    <OnboardingShell step={4}>
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        {/* Suggested Creators & Mentors */}
        <section className="lg:col-span-6 p-gutter-md sm:p-gutter-lg rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-0.5">
            <h1 className="font-title text-title-lg">Suggested creators &amp; mentors</h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Follow people sharing projects in your topics.
            </p>
          </div>

          {loadingSuggestions ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-md">
              Loading creators and mentors...
            </p>
          ) : creators.length === 0 ? (
            <div className="p-gutter-md rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No onboarded creators or mentors exist in your database yet. You can discover and follow members anytime
              from Discover after completing setup.
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {creators.map((creator) => {
                const isFollowing = followedIds.includes(creator.id);
                return (
                  <div key={creator.id} className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <Avatar src={creator.avatarUrl} name={creator.displayName} size="md" />
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-lg truncate">{creator.displayName}</span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {creator.subtitle}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant={isFollowing ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => toggleFollow(creator.id)}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Suggested Communities & Notification Preferences */}
        <section className="lg:col-span-6 p-gutter-md sm:p-gutter-lg rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-title text-title-lg">Communities &amp; notifications</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Join a starter club and choose what alerts you receive.
            </p>
          </div>

          {loadingSuggestions ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Loading starter communities...
            </p>
          ) : communities.length === 0 ? (
            <div className="p-gutter-md rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No public starter communities have been created yet. You can create or join communities from the
              Communities hub.
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {communities.map((comm) => {
                const isJoined = joinedIds.includes(comm.id);
                return (
                  <div
                    key={comm.id}
                    className="p-gutter-sm rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-label-lg truncate">{comm.name}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {comm.subtitle}
                      </span>
                    </div>
                    <Button
                      variant={isJoined ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => toggleJoin(comm.id)}
                    >
                      {isJoined ? 'Joined' : 'Join'}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Notification preferences</span>
            <label className="min-h-[44px] flex items-center justify-between gap-gutter-sm cursor-pointer">
              <span className="font-body text-body-md">Live classroom reminders</span>
              <input
                type="checkbox"
                checked={liveAlerts}
                onChange={(e) => setLiveAlerts(e.target.checked)}
                className="w-4 h-4 shrink-0 rounded border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary-container"
              />
            </label>
            <label className="min-h-[44px] flex items-center justify-between gap-gutter-sm cursor-pointer">
              <span className="font-body text-body-md">Project replies &amp; mentions</span>
              <input
                type="checkbox"
                checked={replyAlerts}
                onChange={(e) => setReplyAlerts(e.target.checked)}
                className="w-4 h-4 shrink-0 rounded border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary-container"
              />
            </label>
            <label className="min-h-[44px] flex items-center justify-between gap-gutter-sm cursor-pointer">
              <span className="font-body text-body-md">Weekly curiosity digest</span>
              <input
                type="checkbox"
                checked={digestAlerts}
                onChange={(e) => setDigestAlerts(e.target.checked)}
                className="w-4 h-4 shrink-0 rounded border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary-container"
              />
            </label>
          </div>

          {error && <ErrorBanner message={error} />}

          <div className="flex items-center justify-between pt-gutter-md mt-auto border-t border-light-outline-variant dark:border-dark-outline-variant">
            <Link
              to="/onboarding/preferences"
              className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface inline-flex items-center gap-1"
            >
              <MaterialIcon name="arrow_back" size="md" />
              <span>Back</span>
            </Link>
            <Button variant="primary" disabled={saving} onClick={() => void handleFinishSetup()}>
              <span>{saving ? 'Completing...' : 'Finish setup'}</span>
              <MaterialIcon name="check" size="md" />
            </Button>
          </div>
        </section>
      </div>
    </OnboardingShell>
  );
}
