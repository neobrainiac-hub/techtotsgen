import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Button,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
  Tabs,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  applyOptimisticPostDelete,
  applyOptimisticPostLike,
  applyOptimisticPostSave,
  applyOptimisticPostUpdate,
  executeWithRollback,
} from '../../../lib/optimistic';
import { isNetworkError } from '../../../lib/network';
import { formatAuthError } from '../../../services/authService';
import {
  DAILY_VERSE,
  fetchDailyVerseData,
  type DailyVerseHighlight,
} from '../../../services/bibleService';
import { fetchCommunitiesDirectory } from '../../../services/communitiesService';
import {
  isDailyVerseReminderEnabled,
  requestDailyVerseReminder,
  showDailyVerseReminder,
} from '../../../services/dailyVerseReminder';
import {
  deletePost,
  fetchHomeFeed,
  fetchTrendingTopics,
  togglePostBookmark,
  togglePostReaction,
  updatePost,
} from '../../../services/socialService';
import {
  fetchStoryGroups,
  type StoryGroup,
  type StoryItem,
} from '../../../services/storiesService';
import type { CommunitySummary, FeedPost, TrendingTopic } from '../../../types/domain';
import { CreatePostModal } from '../components/CreatePostModal';
import { CreateStoryModal } from '../components/CreateStoryModal';
import { PostCard } from '../components/PostCard';
import { StoryStrip } from '../components/StoryStrip';

type FeedFilter = 'all' | 'following' | 'saved' | 'announcements';

