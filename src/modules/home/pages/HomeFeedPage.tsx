import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
  Button,
  Card,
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
import { formatAuthError } from '../../../services/authService';
import { fetchCommunitiesDirectory } from '../../../services/communitiesService';
import {
  deletePost,
  fetchHomeFeed,
  fetchTrendingTopics,
  PREVIEW_STORIES,
  togglePostBookmark,
  togglePostReaction,
  updatePost,
} from '../../../services/socialService';
import type { CommunitySummary, FeedPost, TrendingTopic } from '../../../types/domain';
import { CreatePostModal } from '../components/CreatePostModal';
import { PostCard } from '../components/PostCard';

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

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [feedRes, commsRes, trendingRes] = await Promise.all([
        fetchHomeFeed({
          filter,
          viewerId: user?.id ?? null,
          tag: activeTag,
        }),
        fetchCommunitiesDirectory(user?.id ?? null),
        fetchTrendingTopics(),
      ]);
      setPosts(feedRes.posts);
      setCommunities(commsRes.communities);
      setTrending(trendingRes);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [activeTag, filter, user?.id]);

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

  const handleSelectTag = (tag: string) => {
    setSearchParams({ tag });
  };

  const clearTagFilter = () => {
    setSearchParams({});
  };

  // Simplified right rail: containing essential platform announcements only (trending topics and community directory previews removed from /home and relocated to their dedicated modules per Phase 2.4B)
  const rightRail = (
    <Card surface="lowest" padding="lg" className="flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Announcements
        </h2>
        <MaterialIcon name="campaign" size="md" className="text-light-primary dark:text-dark-primary" />
      </div>
      <Link
        to="/events"
        className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1 hover:border-light-primary dark:hover:border-dark-primary transition-colors"
      >
        <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
          Winter Curiosity Showcase
        </span>
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Submit your team project before Dec 16 to present on the Live Main Stage.
        </span>
      </Link>
    </Card>
  );

  return (
    <AppShell
      title="Home"
      primaryAction={
        <Button type="button" variant="primary" size="sm" onClick={() => setComposerOpen(true)}>
          <MaterialIcon name="add" size="md" />
          <span className="hidden xs:inline sm:inline">Create post</span>
          <span className="xs:hidden sm:hidden">Post</span>
        </Button>
      }
      rightRail={rightRail}
    >
      <div className="flex flex-col gap-gutter-lg min-w-0">
        {/* Mobile Quick Ecosystem Strip & Daily Verse Compact Banner */}
        <div className="flex lg:hidden flex-col gap-gutter-sm">
          <nav aria-label="Quick ecosystem modules" className="flex items-center gap-gutter-xs overflow-x-auto no-scrollbar pb-1">
            <Link
              to="/live"
              className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-lg bg-light-success-container dark:bg-dark-success-container border border-light-success/20 dark:border-dark-success/25 text-light-on-success-container dark:text-dark-on-success-container font-label text-label-md shrink-0 whitespace-nowrap"
            >
              Live Classrooms
            </Link>
            <Link
              to="/bible"
              className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-lg bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md shrink-0 whitespace-nowrap shadow-xs"
            >
              Bible
            </Link>
            <Link
              to="/arcade"
              className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-lg bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md shrink-0 whitespace-nowrap shadow-xs"
            >
              Arcade
            </Link>
            <Link
              to="/projects"
              className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-lg bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md shrink-0 whitespace-nowrap shadow-xs"
            >
              Projects
            </Link>
            <Link
              to="/events"
              className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-lg bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md shrink-0 whitespace-nowrap shadow-xs"
            >
              Events
            </Link>
          </nav>

          <Link
            to="/bible"
            className="p-gutter-md rounded-xl bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm shadow-xs"
          >
            <div className="min-w-0">
              <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary block">
                Daily Verse · Proverbs 3:5
              </span>
              <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate block">
                Trust in the Lord with all your heart...
              </span>
            </div>
            <MaterialIcon
              name="chevron_right"
              size="lg"
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
            />
          </Link>
        </div>

        {/* Stories & Highlights Strip */}
        <section aria-label="Stories" className="flex items-center gap-gutter-md overflow-x-auto no-scrollbar pb-gutter-xs">
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded"
          >
            <div className="w-14 h-14 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-dashed border-light-primary dark:border-dark-primary flex items-center justify-center text-light-primary dark:text-dark-primary">
              <MaterialIcon name="add" size="lg" />
            </div>
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Your story
            </span>
          </button>

          {!isConfigured &&
            PREVIEW_STORIES.map((story) => {
              const ringClass =
                story.ringVariant === 'success'
                  ? 'border-light-success dark:border-dark-success'
                  : story.ringVariant === 'neutral'
                    ? 'border-light-outline-variant dark:border-dark-outline-variant'
                    : 'border-light-primary dark:border-dark-primary';

              return (
                <Link
                  key={story.id}
                  to={story.targetPath}
                  className="flex flex-col items-center gap-1.5 shrink-0 group"
                >
                  <div className={`p-0.5 rounded-full border-2 ${ringClass}`}>
                    <Avatar src={story.avatarUrl} name={story.label} size="lg" />
                  </div>
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors">
                    {story.label}
                  </span>
                </Link>
              );
            })}
        </section>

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
                <Link to="/discover">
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
    </AppShell>
  );
}
