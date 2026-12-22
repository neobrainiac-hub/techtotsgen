import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  MaterialIcon,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { executeWithRollback } from '../../../lib/optimistic';
import {
  fetchCommunitiesDirectory,
  toggleJoinCommunity,
} from '../../../services/communitiesService';
import { fetchProjectsHub } from '../../../services/projectsService';
import { formatAuthError } from '../../../services/authService';
import { fetchTrendingTopics } from '../../../services/socialService';
import type { CommunitySummary, ProjectSummary, TrendingTopic } from '../../../types/domain';

const SECTION_LINKS = [
  { to: '/explore/people', label: 'People', icon: 'group' },
  { to: '/explore/communities', label: 'Communities', icon: 'diversity_3' },
  { to: '/explore/projects', label: 'Projects', icon: 'handyman' },
  { to: '/explore/resources', label: 'Resources', icon: 'library_books' },
  { to: '/explore/trending', label: 'Trending', icon: 'trending_up' },
];

const PREVIEW_LIMIT = 4;

export function ExploreHubPage() {
  const { user, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [searchValue, setSearchValue] = useState('');
  const [topics, setTopics] = useState<TrendingTopic[]>([]);
  const [communities, setCommunities] = useState<CommunitySummary[]>([]);
  const [memberships, setMemberships] = useState<
    Record<string, CommunitySummary['viewerMembershipStatus']>
  >({});
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHub = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [topicsRes, communitiesRes, projectsRes] = await Promise.all([
        fetchTrendingTopics(),
        fetchCommunitiesDirectory(user?.id ?? null),
        fetchProjectsHub(user?.id ?? null),
      ]);
      setTopics(topicsRes);
      setCommunities(communitiesRes.communities.slice(0, PREVIEW_LIMIT));
      const nextMemberships: Record<string, CommunitySummary['viewerMembershipStatus']> = {};
      for (const community of communitiesRes.communities) {
        nextMemberships[community.id] = community.viewerMembershipStatus;
      }
      setMemberships(nextMemberships);
      setProjects(projectsRes.projects.slice(0, PREVIEW_LIMIT));
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadHub();
  }, [loadHub]);

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchValue.trim();
    navigate(trimmed ? `/explore/search?q=${encodeURIComponent(trimmed)}` : '/explore/people');
  };

  const handleToggleJoin = async (community: CommunitySummary) => {
    const prevMemberships = memberships;
    const currentStatus = prevMemberships[community.id] ?? community.viewerMembershipStatus;
    const nextStatus: CommunitySummary['viewerMembershipStatus'] =
      currentStatus === 'active' ? 'none' : 'active';

    setError(null);
    await executeWithRollback({
      snapshot: prevMemberships,
      optimisticValue: { ...prevMemberships, [community.id]: nextStatus },
      applyState: setMemberships,
      commit: async () => {
        if (isConfigured && user) {
          await toggleJoinCommunity(community.id, user.id, currentStatus);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
    });
  };

  return (
    <AppShell title="Explore">
      <div className="flex flex-col gap-gutter-lg">
        <section className="flex flex-col gap-gutter-sm">
          <h1 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            Explore TechTotsGen
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
            Find people to learn with, communities to join, projects to build on, and the
            conversations trending across the community right now.
          </p>
        </section>

        <nav
          aria-label="Explore sections"
          className="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar pb-1"
        >
          {SECTION_LINKS.map((section) => (
            <Link
              key={section.to}
              to={section.to}
              className="shrink-0 inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-lg bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary font-label text-label-lg text-light-on-surface dark:text-dark-on-surface transition-colors"
            >
              <MaterialIcon
                name={section.icon}
                size="sm"
                className="text-light-primary dark:text-dark-primary"
              />
              {section.label}
            </Link>
          ))}
        </nav>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-gutter-sm max-w-xl">
          <Input
            type="search"
            icon="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search people by name or @username..."
            aria-label="Search people across TechTotsGen"
          />
          <Button type="submit" variant="secondary" size="md">
            Search
          </Button>
        </form>

        {error && (
          <ErrorBanner title="Explore content unavailable" message={error} onRetry={loadHub} />
        )}

        {loading ? (
          <LoadingSkeleton rows={6} />
        ) : (
          <>
            <Card surface="low" padding="lg" className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Trending topics
                </h2>
                <Link
                  to="/explore/trending"
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline inline-flex items-center gap-1"
                >
                  View all
                  <MaterialIcon name="arrow_forward" size="sm" />
                </Link>
              </div>
              {topics.length === 0 ? (
                <EmptyState
                  icon="tag"
                  title="No trending topics yet"
                  description="Topics appear here as the community posts and uses hashtags."
                />
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {topics.map((topic) => (
                    <Link
                      key={topic.tag}
                      to={`/home?tag=${encodeURIComponent(topic.tag)}`}
                      className="px-2.5 py-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary font-label text-label-md text-light-on-surface dark:text-dark-on-surface transition-colors"
                    >
                      #{topic.tag}
                      <span className="ml-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {topic.postsCount}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <Card surface="low" padding="lg" className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Communities to join
                </h2>
                <Link
                  to="/explore/communities"
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline inline-flex items-center gap-1"
                >
                  View all
                  <MaterialIcon name="arrow_forward" size="sm" />
                </Link>
              </div>
              {communities.length === 0 ? (
                <EmptyState
                  icon="diversity_3"
                  title="No communities yet"
                  description="Communities will appear here once they are created."
                />
              ) : (
                <ul className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {communities.map((community) => {
                    const status = memberships[community.id] ?? community.viewerMembershipStatus;
                    const joined = status === 'active';
                    return (
                      <li
                        key={community.id}
                        className="flex items-center justify-between gap-gutter-sm py-2.5 first:pt-0 last:pb-0"
                      >
                        <Link to="/explore/communities" className="min-w-0 flex-1 group">
                          <span className="block font-label text-label-lg text-light-on-surface dark:text-dark-on-surface group-hover:underline truncate">
                            {community.name}
                          </span>
                          <span className="block font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            {community.description}
                          </span>
                          <span className="block font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {community.membersCount.toLocaleString()} members
                          </span>
                        </Link>
                        <Button
                          type="button"
                          variant={joined ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => handleToggleJoin(community)}
                        >
                          {joined ? 'Joined' : 'Join'}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            <Card surface="low" padding="lg" className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Projects to explore
                </h2>
                <Link
                  to="/explore/projects"
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline inline-flex items-center gap-1"
                >
                  View all
                  <MaterialIcon name="arrow_forward" size="sm" />
                </Link>
              </div>
              {projects.length === 0 ? (
                <EmptyState
                  icon="handyman"
                  title="No projects yet"
                  description="Team projects will appear here as builders publish them."
                />
              ) : (
                <ul className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {projects.map((project) => (
                    <li key={project.id} className="py-2.5 first:pt-0 last:pb-0">
                      <Link to={`/explore/projects/${project.id}`} className="group flex flex-col">
                        <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface group-hover:underline truncate">
                          {project.title}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                          {project.summary}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Led by {project.owner.displayName} &middot; {project.membersCount}{' '}
                          {project.membersCount === 1 ? 'member' : 'members'}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
