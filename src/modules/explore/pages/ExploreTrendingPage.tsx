import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  fetchHomeFeed,
  fetchTrendingTopics,
  formatRelativeTime,
} from '../../../services/socialService';
import type { FeedPost, TrendingTopic } from '../../../types/domain';

const POPULAR_POSTS_LIMIT = 6;

function TrendingPostRow({ post }: { post: FeedPost }) {
  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <Link to={`/posts/${post.id}`} className="group flex items-start gap-gutter-sm min-w-0">
        <Avatar src={post.author.avatarUrl} name={post.author.displayName} size="md" />
        <div className="flex flex-col min-w-0 gap-0.5">
          <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface group-hover:underline truncate">
            {post.title?.trim() || post.body.slice(0, 80)}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
            {post.author.displayName} &middot; {formatRelativeTime(post.createdAt)}
            {post.communityName ? ` &middot; ${post.communityName}` : ''}
          </span>
          <span className="flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            <span className="inline-flex items-center gap-1">
              <MaterialIcon name="favorite" size="sm" />
              {post.likesCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <MaterialIcon name="chat_bubble" size="sm" />
              {post.commentsCount}
            </span>
          </span>
          {post.topicTags.length > 0 && (
            <span className="flex flex-wrap gap-1.5 pt-0.5">
              {post.topicTags.slice(0, 3).map((tag) => (
                <Badge key={tag} variant="neutral">
                  #{tag}
                </Badge>
              ))}
            </span>
          )}
        </div>
      </Link>
    </li>
  );
}

export function ExploreTrendingPage() {
  const { user } = useAuth();
  const [topics, setTopics] = useState<TrendingTopic[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTrending = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [topicsRes, feedRes] = await Promise.all([
        fetchTrendingTopics(),
        fetchHomeFeed({ filter: 'all', viewerId: user?.id ?? null, tag: null }),
      ]);
      setTopics(topicsRes);
      setPosts(feedRes.posts.slice(0, POPULAR_POSTS_LIMIT));
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadTrending();
  }, [loadTrending]);

  return (
    <AppShell title="Trending">
      <div className="flex flex-col gap-gutter-lg">
        <section className="flex flex-col gap-gutter-sm">
          <h1 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            Trending
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
            The hashtags and posts the community is engaging with right now.
          </p>
        </section>

        {error && (
          <ErrorBanner title="Trending unavailable" message={error} onRetry={loadTrending} />
        )}

        {loading ? (
          <LoadingSkeleton rows={6} />
        ) : (
          <>
            <Card surface="low" padding="lg" className="flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Trending topics
              </h2>
              {topics.length === 0 ? (
                <EmptyState
                  icon="tag"
                  title="No trending topics yet"
                  description="Topics appear here as the community posts and uses hashtags."
                />
              ) : (
                <ul className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {topics.map((topic) => (
                    <li key={topic.tag} className="py-2.5 first:pt-0 last:pb-0">
                      <Link
                        to={`/home?tag=${encodeURIComponent(topic.tag)}`}
                        className="group flex items-center justify-between gap-gutter-sm"
                      >
                        <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface group-hover:underline truncate">
                          #{topic.tag}
                        </span>
                        <span className="inline-flex items-center gap-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
                          {topic.postsCount} {topic.postsCount === 1 ? 'post' : 'posts'}
                          <MaterialIcon
                            name="arrow_forward"
                            size="sm"
                            className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card surface="low" padding="lg" className="flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Popular posts
              </h2>
              {posts.length === 0 ? (
                <EmptyState
                  icon="forum"
                  title="No posts yet"
                  description="Popular community posts will appear here once people start sharing."
                />
              ) : (
                <ul className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {posts.map((post) => (
                    <TrendingPostRow key={post.id} post={post} />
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
