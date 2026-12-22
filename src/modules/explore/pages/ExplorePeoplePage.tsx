import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Button,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { executeWithRollback } from '../../../lib/optimistic';
import { PeopleSearchResults } from '../../discover/components/PeopleSearchResults';
import { formatAuthError } from '../../../services/authService';
import {
  searchDiscoverEcosystem,
  toggleFollowUser,
  type DiscoverCategory,
} from '../../../services/discoverService';
import type { SuggestedCreator } from '../../../types/domain';

const CATEGORIES: Array<{ id: DiscoverCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'stem', label: 'STEM & Robotics' },
  { id: 'design', label: 'Design & Media' },
  { id: 'coding', label: 'Coding' },
  { id: 'faith', label: 'Faith & Study' },
];

export function ExplorePeoplePage() {
  const { user, isConfigured } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState<DiscoverCategory>('all');
  const [people, setPeople] = useState<SuggestedCreator[]>([]);
  const [followingSet, setFollowingSet] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setQuery(searchParams.get('q') ?? '');
  }, [searchParams]);

  const loadPeople = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await searchDiscoverEcosystem({
        query,
        category,
        viewerId: user?.id ?? null,
      });
      setPeople(res.people);
      setFollowingSet(new Set(res.followingIds));
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [category, query, user?.id]);

  useEffect(() => {
    void loadPeople();
  }, [loadPeople]);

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

  const handleQueryChange = (nextValue: string) => {
    setQuery(nextValue);
    const trimmed = nextValue.trim();
    if (trimmed) {
      setSearchParams({ q: trimmed }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  return (
    <AppShell title="People">
      <div className="flex flex-col gap-gutter-lg">
        <section className="flex flex-col gap-gutter-sm">
          <h1 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            People
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
            Find learners, creators, and mentors across the community and follow the ones you want
            in your feed.
          </p>
          <div className="max-w-md w-full">
            <Input
              type="search"
              icon="search"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Search by display name or @username..."
              aria-label="Search people by name or username"
            />
          </div>
          <div
            role="group"
            aria-label="People category filters"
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

        {error && (
          <ErrorBanner title="People search unavailable" message={error} onRetry={loadPeople} />
        )}

        {loading ? (
          <LoadingSkeleton rows={6} />
        ) : people.length === 0 ? (
          <EmptyState
            icon="person_search"
            title="No people found"
            description={
              query.trim()
                ? `No people match "${query.trim()}". Try a display name or an @username.`
                : 'No people match this category yet. Try another category.'
            }
            action={
              query.trim() ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => handleQueryChange('')}
                >
                  Clear search
                </Button>
              ) : undefined
            }
          />
        ) : (
          <PeopleSearchResults
            people={people}
            followingSet={followingSet}
            onToggleFollow={handleToggleFollow}
            query={query}
          />
        )}
      </div>
    </AppShell>
  );
}
