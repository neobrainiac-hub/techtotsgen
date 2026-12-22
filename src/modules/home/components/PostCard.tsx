import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, Button, Card, MaterialIcon, Textarea } from '../../../components/ui';
import { formatAuthError } from '../../../services/authService';
import { formatRelativeTime } from '../../../services/socialService';
import type { FeedPost } from '../../../types/domain';
import { ReportModal } from './ReportModal';

interface PostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
  onToggleLike: (post: FeedPost) => void;
  onToggleSave: (post: FeedPost) => void;
  onUpdatePost?: (postId: string, nextBody: string) => Promise<void>;
  onDeletePost?: (postId: string) => Promise<void>;
  onSelectTag?: (tag: string) => void;
  isDetailView?: boolean;
}

export function PostCard({
  post,
  currentUserId,
  onToggleLike,
  onToggleSave,
  onUpdatePost,
  onDeletePost,
  onSelectTag,
  isDetailView = false,
}: PostCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftBody, setDraftBody] = useState(post.body);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isAuthor = Boolean(currentUserId && currentUserId === post.authorId);
  const primaryImage = post.mediaUrls[0] ?? null;

  const handleSaveEdit = async () => {
    if (!onUpdatePost || !draftBody.trim()) return;
    setSavingEdit(true);
    setActionError(null);
    try {
      await onUpdatePost(post.id, draftBody.trim());
      setEditing(false);
    } catch (err) {
      setActionError(formatAuthError(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!onDeletePost) return;
    setDeleting(true);
    setActionError(null);
    try {
      await onDeletePost(post.id);
      setConfirmDelete(false);
    } catch (err) {
      setActionError(formatAuthError(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/posts/${post.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <>
      <Card surface="low" padding="lg" className="flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-start justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <Avatar src={post.author.avatarUrl} name={post.author.displayName} size="md" />
            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <Link
                  to={`/profile/${post.author.username}`}
                  className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface hover:underline truncate"
                >
                  {post.author.displayName}
                </Link>
                {post.communityName && post.communitySlug && (
                  <Link
                    to={`/explore/communities/${post.communitySlug}`}
                    className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary truncate"
                  >
                    in {post.communityName}
                  </Link>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>@{post.author.username}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatRelativeTime(post.createdAt)}</span>
                {post.postTypeLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{post.postTypeLabel}</span>
                  </>
                )}
                {post.durationLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-mono-sm tabular-nums">{post.durationLabel}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-gutter-xs shrink-0">
            {!isDetailView && (
              <Link
                to={`/posts/${post.id}`}
                className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
              >
                Open thread
              </Link>
            )}
            {isAuthor && onUpdatePost && !editing && (
              <Button
                type="button"
                variant="icon"
                size="sm"
                onClick={() => {
                  setDraftBody(post.body);
                  setActionError(null);
                  setEditing(true);
                }}
                aria-label="Edit post"
                title="Edit post"
              >
                <MaterialIcon name="edit" size="sm" />
              </Button>
            )}
            {isAuthor && onDeletePost && (
              <Button
                type="button"
                variant="icon"
                size="sm"
                onClick={() => {
                  setActionError(null);
                  setConfirmDelete((prev) => !prev);
                }}
                aria-label="Delete post"
                title="Delete post"
              >
                <MaterialIcon name="delete_outline" size="sm" />
              </Button>
            )}
            {!isAuthor && (
              <Button
                type="button"
                variant="icon"
                size="sm"
                onClick={() => setReportOpen(true)}
                aria-label="Report post"
                title="Report content"
              >
                <MaterialIcon name="flag" size="sm" />
              </Button>
            )}
          </div>
        </header>

        {confirmDelete && (
          <div className="p-gutter-sm px-gutter-md rounded-lg bg-light-error-container/60 dark:bg-dark-error-container/60 border border-light-error/30 dark:border-dark-error/30 flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                Remove this post permanently?
              </span>
              <div className="flex items-center gap-gutter-xs">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setActionError(null);
                    setConfirmDelete(false);
                  }}
                >
                  Cancel
                </Button>
                <Button type="button" variant="danger" size="sm" disabled={deleting} onClick={handleConfirmDelete}>
                  {deleting ? 'Deleting...' : 'Delete'}
                </Button>
              </div>
            </div>
            {actionError && (
              <p className="font-body text-body-sm text-light-error dark:text-dark-error" role="alert">
                {actionError}
              </p>
            )}
          </div>
        )}

        {post.title && (
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            {post.title}
          </h2>
        )}

        {editing ? (
          <div className="flex flex-col gap-gutter-sm">
            <Textarea
              rows={3}
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              error={actionError ?? undefined}
              aria-label="Edit post body"
            />
            <div className="flex items-center justify-end gap-gutter-xs">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setActionError(null);
                  setEditing(false);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={savingEdit || draftBody.trim().length < 2}
                onClick={handleSaveEdit}
              >
                {savingEdit ? 'Saving...' : 'Save changes'}
              </Button>
            </div>
          </div>
        ) : (
          <p
            className={`font-body ${
              isDetailView ? 'text-body-lg' : 'text-body-md'
            } text-light-on-surface dark:text-dark-on-surface text-pretty whitespace-pre-line`}
          >
            {post.body}
          </p>
        )}

        {post.topicTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-gutter-sm gap-y-1">
            {post.topicTags.map((tag) =>
              onSelectTag ? (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onSelectTag(tag)}
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                >
                  #{tag}
                </button>
              ) : (
                <Link
                  key={tag}
                  to={`/explore/search?q=${encodeURIComponent(tag)}`}
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
                >
                  #{tag}
                </Link>
              ),
            )}
          </div>
        )}

        {primaryImage && (
          <Link
            to={`/posts/${post.id}`}
            className="block rounded-lg overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant"
          >
            {!imgFailed ? (
              <img
                src={primaryImage}
                alt={post.title || `Post visual shared by ${post.author.displayName}`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full aspect-video object-cover"
              />
            ) : (
              <div className="w-full aspect-video bg-light-surface-container dark:bg-dark-surface-container flex flex-col items-center justify-center gap-gutter-xs p-gutter-md text-center">
                <MaterialIcon name="image" size="xl" className="text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {post.title || 'Post media attachment'}
                </span>
              </div>
            )}
          </Link>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => onToggleLike(post)}
              aria-pressed={post.viewerHasLiked}
              className={`min-h-[38px] px-1 inline-flex items-center gap-1.5 font-label text-label-md transition-colors cursor-pointer ${
                post.viewerHasLiked
                  ? 'text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary'
              }`}
            >
              <MaterialIcon name="favorite" filled={post.viewerHasLiked} size="md" />
              <span className="tabular-nums">{post.likesCount}</span>
            </button>

            <Link
              to={`/posts/${post.id}`}
              className="min-h-[38px] px-1 inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              <MaterialIcon name="chat_bubble" size="md" />
              <span className="tabular-nums">{post.commentsCount} comments</span>
            </Link>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={handleCopyLink}
              className="min-h-[38px] px-1 inline-flex items-center gap-1 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
            >
              <MaterialIcon name={copiedLink ? 'check' : 'share'} size="md" />
              <span className="hidden sm:inline">{copiedLink ? 'Copied' : 'Share'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(post)}
              aria-pressed={post.viewerHasSaved}
              aria-label={post.viewerHasSaved ? 'Unsave post' : 'Save post'}
              className={`min-h-[38px] px-1 inline-flex items-center gap-1 font-label text-label-md transition-colors cursor-pointer ${
                post.viewerHasSaved
                  ? 'text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary'
              }`}
            >
              <MaterialIcon name="bookmark" filled={post.viewerHasSaved} size="md" />
              <span>{post.viewerHasSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </footer>
      </Card>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="post"
        targetId={post.id}
      />
    </>
  );
}
