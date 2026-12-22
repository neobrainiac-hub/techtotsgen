import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Button,
  Card,
  LoadingSkeleton,
  MaterialIcon,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { fetchBiblePlans } from '../../../services/bibleService';
import { fetchCommunitiesDirectory } from '../../../services/communitiesService';
import { searchDiscoverEcosystem } from '../../../services/discoverService';
import { fetchLiveSessions } from '../../../services/liveService';
import { fetchWatchCatalog } from '../../../services/watchService';
import type {
  BibleReadingPlan,
  CommunitySummary,
  LiveSessionItem,
  SuggestedCreator,
  VideoItem,
} from '../../../types/domain';

type PrimaryRoleLabel = 'Learner' | 'Creator' | 'Mentor';

interface DashboardData {
  plan: BibleReadingPlan | null;
  savedLesson: VideoItem | null;
  sessions: LiveSessionItem[];
  communities: CommunitySummary[];
  people: SuggestedCreator[];
}

const EMPTY_DASHBOARD: DashboardData = {
  plan: null,
  savedLesson: null,
  sessions: [],
  communities: [],
  people: [],
};

const ROLE_LABELS: Record<string, PrimaryRoleLabel> = {
  learner: 'Learner',
  creator: 'Creator',
  mentor: 'Mentor',
};

const ROLE_CONTEXT: Record<PrimaryRoleLabel, string> = {
  Learner: 'Your plans, classes, and community feed are ready below.',
  Creator: 'Share a build update or pick up a class — your feed is below.',
  Mentor: 'Guide your learners — live classes and community posts are below.',
};

function formatSessionWhen(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Scheduled';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function pickResumePlan(plans: BibleReadingPlan[]): BibleReadingPlan | null {
  const inProgress = plans
    .filter(
      (plan) =>
        plan.progress !== null && (plan.progress?.completedDays.length ?? 0) < plan.totalDays,
    )
    .sort((a, b) => {
      const aTime = new Date(a.progress?.updatedAt ?? 0).getTime();
      const bTime = new Date(b.progress?.updatedAt ?? 0).getTime();
      return bTime - aTime;
    });
  return inProgress[0] ?? null;
}

function pickSavedLesson(videos: VideoItem[]): VideoItem | null {
  const saved = videos
    .filter((video) => video.viewerHasSaved)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return saved[0] ?? null;
}

function pickUpcomingSessions(sessions: LiveSessionItem[]): LiveSessionItem[] {
  return sessions
    .filter((session) => session.status !== 'ended')
    .sort((a, b) => {
      if (a.status === 'live' && b.status !== 'live') return -1;
      if (b.status === 'live' && a.status !== 'live') return 1;
      return new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
    })
    .slice(0, 2);
}

function pickJoinedCommunities(communities: CommunitySummary[]): CommunitySummary[] {
  return communities
    .filter((community) => community.viewerMembershipStatus !== 'none')
    .slice(0, 3);
}

async function loadDashboardData(viewerId: string): Promise<DashboardData> {
  const [plansRes, watchRes, liveRes, communitiesRes, discoverRes] = await Promise.allSettled([
    fetchBiblePlans(viewerId),
    fetchWatchCatalog(viewerId),
    fetchLiveSessions(viewerId),
    fetchCommunitiesDirectory(viewerId),
    searchDiscoverEcosystem({ query: '', category: 'all', viewerId }),
  ]);

  return {
    plan:
      plansRes.status === 'fulfilled' ? pickResumePlan(plansRes.value) : null,
    savedLesson:
      watchRes.status === 'fulfilled' ? pickSavedLesson(watchRes.value.videos) : null,
    sessions:
      liveRes.status === 'fulfilled' ? pickUpcomingSessions(liveRes.value.sessions) : [],
    communities:
      communitiesRes.status === 'fulfilled'
        ? pickJoinedCommunities(communitiesRes.value.communities)
        : [],
    people: discoverRes.status === 'fulfilled' ? discoverRes.value.people.slice(0, 3) : [],
  };
}

interface DashboardBlockProps {
  icon: string;
  title: string;
  linkTo?: string;
  linkLabel?: string;
  children: ReactNode;
}

function DashboardBlock({ icon, title, linkTo, linkLabel, children }: DashboardBlockProps) {
  return (
    <div className="flex min-w-0 flex-col gap-gutter-xs">
      <div className="flex items-center justify-between gap-gutter-xs">
        <div className="flex items-center gap-gutter-xs min-w-0">
          <MaterialIcon
            name={icon}
            size="sm"
            className="text-light-primary dark:text-dark-primary shrink-0"
          />
          <h3 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
            {title}
          </h3>
        </div>
        {linkTo && (
          <Link
            to={linkTo}
            className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline shrink-0"
          >
            {linkLabel ?? 'View all'}
          </Link>
        )}
      </div>
      {children}
    </div>
  );
}

function EmptyLine({ children }: { children: ReactNode }) {
  return (
    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
      {children}
    </p>
  );
}

