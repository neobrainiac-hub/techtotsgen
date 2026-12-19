import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  applyOptimisticSinglePostLike,
  applyOptimisticSinglePostSave,
  applyOptimisticSinglePostUpdate,
  executeWithRollback,
} from '../../../lib/optimistic';
import { formatAuthError } from '../../../services/authService';
import {
  createComment,
  createCommentSchema,
  deletePost,
  fetchComments,
  fetchPostById,
  formatRelativeTime,
  togglePostBookmark,
  togglePostReaction,
  updatePost,
} from '../../../services/socialService';
import type { CommentItem, FeedPost } from '../../../types/domain';
import { PostCard } from '../components/PostCard';

export function PostDetailPage() {
  const { postId } = useParams<{ postId: string }>();
  const navigate = useNavigate();
  const { user, profile, isConfigured } = useAuth();

  const [post, setPost] = useState<FeedPost | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [commentBody, setCommentBody] = useState('');
  const [replyingTo, setReplyingTo] = useState<CommentItem | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  const loadPostDetail = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    setError(null);
    try {
      const [postRes, commentsRes] = await Promise.all([
        fetchPostById(postId, user?.id ?? null),
        fetchComments('post', postId),
      ]);
      setPost(postRes.post);
      setComments(commentsRes);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [postId, user?.id]);

  useEffect(() => {
    void loadPostDetail();
  }, [loadPostDetail]);

  const handleToggleLike = async (target: FeedPost) => {
    const prevPost = post;
    setError(null);
    await executeWithRollback({
      snapshot: prevPost,
      optimisticValue: applyOptimisticSinglePostLike(prevPost),
      applyState: setPost,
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
    const prevPost = post;
    setError(null);
    await executeWithRollback({
      snapshot: prevPost,
      optimisticValue: applyOptimisticSinglePostSave(prevPost),
      applyState: setPost,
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

  const handleUpdatePost = async (targetId: string, nextBody: string) => {
    const prevPost = post;
    setError(null);
    await executeWithRollback({
      snapshot: prevPost,
      optimisticValue: applyOptimisticSinglePostUpdate(prevPost, nextBody),
      applyState: setPost,
      commit: async () => {
        if (isConfigured && user) {
          await updatePost(targetId, user.id, nextBody);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
      rethrow: true,
    });
  };

  const handleDeletePost = async (targetId: string) => {
    setError(null);
    try {
      if (isConfigured && user) {
        await deletePost(targetId, user.id);
      }
      navigate('/home', { replace: true });
    } catch (err) {
      setError(formatAuthError(err));
      throw err;
    }
  };

  const handleCommentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!post) return;
    setCommentError(null);

    const parsed = createCommentSchema.safeParse({ body: commentBody });
    if (!parsed.success) {
      setCommentError(parsed.error.issues[0]?.message || 'Please enter a reply.');
      return;
    }

    const authorSummary = {
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'learner',
    };

    if (!isConfigured || !user) {
      const localReply: CommentItem = {
        id: `preview-comment-${Date.now()}`,
        authorId: authorSummary.id,
        author: authorSummary,
        targetType: 'post',
        targetId: post.id,
        parentId: replyingTo?.id ?? null,
        body: parsed.data.body,
        createdAt: new Date().toISOString(),
        replies: [],
      };
      if (replyingTo) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === replyingTo.id
              ? { ...c, replies: [...c.replies, localReply] }
              : c,
          ),
        );
      } else {
        setComments((prev) => [...prev, localReply]);
      }
      setPost((prev) =>
        prev ? { ...prev, commentsCount: prev.commentsCount + 1 } : prev,
      );
      setCommentBody('');
      setReplyingTo(null);
      return;
    }

    setSubmittingComment(true);
    try {
      const created = await createComment({
        authorId: user.id,
        authorSummary,
        targetType: 'post',
        targetId: post.id,
        parentId: replyingTo?.id ?? null,
        body: parsed.data.body,
      });

      if (replyingTo) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === replyingTo.id
              ? { ...c, replies: [...c.replies, created] }
              : c,
          ),
        );
      } else {
        setComments((prev) => [...prev, created]);
      }

      setPost((prev) =>
        prev ? { ...prev, commentsCount: prev.commentsCount + 1 } : prev,
      );
      setCommentBody('');
      setReplyingTo(null);
    } catch (err) {
      setCommentError(formatAuthError(err));
    } finally {
      setSubmittingComment(false);
    }
  };

  const viewerName = profile?.displayName || profile?.username || 'Jordan Cole';

  return (
    <AppShell title="Post thread">
      <div className="max-w-3xl flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-sm">
          <Link
            to="/home"
            className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <MaterialIcon name="arrow_back" size="md" />
            <span>Back to Home</span>
          </Link>
        </div>

        {error && <ErrorBanner title="Could not load post" message={error} onRetry={loadPostDetail} />}

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : !post ? (
          <EmptyState
            icon="article"
            title="Post not found"
            description="This post may have been removed or its visibility is restricted."
            action={
              <Link to="/home">
                <Button variant="primary">Return to Home</Button>
              </Link>
            }
          />
        ) : (
          <>
            <PostCard
              post={post}
              currentUserId={user?.id ?? profile?.id ?? 'preview-current-user'}
              onToggleLike={handleToggleLike}
              onToggleSave={handleToggleSave}
              onUpdatePost={handleUpdatePost}
              onDeletePost={handleDeletePost}
              isDetailView
            />

            {/* Add Comment Form */}
            <form onSubmit={handleCommentSubmit} className="flex gap-gutter-sm items-start" noValidate>
              <Avatar src={profile?.avatarUrl} name={viewerName} size="md" className="mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0 flex flex-col gap-gutter-sm">
                {replyingTo && (
                  <div className="flex items-center justify-between px-gutter-sm py-1.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <span>Replying to {replyingTo.author.displayName}</span>
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <Textarea
                  rows={2}
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Write a supportive reply or technical question..."
                  error={commentError ?? undefined}
                  aria-label="Write a reply"
                />

                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Saved by {post.savesCount}
                  </span>
                  <Button type="submit" variant="primary" disabled={submittingComment}>
                    {submittingComment ? 'Posting...' : 'Post reply'}
                  </Button>
                </div>
              </div>
            </form>

            {/* Threaded Comments */}
            <section aria-label="Comments" className="flex flex-col gap-gutter-md">
              {comments.length === 0 ? (
                <Card surface="low" padding="md">
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No replies yet. Start a thoughtful conversation above.
                  </p>
                </Card>
              ) : (
                comments.map((comment) => (
                  <Card key={comment.id} surface="low" padding="md" className="flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <Avatar
                          src={comment.author.avatarUrl}
                          name={comment.author.displayName}
                          size="sm"
                        />
                        <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                          {comment.author.displayName}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {formatRelativeTime(comment.createdAt)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setReplyingTo(comment)}
                        className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer shrink-0"
                      >
                        Reply
                      </button>
                    </div>

                    <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty">
                      {comment.body}
                    </p>

                    {comment.replies.length > 0 && (
                      <div className="pl-gutter-md sm:pl-gutter-lg border-l border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm pt-1">
                        {comment.replies.map((reply) => (
                          <div key={reply.id} className="flex flex-col gap-1">
                            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                              {reply.author.displayName} ·{' '}
                              <span className="font-normal text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                {formatRelativeTime(reply.createdAt)}
                              </span>
                            </span>
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {reply.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                ))
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
