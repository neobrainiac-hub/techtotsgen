import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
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
import { formatAuthError } from '../../../services/authService';
import {
  searchDiscoverEcosystem,
  toggleFollowUser,
  type DiscoverCategory,
} from '../../../services/discoverService';
import { PeopleSearchResults } from '../components/PeopleSearchResults';
import type { DiscoverCardItem, SuggestedCreator, TrendingTopic } from '../../../types/domain';

const CATEGORIES: Array<{ id: DiscoverCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'stem', label: 'STEM & Robotics' },
  { id: 'design', label: 'Design & Media' },
  { id: 'coding', label: 'Coding' },
  { id: 'faith', label: 'Faith & Study' },
];

function DiscoverCard({ item }: { item: DiscoverCardItem }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <Card surface="low" padding="md" className="h-full flex flex-col gap-gutter-sm">
      {item.imageUrl && !imgFailed ? (
        <img
          src={item.imageUrl}
          alt={item.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full aspect-video object-cover rounded-lg border border-light-outline-variant dark:border-dark-outline-variant"
        />
      ) : (
        <div className="w-full aspect-video rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center">
          <MaterialIcon name="explore" size="xl" className="text-light-primary dark:text-dark-primary" />
        </div>
      )}

      <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
        {item.kind}
      </span>
      <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
        {item.title}
      </h3>
      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {item.summary}
      </p>
      <Link
        to={item.actionPath}
        className="mt-auto pt-gutter-xs font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline inline-flex items-center gap-1"
      >
        <span>{item.actionLabel}</span>
        <MaterialIcon name="arrow_forward" size="sm" />
      </Link>
    </Card>
  );
}

export function DiscoverPage() {
  const { user, isConfigured } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';

  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<DiscoverCategory>('all');
  const [items, setItems] = useState<DiscoverCardItem[]>([]);
  const [people, setPeople] = useState<SuggestedCreator[]>([]);
  const [followingSet, setFollowingSet] = useState<Set<string>>(new Set());
  const [trending, setTrending] = useState<TrendingTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setQuery(searchParams.get('q') ?? '');
  }, [searchParams]);

  const loadDiscover = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await searchDiscoverEcosystem({
        query,
        category,
        viewerId: user?.id ?? null,
      });
      setItems(res.items);
      setPeople(res.people);
      setFollowingSet(new Set(res.followingIds));
      setTrending(res.trendingTopics);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [category, query, user?.id]);

  useEffect(() => {
    void loadDiscover();
  }, [loadDiscover]);

  const handleToggleFollow = async (person: SuggestedCreator) => {
    const prevFollowingSet = followingSet;
    const currentlyFollowing = prevFollowingSet.has(person.id);
    const nextFollowingSet = new Set(prevFollowingSet);
    if (currentlyFollowing) nextFollowingSet.delete(person.id);
    else nextFollowingSet.add(person.id);

    setError(null);
    await executeWithRollback({
      snapshot: prevFollowingSet,
      optimisticValue: nextFollowingSet,
      applyState: setFollowingSet,
      commit: async () => {
        if (isConfigured && user) {
          await toggleFollowUser(user.id, person.id, currentlyFollowing);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
    });
  };

  const handleQueryChange = (nextVal: string) => {
    setQuery(nextVal);
    if (nextVal.trim()) {
      setSearchParams({ q: nextVal.trim() }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const rightRail = (
    <>
      {!query.trim() && (
        <Card surface="low" padding="lg" className="flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Suggested people
          </h2>

        {people.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No matching creators for this search.
          </p>
        ) : (
          <div className="flex flex-col gap-gutter-sm">
            {people.map((person) => {
              const isFollowing = followingSet.has(person.id);
              return (
                <div key={person.id} className="flex items-center justify-between gap-gutter-sm">
                  <Link
                    to={`/profile/${person.username}`}
                    className="flex items-center gap-gutter-sm min-w-0 group"
                  >
                    <Avatar src={person.avatarUrl} name={person.displayName} size="md" />
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface group-hover:underline truncate">
                        {person.displayName}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        @{person.username}
                      </span>
                    </div>
                  </Link>

                  <Button
                    type="button"
                    variant={isFollowing ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => handleToggleFollow(person)}
                  >
                    {isFollowing ? 'Following' : 'Follow'}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
        </Card>
      )}

      <Card surface="low" padding="lg" className="flex flex-col gap-gutter-sm">
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Trending topics
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {trending.map((topic) => (
            <button
              key={topic.tag}
              type="button"
              onClick={() => handleQueryChange(topic.tag)}
              className="px-2.5 py-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary font-label text-label-md text-light-on-surface dark:text-dark-on-surface transition-colors cursor-pointer"
            >
              #{topic.tag}
            </button>
          ))}
        </div>
      </Card>
    </>
  );

  return (
    <AppShell title="Discover" rightRail={rightRail}>
      <div className="flex flex-col gap-gutter-lg">
        {/* Search & Category Exploration Controls */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="max-w-md w-full">
              <Input
                type="search"
                icon="search"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder="Search people by name or @username, communities, or #topics..."
                aria-label="Search people, communities, posts, and topics"
              />
            </div>

            {query && (
              <Button type="button" variant="ghost" size="sm" onClick={() => handleQueryChange('')}>
                Clear search
              </Button>
            )}
          </div>

          <div
            role="group"
            aria-label="Category filters"
            className="flex items-center gap-gutter-xs sm:gap-gutter-sm overflow-x-auto no-scrollbar sm:flex-wrap pb-1 sm:pb-0"
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  aria-pressed={active}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg font-label text-label-md sm:text-label-lg whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container shadow-xs'
                      : 'bg-light-surface dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline shadow-xs'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </section>

        {error && <ErrorBanner title="Search unavailable" message={error} onRetry={loadDiscover} />}

        {!loading && (query.trim() !== '' || people.length > 0) && (
          <PeopleSearchResults
            people={people}
            followingSet={followingSet}
            onToggleFollow={handleToggleFollow}
            query={query}
          />
        )}

        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Featured &amp; search results
            </h2>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {items.length} {items.length === 1 ? 'result' : 'results'}
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <LoadingSkeleton rows={4} />
              <LoadingSkeleton rows={4} />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon="search_off"
              title="No matching results"
              description="No results match your current filter. Try clearing the search box or choosing All."
              action={
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setCategory('all');
                    handleQueryChange('');
                  }}
                >
                  Reset filters
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-stretch">
              {items.map((item) => (
                <DiscoverCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