export function HomeFeedPage() {
  const { user, profile, isConfigured } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTag = searchParams.get('tag');

  const [filter, setFilter] = useState<FeedFilter>('all');
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [communities, setCommunities] = useState<CommunitySummary[]>([]);
  const [, setTrending] = useState<TrendingTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [storyGroups, setStoryGroups] = useState<StoryGroup[]>([]);
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  const [dailyVerse, setDailyVerse] = useState<DailyVerseHighlight>(DAILY_VERSE);
  const [reminderEnabled, setReminderEnabled] = useState(() =>
    isDailyVerseReminderEnabled(),
  );
  const [reminderNote, setReminderNote] = useState('');
  const [waitingForConnection, setWaitingForConnection] = useState(false);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    let connectionIssue = false;
    try {
      const [feedRes, commsRes, trendingRes, storiesRes, verseRes] = await Promise.all([
        fetchHomeFeed({
          filter,
          viewerId: user?.id ?? null,
          tag: activeTag,
        }),
        fetchCommunitiesDirectory(user?.id ?? null),
        fetchTrendingTopics(),
        fetchStoryGroups().catch(() => [] as StoryGroup[]),
        fetchDailyVerseData(),
      ]);
      setPosts(feedRes.posts);
      setCommunities(commsRes.communities);
      setTrending(trendingRes);
      setStoryGroups(storiesRes);
      setDailyVerse(verseRes);
    } catch (err) {
      if (isNetworkError(err)) {
        // No connection: wait on the loading state instead of showing an error.
        connectionIssue = true;
        setError(null);
      } else {
        setError(formatAuthError(err));
      }
    } finally {
      setWaitingForConnection(connectionIssue);
      setLoading(connectionIssue);
    }
  }, [activeTag, filter, user?.id]);

  useEffect(() => {
    if (!waitingForConnection) return;
    const retry = () => {
      void loadFeed();
    };
    const timer = window.setInterval(retry, 10000);
    window.addEventListener('online', retry);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', retry);
    };
  }, [loadFeed, waitingForConnection]);

  const handleEnableReminder = async () => {
    const permission = await requestDailyVerseReminder();
    const enabled = permission === 'granted';
    setReminderEnabled(enabled);
    if (enabled) {
      setReminderNote('Daily verse reminder is on.');
      void showDailyVerseReminder();
      return;
    }
    setReminderNote(
      permission === 'denied'
        ? 'Notifications are blocked in your browser settings.'
        : permission === 'unsupported'
          ? 'This browser cannot show notifications.'
          : 'Daily verse reminder was not enabled.',
    );
  };

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const handleToggleLike = async (target: FeedPost) => {
    const prevPosts = posts;
    setError(null);
    await executeWithRollback({
      snapshot: prevPosts,
      optimisticValue: applyOptimisticPostLike(prevPosts, target.id),
      applyState: setPosts,
      commit: async () => {
        if (isConfigured && user) {
          await togglePostReaction(target.id, user.id, target.viewerHasLiked);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
    });
  };

  const handleToggleSave = async (target: FeedPost) => {
    const prevPosts = posts;
    setError(null);
    await executeWithRollback({
      snapshot: prevPosts,
      optimisticValue: applyOptimisticPostSave(prevPosts, target.id, filter),
      applyState: setPosts,
      commit: async () => {
        if (isConfigured && user) {
          await togglePostBookmark(target.id, user.id, target.viewerHasSaved);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
    });
  };

  const handleUpdatePost = async (postId: string, nextBody: string) => {
    const prevPosts = posts;
    setError(null);
    await executeWithRollback({
      snapshot: prevPosts,
      optimisticValue: applyOptimisticPostUpdate(prevPosts, postId, nextBody),
      applyState: setPosts,
      commit: async () => {
        if (isConfigured && user) {
          await updatePost(postId, user.id, nextBody);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
      rethrow: true,
    });
  };

  const handleDeletePost = async (postId: string) => {
    const prevPosts = posts;
    setError(null);
    await executeWithRollback({
      snapshot: prevPosts,
      optimisticValue: applyOptimisticPostDelete(prevPosts, postId),
      applyState: setPosts,
      commit: async () => {
        if (isConfigured && user) {
          await deletePost(postId, user.id);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
      rethrow: true,
    });
  };

  const handleCreatedPost = (created: FeedPost) => {
    if (created.moderationStatus === 'approved') {
      setPosts((prev) => [created, ...prev]);
    }
  };

  const handleCreatedStory = (created: StoryItem) => {
    setStoryGroups((prev) => {
      const others = prev.filter((group) => group.authorId !== created.authorId);
      const existing = prev.find((group) => group.authorId === created.authorId);
      const ownGroup: StoryGroup = existing
        ? { ...existing, stories: [...existing.stories, created] }
        : { authorId: created.authorId, author: created.author, stories: [created] };
      return [ownGroup, ...others];
    });
  };

  const handleSelectTag = (tag: string) => {
    setSearchParams({ tag });
  };

  const clearTagFilter = () => {
    setSearchParams({});
  };

  return (
    <AppShell
      title="Home"
      primaryAction={
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => setComposerOpen(true)}
          aria-label="Create post"
          title="Create post"
          className="nav-action"
        >
          <MaterialIcon name="add" size="md" />
        </Button>
      }
    >
      <div className="flex flex-col gap-gutter-lg min-w-0">
        {/* Daily Verse compact banner (mobile) */}
        <div className="flex lg:hidden flex-col gap-gutter-xs">
          <div className="p-gutter-md rounded-xl bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-gutter-sm shadow-xs">
            <Link
              to={`/learning/reading/${dailyVerse.bookSlug}/${dailyVerse.chapter}`}
              className="min-w-0 flex-1 flex items-center justify-between gap-gutter-sm"
            >
              <div className="min-w-0">
                <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary block">
                  Daily Verse · {dailyVerse.reference}
                </span>
                <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate block">
                  {dailyVerse.text}
                </span>
              </div>
              <MaterialIcon
                name="chevron_right"
                size="lg"
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
              />
            </Link>
            <button
              type="button"
              onClick={() => void handleEnableReminder()}
              aria-label={
                reminderEnabled
                  ? 'Daily verse reminder is on'
                  : 'Enable daily verse reminder'
              }
              title={
                reminderEnabled
                  ? 'Daily verse reminder is on'
                  : 'Get a daily reminder to read your verse'
              }
              aria-pressed={reminderEnabled}
              className={`shrink-0 min-h-[40px] min-w-[40px] rounded-lg border flex items-center justify-center ${
                reminderEnabled
                  ? 'border-light-primary/40 dark:border-dark-primary/40 text-light-primary dark:text-dark-primary'
                  : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <MaterialIcon
                name={reminderEnabled ? 'notifications_active' : 'notifications_none'}
                size="md"
              />
            </button>
          </div>
          {reminderNote && (
            <span
              role="status"
              className="px-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              {reminderNote}
            </span>
          )}
        </div>

        {/* Stories: photo/video uploads that expire 24 hours after posting */}
        <StoryStrip
          viewerId={user?.id ?? null}
          groups={storyGroups}
          onCreate={() => setStoryComposerOpen(true)}
        />

        {/* Feed Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <Tabs
            activeId={filter}
            onChange={(id) => setFilter(id as FeedFilter)}
            items={[
              { id: 'all', label: 'For you' },
              { id: 'following', label: 'Following' },
              { id: 'saved', label: 'Saved' },
              { id: 'announcements', label: 'Announcements' },
            ]}
          />

          {activeTag && (
            <button
              type="button"
              onClick={clearTagFilter}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-light-secondary-container dark:bg-dark-secondary-container border border-light-primary/20 dark:border-dark-primary/25 font-label text-label-md text-light-primary dark:text-dark-primary cursor-pointer"
            >
              <span>Filtered: #{activeTag}</span>
              <MaterialIcon name="close" size="sm" />
            </button>
          )}
        </div>

        {!isConfigured && (
          <div className="px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Local preview feed active. Connect Supabase environment variables to persist posts, reactions, and saves across sessions.
          </div>
        )}

        {error && <ErrorBanner title="Feed unavailable" message={error} onRetry={loadFeed} />}

        {loading ? (
          <div className="flex flex-col gap-gutter-md">
            <LoadingSkeleton rows={4} />
            <LoadingSkeleton rows={3} />
          </div>
        ) : posts.length === 0 ? (
          <EmptyState
            icon="dynamic_feed"
            title={
              filter === 'following'
                ? 'Follow creators to fill your stream'
                : filter === 'saved'
                  ? 'No saved posts yet'
                  : 'No posts match this view'
            }
            description={
              filter === 'following'
                ? 'Explore Discover to follow builders, mentors, and creators across TechTotsGen.'
                : filter === 'saved'
                  ? 'Use the Save button on any post to bookmark it for later reading.'
                  : 'Be the first to share a build update or question with the community.'
            }
            action={
              filter === 'following' ? (
                <Link to="/explore/search">
                  <Button variant="primary">Explore Discover</Button>
                </Link>
              ) : (
                <Button variant="primary" onClick={() => setComposerOpen(true)}>
                  Create post
                </Button>
              )
            }
          />
        ) : (
          <div className="flex flex-col gap-gutter-lg">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={user?.id ?? profile?.id ?? 'preview-current-user'}
                onToggleLike={handleToggleLike}
                onToggleSave={handleToggleSave}
                onUpdatePost={handleUpdatePost}
                onDeletePost={handleDeletePost}
                onSelectTag={handleSelectTag}
              />
            ))}
          </div>
        )}
      </div>

      <CreatePostModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        communities={communities}
        onCreated={handleCreatedPost}
      />

      <CreateStoryModal
        open={storyComposerOpen}
        onClose={() => setStoryComposerOpen(false)}
        onCreated={handleCreatedStory}
      />
    </AppShell>
  );
}