export function HomeDashboard() {
  const { user, profile } = useAuth();
  const viewerId = user?.id ?? null;

  const [data, setData] = useState<DashboardData>(EMPTY_DASHBOARD);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!viewerId) {
      setData(EMPTY_DASHBOARD);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void loadDashboardData(viewerId)
      .then((next) => {
        if (!cancelled) setData(next);
      })
      .catch(() => {
        if (!cancelled) setData(EMPTY_DASHBOARD);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [viewerId]);

  const displayName = profile?.displayName ?? 'friend';
  const roleLabel = profile ? ROLE_LABELS[profile.primaryRole] ?? 'Learner' : null;

  const resumePath = data.plan
    ? '/learning/reading/plans'
    : data.savedLesson
      ? `/learning/courses/${data.savedLesson.id}`
      : null;
  const hasResumeData = Boolean(data.plan || data.savedLesson);

  // Guest degradation: a single quiet band instead of a broken or blank dashboard.
  if (!viewerId) {
    return (
      <Card surface="lowest" padding="md" className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-col gap-0.5 min-w-0">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Welcome to TechTotsGen
          </h2>
          <EmptyLine>
            Sign in to see your learning progress, classes, and communities here.
          </EmptyLine>
        </div>
        <Link to="/auth/signin">
          <Button variant="secondary" size="sm">
            Sign in
          </Button>
        </Link>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card surface="lowest" padding="md" aria-busy="true">
        <LoadingSkeleton rows={3} />
      </Card>
    );
  }

  return (
    <Card surface="lowest" padding="md" className="flex flex-col gap-gutter-md">
      {/* Welcome band */}
      <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-1 min-w-0">
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            Welcome back, {displayName}
          </h2>
          <div className="flex flex-wrap items-center gap-gutter-sm min-w-0">
            {roleLabel && <Badge variant="neutral">{roleLabel}</Badge>}
            <EmptyLine>{roleLabel ? ROLE_CONTEXT[roleLabel] : 'Your feed is ready below.'}</EmptyLine>
          </div>
        </div>
        {hasResumeData && resumePath && (
          <Link to={resumePath} className="shrink-0">
            <Button variant="secondary" size="sm">
              <MaterialIcon name="play_arrow" size="sm" />
              Continue learning
            </Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2 xl:grid-cols-3 border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-md">
        {/* Continue learning */}
        <DashboardBlock icon="menu_book" title="Continue learning" linkTo="/learning/reading/plans">
          {!data.plan && !data.savedLesson ? (
            <EmptyLine>Nothing in progress yet — start a plan or save a lesson to pick it up here.</EmptyLine>
          ) : (
            <div className="flex flex-col gap-1">
              {data.plan && (
                <Link
                  to="/learning/reading/plans"
                  className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary truncate"
                >
                  {`Day ${data.plan.progress?.currentDay ?? 1} of ${data.plan.totalDays} · ${data.plan.title}`}
                </Link>
              )}
              {data.savedLesson && (
                <Link
                  to={`/learning/courses/${data.savedLesson.id}`}
                  className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary truncate"
                >
                  {`${data.savedLesson.title} · ${data.savedLesson.creator.displayName}`}
                </Link>
              )}
            </div>
          )}
        </DashboardBlock>

        {/* Upcoming classes & live sessions */}
        <DashboardBlock icon="live_tv" title="Upcoming & live" linkTo="/learning/live">
          {data.sessions.length === 0 ? (
            <EmptyLine>No upcoming classes or live sessions scheduled.</EmptyLine>
          ) : (
            <div className="flex flex-col gap-1">
              {data.sessions.map((session) => (
                <Link
                  key={session.id}
                  to="/learning/live"
                  className="flex items-center justify-between gap-gutter-xs min-w-0 group"
                >
                  <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary truncate">
                    {session.title}
                  </span>
                  {session.status === 'live' ? (
                    <Badge variant="success">Live</Badge>
                  ) : (
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                      {formatSessionWhen(session.scheduledAt)}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </DashboardBlock>

        {/* Community activity */}
        <DashboardBlock icon="groups" title="Your communities" linkTo="/explore/communities">
          {data.communities.length === 0 ? (
            <EmptyLine>Join a community to see its activity here.</EmptyLine>
          ) : (
            <div className="flex flex-col gap-1">
              {data.communities.map((community) => (
                <Link
                  key={community.id}
                  to="/explore/communities"
                  className="flex items-center justify-between gap-gutter-xs min-w-0 group"
                >
                  <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary truncate">
                    {community.name}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                    {`${community.membersCount} members`}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </DashboardBlock>

        {/* Recommended people & communities */}
        <DashboardBlock icon="person_search" title="Recommended for you" linkTo="/explore/people">
          {data.people.length === 0 ? (
            <EmptyLine>No suggestions yet — explore people and communities to get recommendations.</EmptyLine>
          ) : (
            <div className="flex flex-col gap-gutter-xs">
              {data.people.map((person) => (
                <Link
                  key={person.id}
                  to="/explore/people"
                  className="flex items-center gap-gutter-xs min-w-0 group"
                >
                  <Avatar src={person.avatarUrl} name={person.displayName} size="sm" />
                  <span className="min-w-0">
                    <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary block truncate">
                      {person.displayName}
                    </span>
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant block truncate">
                      {person.subtitle}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </DashboardBlock>

        {/* Announcements (moved from the HomeFeedPage right rail) */}
        <DashboardBlock icon="campaign" title="Announcements">
          <Link
            to="/learning/events"
            className="p-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1 hover:border-light-primary dark:hover:border-dark-primary transition-colors"
          >
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              Winter Curiosity Showcase
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Submit your team project before Dec 16 to present on the Live Main Stage.
            </span>
          </Link>
        </DashboardBlock>
      </div>
    </Card>
  );
}
