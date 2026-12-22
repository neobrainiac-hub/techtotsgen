import { Link } from 'react-router-dom';
import { Avatar, MaterialIcon } from '../../../components/ui';
import type { StoryGroup } from '../../../services/storiesService';

interface StoryStripProps {
  viewerId: string | null;
  groups: StoryGroup[];
  onCreate: () => void;
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || 'Story';
}

export function StoryStrip({ viewerId, groups, onCreate }: StoryStripProps) {
  const ownGroup = viewerId ? groups.find((group) => group.authorId === viewerId) ?? null : null;
  const otherGroups = groups.filter((group) => group.authorId !== viewerId);

  return (
    <section
      aria-label="Stories"
      className="flex items-center gap-gutter-md overflow-x-auto no-scrollbar pb-gutter-xs"
    >
      {ownGroup ? (
        <div className="flex flex-col items-center gap-1.5 shrink-0">
          <div className="relative">
            <Link
              to={`/stories/${ownGroup.authorId}`}
              aria-label="View your story"
              className="block p-0.5 rounded-full border-2 border-light-primary dark:border-dark-primary"
            >
              <Avatar
                src={ownGroup.author.avatarUrl}
                name={ownGroup.author.displayName}
                size="lg"
              />
            </Link>
            <button
              type="button"
              onClick={onCreate}
              aria-label="Add to your story"
              className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container border-2 border-light-background dark:border-dark-background inline-flex items-center justify-center cursor-pointer"
            >
              <MaterialIcon name="add" size="sm" />
            </button>
          </div>
          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface max-w-[68px] truncate">
            Your story
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={onCreate}
          className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded"
        >
          <div className="w-14 h-14 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-dashed border-light-primary dark:border-dark-primary flex items-center justify-center text-light-primary dark:text-dark-primary">
            <MaterialIcon name="add" size="lg" />
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Your story
          </span>
        </button>
      )}

      {otherGroups.map((group) => (
        <Link
          key={group.authorId}
          to={`/stories/${group.authorId}`}
          className="flex flex-col items-center gap-1.5 shrink-0 group"
        >
          <div className="p-0.5 rounded-full border-2 border-light-primary dark:border-dark-primary">
            <Avatar src={group.author.avatarUrl} name={group.author.displayName} size="lg" />
          </div>
          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors max-w-[68px] truncate">
            {firstName(group.author.displayName)}
          </span>
        </Link>
      ))}
    </section>
  );
}
