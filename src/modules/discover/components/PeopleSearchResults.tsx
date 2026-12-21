import { Link } from 'react-router-dom';
import { Avatar, Button, Card, MaterialIcon } from '../../../components/ui';
import type { SuggestedCreator } from '../../../types/domain';

interface PeopleSearchResultsProps {
  people: SuggestedCreator[];
  followingSet: Set<string>;
  onToggleFollow: (person: SuggestedCreator) => void;
  query: string;
}

export function PeopleSearchResults({
  people,
  followingSet,
  onToggleFollow,
  query,
}: PeopleSearchResultsProps) {
  const trimmed = query.trim();

  return (
    <section
      aria-label="People and creators"
      className="flex flex-col gap-gutter-md"
    >
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
          {trimmed ? 'People & creators' : 'People to follow'}
        </h2>
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          {people.length} {people.length === 1 ? 'person' : 'people'}
        </span>
      </div>

      {people.length === 0 ? (
        <Card surface="low" padding="lg" className="flex items-center gap-gutter-sm">
          <MaterialIcon
            name="person_search"
            size="lg"
            className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
          />
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No people match &ldquo;{trimmed}&rdquo;. Try a display name or an @username.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          {people.map((person) => {
            const isFollowing = followingSet.has(person.id);
            return (
              <Card
                key={person.id}
                surface="low"
                padding="md"
                className="flex items-center justify-between gap-gutter-sm"
              >
                <Link
                  to={`/profile/${person.username}`}
                  className="flex items-center gap-gutter-sm min-w-0 group"
                >
                  <Avatar src={person.avatarUrl} name={person.displayName} size="lg" />
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface group-hover:underline truncate">
                      {person.displayName}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      @{person.username}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {person.subtitle}
                    </span>
                  </div>
                </Link>

                <Button
                  type="button"
                  variant={isFollowing ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => onToggleFollow(person)}
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </Button>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
