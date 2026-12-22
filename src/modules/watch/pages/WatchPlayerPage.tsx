import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  MaterialIcon,
  Modal,
  SuccessBanner,
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import { toggleFollowUser } from '../../../services/discoverService';
import {
  createComment,
  createCommentSchema,
  fetchComments,
  formatRelativeTime,
  sanitizeMediaUrl,
} from '../../../services/socialService';
import {
  addVideoToPlaylist,
  createPlaylistAndAddVideo,
  fetchVideoById,
  fetchWatchCatalog,
  formatDuration,
  formatViews,
  recordVideoView,
  toggleSaveVideo,
} from '../../../services/watchService';
import type { CommentItem, PlaylistSummary, VideoItem } from '../../../types/domain';
import { ReportModal } from '../../home/components/ReportModal';

const PLAYBACK_RATES = [1, 1.25, 1.5, 2] as const;

const PREVIEW_CAPTION_SEGMENTS = [
  'Welcome to TechTotsGen Watch Lab — let us inspect our project setup first.',
  'Notice how keeping clear boundaries and verified inputs keeps every module reliable.',
  'Next we test our output values in real time and save a milestone to our workspace.',
];

export function WatchPlayerPage() {
  const { videoId } = useParams<{ videoId: string }>();
  const navigate = useNavigate();
  const { user, profile, isConfigured } = useAuth();
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const recordedViewIdRef = useRef<string | null>(null);

  const [video, setVideo] = useState<VideoItem | null>(null);
  const [upNext, setUpNext] = useState<VideoItem[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<(typeof PLAYBACK_RATES)[number]>(1);
  const [captionsEnabled, setCaptionsEnabled] = useState(true);

  const [commentBody, setCommentBody] = useState('');
  const [replyingTo, setReplyingTo] = useState<CommentItem | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);

  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');
  const [playlistNotice, setPlaylistNotice] = useState<string | null>(null);
  const [playlistError, setPlaylistError] = useState<string | null>(null);
  const [savingPlaylist, setSavingPlaylist] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);

  const loadPlayer = useCallback(async () => {
    if (!videoId) return;
    setLoading(true);
    setError(null);
    setElapsedSeconds(0);
    setIsPlaying(false);
    try {
      const [playerRes, commentsRes, catalogRes] = await Promise.all([
        fetchVideoById(videoId, user?.id ?? null),
        fetchComments('video', videoId),
        fetchWatchCatalog(user?.id ?? null),
      ]);
      setVideo(playerRes.video);
      setUpNext(playerRes.upNext);
      setComments(commentsRes);
      setPlaylists(catalogRes.playlists);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id, videoId]);

  useEffect(() => {
    void loadPlayer();
  }, [loadPlayer]);

  useEffect(() => {
    if (!video || !isConfigured || video.id.startsWith('preview-')) return;
    if (recordedViewIdRef.current === video.id) return;
    recordedViewIdRef.current = video.id;
    let active = true;
    void recordVideoView(video.id)
      .then((nextCount) => {
        if (!active || typeof nextCount !== 'number') return;
        setVideo((prev) =>
          prev && prev.id === video.id ? { ...prev, viewsCount: nextCount } : prev,
        );
      })
      .catch(() => {
        // Non-blocking view telemetry
      });
    return () => {
      active = false;
    };
  }, [isConfigured, video]);

  useEffect(() => {
    if (videoElRef.current) {
      videoElRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    if (!isPlaying || !video || video.videoUrl) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        if (prev + 1 >= video.durationSeconds) {
          setIsPlaying(false);
          return video.durationSeconds;
        }
        return prev + 1;
      });
    }, Math.round(1000 / playbackRate));
    return () => window.clearInterval(interval);
  }, [isPlaying, playbackRate, video]);

  const handleToggleSave = async () => {
    if (!video) return;
    if (isConfigured && !user) {
      navigate(`/auth/signin?next=/watch/${video.id}`);
      return;
    }
    const nextSaved = !video.viewerHasSaved;
    setVideo((prev) => (prev ? { ...prev, viewerHasSaved: nextSaved } : prev));
    if (isConfigured && user) {
      try {
        await toggleSaveVideo(video.id, user.id, video.viewerHasSaved);
      } catch (err) {
        setError(formatAuthError(err));
      }
    }
  };

  const handleToggleSubscribe = async () => {
    if (!video) return;
    if (isConfigured && !user) {
      navigate(`/auth/signin?next=/watch/${video.id}`);
      return;
    }
    const nextSub = !video.viewerIsSubscribed;
    setVideo((prev) => (prev ? { ...prev, viewerIsSubscribed: nextSub } : prev));
    if (isConfigured && user) {
      try {
        await toggleFollowUser(user.id, video.creatorId, video.viewerIsSubscribed);
      } catch (err) {
        setError(formatAuthError(err));
      }
    }
  };

  const handleCycleSpeed = () => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate);
    const nextRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    setPlaybackRate(nextRate);
  };

  const handleCommentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!video) return;
    setCommentError(null);

    if (isConfigured && !user) {
      navigate(`/auth/signin?next=/watch/${video.id}`);
      return;
    }

    const parsed = createCommentSchema.safeParse({ body: commentBody });
    if (!parsed.success) {
      setCommentError(parsed.error.issues[0]?.message || 'Please enter a comment.');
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
        id: `preview-vid-c-${Date.now()}`,
        authorId: authorSummary.id,
        author: authorSummary,
        targetType: 'video',
        targetId: video.id,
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
        setComments((prev) => [localReply, ...prev]);
      }
      setCommentBody('');
      setReplyingTo(null);
      return;
    }

    setSubmittingComment(true);
    try {
      const created = await createComment({
        authorId: user.id,
        authorSummary,
        targetType: 'video',
        targetId: video.id,
        parentId: replyingTo?.id ?? null,
        body: parsed.data.body,
      });
      if (replyingTo) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === replyingTo.id ? { ...c, replies: [...c.replies, created] } : c,
          ),
        );
      } else {
        setComments((prev) => [created, ...prev]);
      }
      setCommentBody('');
      setReplyingTo(null);
    } catch (err) {
      setCommentError(formatAuthError(err));
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleAddToExistingPlaylist = async (pl: PlaylistSummary) => {
    if (!video) return;
    setPlaylistError(null);
    setPlaylistNotice(null);

    if (pl.videoIds.includes(video.id)) {
      setPlaylistNotice(`Already in "${pl.title}".`);
      return;
    }

    if (!isConfigured || !user) {
      setPlaylists((prev) =>
        prev.map((item) =>
          item.id === pl.id
            ? { ...item, videoIds: [...item.videoIds, video.id] }
            : item,
        ),
      );
      setPlaylistNotice(`Added to "${pl.title}".`);
      return;
    }

    setSavingPlaylist(true);
    try {
      await addVideoToPlaylist(pl.id, video.id);
      setPlaylists((prev) =>
        prev.map((item) =>
          item.id === pl.id
            ? { ...item, videoIds: [...item.videoIds, video.id] }
            : item,
        ),
      );
      setPlaylistNotice(`Added to "${pl.title}".`);
    } catch (err) {
      setPlaylistError(formatAuthError(err));
    } finally {
      setSavingPlaylist(false);
    }
  };

  const handleCreatePlaylist = async (e: FormEvent) => {
    e.preventDefault();
    if (!video) return;
    setPlaylistError(null);
    setPlaylistNotice(null);

    const trimmed = newPlaylistTitle.trim();
    if (trimmed.length < 2) {
      setPlaylistError('Playlist name must be at least 2 characters.');
      return;
    }

    if (!isConfigured || !user) {
      const created: PlaylistSummary = {
        id: `preview-pl-${Date.now()}`,
        ownerId: 'preview-current-user',
        title: trimmed,
        isPublic: false,
        videoIds: [video.id],
        createdAt: new Date().toISOString(),
      };
      setPlaylists((prev) => [created, ...prev]);
      setNewPlaylistTitle('');
      setPlaylistNotice(`Created "${trimmed}" and added this lesson.`);
      return;
    }

    setSavingPlaylist(true);
    try {
      const created = await createPlaylistAndAddVideo({
        ownerId: user.id,
        title: trimmed,
        videoId: video.id,
      });
      setPlaylists((prev) => [created, ...prev]);
      setNewPlaylistTitle('');
      setPlaylistNotice(`Created "${trimmed}" and added this lesson.`);
    } catch (err) {
      setPlaylistError(formatAuthError(err));
    } finally {
      setSavingPlaylist(false);
    }
  };

  const progressPct =
    video && video.durationSeconds > 0
      ? Math.min(100, Math.round((elapsedSeconds / video.durationSeconds) * 100))
      : 0;
  const activeCaption =
    PREVIEW_CAPTION_SEGMENTS[
      Math.floor((elapsedSeconds / 10) % PREVIEW_CAPTION_SEGMENTS.length)
    ];

  return (
    <AppShell
      title="Lesson"
      primaryAction={
        <Link to="/learning/studio?tab=upload">
          <Button variant="primary" size="sm">
            <MaterialIcon name="video_call" size="md" />
            <span className="hidden sm:inline">Upload video</span>
            <span className="sm:hidden">Upload</span>
          </Button>
        </Link>
      }
    >
      <div className="max-w-7xl flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-sm">
          <Link
            to="/learning/courses"
            className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <MaterialIcon name="arrow_back" size="md" />
            <span>Back to Watch</span>
          </Link>
        </div>

        {error && <ErrorBanner title="Could not load lesson" message={error} onRetry={loadPlayer} />}

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : !video ? (
          <EmptyState
            icon="smart_display"
            title="Video not found"
            description="This lesson may be unpublished or unavailable."
            action={
              <Link to="/learning/courses">
                <Button variant="primary">Browse Watch library</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
            {/* Main Video & Discussion */}
            <div className="xl:col-span-8 flex flex-col gap-gutter-md min-w-0">
              <Card surface="low" padding="none" className="overflow-hidden">
                {(() => {
                  const safeVideoSrc = sanitizeMediaUrl(video.videoUrl);
                  const safeThumbSrc = sanitizeMediaUrl(video.thumbnailUrl);
                  return safeVideoSrc ? (
                    <video
                      ref={videoElRef}
                      src={safeVideoSrc}
                      poster={safeThumbSrc ?? undefined}
                      controls
                      playsInline
                      className="w-full aspect-video bg-black object-contain"
                    />
                  ) : (
                    <div className="relative aspect-video bg-[#0B0F17] overflow-hidden select-none">
                      {safeThumbSrc ? (
                        <img
                          src={safeThumbSrc}
                          alt={video.title}
                          className="w-full h-full object-cover opacity-90"
                        />
                      ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#111827]">
                        <MaterialIcon
                          name="smart_display"
                          size="xl"
                          className="text-dark-primary"
                        />
                      </div>
                    )}

                    {/* Center Play Trigger */}
                    <button
                      type="button"
                      onClick={() => setIsPlaying((prev) => !prev)}
                      aria-label={isPlaying ? 'Pause lesson' : 'Play lesson'}
                      className="absolute inset-0 flex items-center justify-center bg-[#070A10]/25 hover:bg-[#070A10]/35 transition-colors cursor-pointer"
                    >
                      <span className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-[#111827]/90 text-white border border-white/15 flex items-center justify-center shadow-lg">
                        <MaterialIcon
                          name={isPlaying ? 'pause' : 'play_arrow'}
                          size="lg"
                        />
                      </span>
                    </button>

                    {/* Captions Overlay (desktop/tablet stage) */}
                    {captionsEnabled && (
                      <div className="hidden sm:flex absolute bottom-14 inset-x-4 justify-center pointer-events-none">
                        <span className="px-3 py-1 rounded bg-dark-surface-container-lowest/90 text-dark-on-surface font-body text-body-sm text-center max-w-xl">
                          {activeCaption}
                        </span>
                      </div>
                    )}

                    {/* Player Controls Bar */}
                    <div className="absolute bottom-0 inset-x-0 bg-dark-surface-container-lowest/90 border-t border-dark-outline-variant px-gutter-sm sm:px-gutter-md py-2 flex flex-col gap-1.5">
                      <div
                        role="progressbar"
                        aria-valuenow={progressPct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const ratio = Math.max(
                            0,
                            Math.min(1, (e.clientX - rect.left) / rect.width),
                          );
                          setElapsedSeconds(Math.round(ratio * video.durationSeconds));
                        }}
                        className="w-full h-2 rounded-full bg-dark-surface-container-high cursor-pointer overflow-hidden"
                      >
                        <div
                          className="h-full bg-dark-primary transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-gutter-xs sm:gap-gutter-sm text-dark-on-surface">
                        <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm min-w-0">
                          <button
                            type="button"
                            onClick={() => setIsPlaying((prev) => !prev)}
                            className="inline-flex items-center gap-1 min-h-[36px] px-1 font-label text-label-md hover:text-dark-primary cursor-pointer"
                          >
                            <MaterialIcon
                              name={isPlaying ? 'pause' : 'play_arrow'}
                              size="md"
                            />
                            <span>{isPlaying ? 'Pause' : 'Play'}</span>
                          </button>

                          <span className="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums truncate">
                            {formatDuration(elapsedSeconds)} /{' '}
                            {formatDuration(video.durationSeconds)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 sm:gap-gutter-sm shrink-0">
                          <button
                            type="button"
                            onClick={() => setCaptionsEnabled((prev) => !prev)}
                            aria-pressed={captionsEnabled}
                            className={`min-h-[32px] px-2 py-0.5 rounded font-mono text-mono-sm cursor-pointer border ${
                              captionsEnabled
                                ? 'border-dark-primary text-dark-primary'
                                : 'border-dark-outline-variant text-dark-on-surface-variant'
                            }`}
                          >
                            CC
                          </button>
                          <button
                            type="button"
                            onClick={handleCycleSpeed}
                            className="min-h-[32px] px-2 py-0.5 rounded border border-dark-outline-variant font-mono text-mono-sm text-dark-on-surface hover:border-dark-primary cursor-pointer tabular-nums"
                          >
                            {playbackRate}x
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  );
                })()}

                {!video.videoUrl && captionsEnabled && (
                  <div className="sm:hidden px-gutter-md py-2 bg-dark-surface-container-lowest text-dark-on-surface border-t border-dark-outline-variant font-body text-body-sm">
                    {activeCaption}
                  </div>
                )}

                {video.videoUrl && (
                  <div className="px-gutter-md py-2 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Playback speed
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {PLAYBACK_RATES.map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setPlaybackRate(rate)}
                          className={`min-h-[32px] px-2 py-0.5 rounded font-mono text-mono-sm cursor-pointer border tabular-nums ${
                            playbackRate === rate
                              ? 'border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary'
                              : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </Card>

              {/* Video Metadata & Actions */}
              <Card surface="low" padding="lg" className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <Badge variant="neutral">{video.category.toUpperCase()}</Badge>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {formatViews(video.viewsCount)} · {formatRelativeTime(video.createdAt)}
                    </span>
                  </div>
                  <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    {video.title}
                  </h1>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="flex items-center gap-gutter-sm">
                    <Link to={`/learning/studio?creator=${video.creatorId}`}>
                      <Avatar
                        src={video.creator.avatarUrl}
                        name={video.creator.displayName}
                        size="md"
                      />
                    </Link>
                    <div className="flex flex-col">
                      <Link
                        to={`/learning/studio?creator=${video.creatorId}`}
                        className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface hover:underline"
                      >
                        {video.creator.displayName}
                      </Link>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        @{video.creator.username}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <Button
                      type="button"
                      variant={video.viewerIsSubscribed ? 'secondary' : 'primary'}
                      size="sm"
                      onClick={() => void handleToggleSubscribe()}
                    >
                      {video.viewerIsSubscribed ? 'Subscribed' : 'Subscribe'}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleToggleSave()}
                    >
                      <MaterialIcon
                        name={video.viewerHasSaved ? 'bookmark' : 'bookmark_border'}
                        size="sm"
                        filled={video.viewerHasSaved}
                      />
                      <span>{video.viewerHasSaved ? 'Saved' : 'Save'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setPlaylistNotice(null);
                        setPlaylistError(null);
                        setPlaylistModalOpen(true);
                      }}
                    >
                      <MaterialIcon name="playlist_add" size="sm" />
                      <span>Playlist</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setReportOpen(true)}
                      aria-label="Report video"
                    >
                      <MaterialIcon name="flag" size="sm" />
                    </Button>
                  </div>
                </div>

                {video.description && (
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                    {video.description}
                  </p>
                )}
              </Card>

              {/* Lesson Comments */}
              <Card surface="low" padding="lg" className="flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Lesson Q&amp;A ({comments.length})
                  </h2>
                </div>

                <form onSubmit={handleCommentSubmit} className="flex flex-col gap-gutter-sm" noValidate>
                  {replyingTo && (
                    <div className="flex items-center justify-between px-gutter-sm py-1 rounded bg-light-surface-container dark:bg-dark-surface-container font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
                    placeholder="Ask a technical question or share your build notes..."
                    error={commentError ?? undefined}
                    aria-label="Write a video comment"
                  />

                  <div className="flex justify-end">
                    <Button type="submit" variant="primary" size="sm" disabled={submittingComment}>
                      {submittingComment ? 'Posting...' : 'Post comment'}
                    </Button>
                  </div>
                </form>

                <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                  {comments.length === 0 ? (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      No questions yet. Be the first to share a note on this lesson.
                    </p>
                  ) : (
                    comments.map((comment) => (
                      <div
                        key={comment.id}
                        className="flex flex-col gap-1.5 py-gutter-xs border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 last:border-b-0"
                      >
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <div className="flex items-center gap-gutter-xs">
                            <Avatar
                              src={comment.author.avatarUrl}
                              name={comment.author.displayName}
                              size="sm"
                            />
                            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                              {comment.author.displayName}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              · {formatRelativeTime(comment.createdAt)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setReplyingTo(comment)}
                            className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                          >
                            Reply
                          </button>
                        </div>

                        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {comment.body}
                        </p>

                        {comment.replies.length > 0 && (
                          <div className="pl-gutter-md border-l border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1.5 mt-1">
                            {comment.replies.map((reply) => (
                              <div key={reply.id} className="flex flex-col gap-0.5">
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
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>

            {/* Up Next Queue */}
            <aside className="xl:col-span-4 flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Up next
                </h2>
                <Link
                  to="/learning/courses"
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
                >
                  All lessons
                </Link>
              </div>

              {upNext.length === 0 ? (
                <Card surface="low" padding="md">
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No additional lessons in queue right now.
                  </p>
                </Card>
              ) : (
                upNext.map((item) => (
                  <Link key={item.id} to={`/learning/courses/${item.id}`}>
                    <Card
                      surface="low"
                      padding="sm"
                      interactive
                      className="flex gap-gutter-sm items-start"
                    >
                      <div className="relative w-32 aspect-video rounded overflow-hidden bg-light-surface-container dark:bg-dark-surface-container shrink-0">
                        {(() => {
                          const safeUpNextThumb = sanitizeMediaUrl(item.thumbnailUrl);
                          return safeUpNextThumb ? (
                            <img
                              src={safeUpNextThumb}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <MaterialIcon name="smart_display" size="md" />
                            </div>
                          );
                        })()}
                        <span className="absolute bottom-1 right-1 px-1 rounded bg-dark-surface-container-lowest/90 text-dark-on-surface font-mono text-[11px] tabular-nums">
                          {formatDuration(item.durationSeconds)}
                        </span>
                      </div>

                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface line-clamp-2">
                          {item.title}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {item.creator.displayName}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {formatViews(item.viewsCount)}
                        </span>
                      </div>
                    </Card>
                  </Link>
                ))
              )}
            </aside>
          </div>
        )}
      </div>

      {/* Save to Playlist Modal */}
      <Modal
        open={playlistModalOpen}
        onClose={() => setPlaylistModalOpen(false)}
        title="Save to playlist"
      >
        <div className="flex flex-col gap-gutter-md">
          {playlistNotice && <SuccessBanner title="Playlist updated" message={playlistNotice} />}
          {playlistError && <ErrorBanner title="Could not update playlist" message={playlistError} />}

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Your playlists
            </span>
            {playlists.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Create your first playlist below.
              </p>
            ) : (
              playlists.map((pl) => {
                const alreadyAdded = video ? pl.videoIds.includes(video.id) : false;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    disabled={savingPlaylist}
                    onClick={() => void handleAddToExistingPlaylist(pl)}
                    className="flex items-center justify-between gap-gutter-sm px-gutter-sm py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-gutter-xs min-w-0">
                      <MaterialIcon
                        name={alreadyAdded ? 'check_circle' : 'playlist_add'}
                        size="md"
                        className={
                          alreadyAdded
                            ? 'text-light-primary dark:text-dark-primary'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }
                      />
                      <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                        {pl.title}
                      </span>
                    </div>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {pl.videoIds.length}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleCreatePlaylist}
            className="flex flex-col sm:flex-row sm:items-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant"
          >
            <div className="flex-1 min-w-0">
              <Input
                label="Create new playlist"
                value={newPlaylistTitle}
                onChange={(e) => setNewPlaylistTitle(e.target.value)}
                placeholder="e.g., Robotics Study Track"
              />
            </div>
            <Button type="submit" variant="primary" disabled={savingPlaylist} className="w-full sm:w-auto">
              Create
            </Button>
          </form>
        </div>
      </Modal>

      {video && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          targetType="video"
          targetId={video.id}
        />
      )}
    </AppShell>
  );
}
