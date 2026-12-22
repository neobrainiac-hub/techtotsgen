import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
  SuccessBanner,
  Tabs,
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import { toggleFollowUser } from '../../../services/discoverService';
import { formatRelativeTime, sanitizeMediaUrl } from '../../../services/socialService';
import {
  deleteVideo,
  fetchWatchCatalog,
  formatDuration,
  formatViews,
  publishVideo,
  uploadVideoSchema,
  uploadWatchAsset,
} from '../../../services/watchService';
import type { VideoItem } from '../../../types/domain';

type StudioTab = 'profile' | 'upload';

export function WatchStudioPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'upload' ? 'upload' : 'profile';
  const requestedCreatorId = searchParams.get('creator');

  const { user, profile, isConfigured } = useAuth();

  const [activeTab, setActiveTab] = useState<StudioTab>(initialTab);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<'stem' | 'coding' | 'design' | 'faith' | 'general'>('stem');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoDurationSeconds, setVideoDurationSeconds] = useState<number | null>(null);
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [thumbPreviewUrl, setThumbPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [publishedVideo, setPublishedVideo] = useState<VideoItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [videoActionError, setVideoActionError] = useState<string | null>(null);

  const probeVideoDuration = useCallback((file: File | null) => {
    setVideoDurationSeconds(null);
    if (!file || typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    const cleanup = () => {
      probe.removeAttribute('src');
      URL.revokeObjectURL(objectUrl);
    };
    probe.onloadedmetadata = () => {
      const secs = Number.isFinite(probe.duration) ? Math.max(0, Math.round(probe.duration)) : 0;
      setVideoDurationSeconds(secs);
      cleanup();
    };
    probe.onerror = () => {
      cleanup();
    };
    probe.src = objectUrl;
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWatchCatalog(user?.id ?? null);
      setVideos(res.videos);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    return () => {
      if (thumbPreviewUrl && thumbPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(thumbPreviewUrl);
      }
    };
  }, [thumbPreviewUrl]);

  const activeCreatorId = useMemo(() => {
    if (requestedCreatorId) return requestedCreatorId;
    return videos[0]?.creatorId ?? user?.id ?? 'preview-david';
  }, [requestedCreatorId, user?.id, videos]);

  const creatorVideos = useMemo(
    () => videos.filter((v) => v.creatorId === activeCreatorId),
    [activeCreatorId, videos],
  );

  const creatorInfo = useMemo(() => {
    if (creatorVideos[0]) return creatorVideos[0].creator;
    return {
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'creator',
    };
  }, [creatorVideos, profile, user?.id]);

  const totalViews = useMemo(
    () => creatorVideos.reduce((sum, item) => sum + item.viewsCount, 0),
    [creatorVideos],
  );

  const isSubscribed = creatorVideos[0]?.viewerIsSubscribed ?? false;

  const handleToggleSubscribe = async () => {
    const next = !isSubscribed;
    setVideos((prev) =>
      prev.map((v) =>
        v.creatorId === activeCreatorId ? { ...v, viewerIsSubscribed: next } : v,
      ),
    );
    if (isConfigured && user) {
      try {
        await toggleFollowUser(user.id, activeCreatorId, isSubscribed);
      } catch (err) {
        setError(formatAuthError(err));
      }
    }
  };

  const handleDeleteVideo = async (vid: VideoItem) => {
    setVideoActionError(null);
    setDeletingId(vid.id);
    try {
      if (isConfigured && user) {
        await deleteVideo(vid.id, user.id);
      }
      setVideos((prev) => prev.filter((item) => item.id !== vid.id));
      setConfirmDeleteId(null);
      if (publishedVideo?.id === vid.id) setPublishedVideo(null);
    } catch (err) {
      setVideoActionError(formatAuthError(err));
    } finally {
      setDeletingId(null);
    }
  };

  const handleTabChange = (id: string) => {
    const nextTab = id as StudioTab;
    setActiveTab(nextTab);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', nextTab);
    setSearchParams(nextParams, { replace: true });
  };

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setPublishedVideo(null);

    const parsed = uploadVideoSchema.safeParse({ title, description, category });
    if (!parsed.success) {
      setUploadError(parsed.error.issues[0]?.message || 'Check your video title and category.');
      return;
    }

    if (isConfigured && user && !videoFile) {
      setUploadError('Please select an MP4, WebM, or MOV video file to upload.');
      return;
    }

    const creatorSummary = {
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'creator',
    };

    if (!isConfigured || !user) {
      const localItem: VideoItem = {
        id: `preview-video-${Date.now()}`,
        creatorId: creatorSummary.id,
        creator: creatorSummary,
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category,
        videoUrl: '',
        thumbnailUrl:
          thumbPreviewUrl ||
          '/src/assets/images/nigerian_watch_coding_1797094461972.jpg',
        durationSeconds: videoDurationSeconds ?? 0,
        viewsCount: 1,
        isPublished: true,
        createdAt: new Date().toISOString(),
        viewerHasSaved: false,
        viewerIsSubscribed: false,
      };
      setVideos((prev) => [localItem, ...prev]);
      setPublishedVideo(localItem);
      setTitle('');
      setDescription('');
      setVideoFile(null);
      setVideoDurationSeconds(null);
      setThumbFile(null);
      return;
    }

    setSubmitting(true);
    try {
      const videoUrl = await uploadWatchAsset(user.id, videoFile!, 'video');
      const thumbnailUrl = thumbFile
        ? await uploadWatchAsset(user.id, thumbFile, 'thumbnail')
        : '/src/assets/images/nigerian_watch_coding_1797094461972.jpg';

      const created = await publishVideo({
        creatorId: user.id,
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category,
        videoUrl,
        thumbnailUrl,
        durationSeconds: videoDurationSeconds ?? 0,
      });

      setVideos((prev) => [created, ...prev]);
      setPublishedVideo(created);
      setTitle('');
      setDescription('');
      setVideoFile(null);
      setVideoDurationSeconds(null);
      setThumbFile(null);
    } catch (err) {
      setUploadError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell title="Creator studio">
      <div className="max-w-5xl flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-sm">
          <Link
            to="/learning/courses"
            className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <MaterialIcon name="arrow_back" size="md" />
            <span>Back to Watch</span>
          </Link>
        </div>

        <Tabs
          activeId={activeTab}
          onChange={handleTabChange}
          items={[
            { id: 'profile', label: 'Creator profile', icon: 'person' },
            { id: 'upload', label: 'Upload video', icon: 'cloud_upload' },
          ]}
        />

        {error && <ErrorBanner title="Could not load creator catalog" message={error} onRetry={loadCatalog} />}

        {activeTab === 'profile' ? (
          loading ? (
            <LoadingSkeleton rows={4} />
          ) : (
            <div className="flex flex-col gap-gutter-lg">
              {videoActionError && (
                <ErrorBanner title="Could not delete video" message={videoActionError} />
              )}
              {/* Creator Header Card */}
              <Card
                surface="low"
                padding="lg"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <Avatar
                    src={creatorInfo.avatarUrl}
                    name={creatorInfo.displayName}
                    size="xl"
                  />
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface break-words">
                        {creatorInfo.displayName}
                      </h2>
                      <Badge variant="neutral">
                        {creatorInfo.primaryRole === 'mentor' ? 'Mentor' : 'Creator'}
                      </Badge>
                    </div>
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      @{creatorInfo.username} · {creatorVideos.length}{' '}
                      {creatorVideos.length === 1 ? 'lesson' : 'lessons'} ·{' '}
                      {formatViews(totalViews)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                  {creatorInfo.id !== user?.id && (
                    <Button
                      type="button"
                      variant={isSubscribed ? 'secondary' : 'primary'}
                      onClick={() => void handleToggleSubscribe()}
                    >
                      {isSubscribed ? 'Subscribed' : 'Subscribe'}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => handleTabChange('upload')}
                  >
                    <MaterialIcon name="add" size="md" />
                    <span>New upload</span>
                  </Button>
                </div>
              </Card>

              {creatorVideos.length === 0 ? (
                <EmptyState
                  icon="video_library"
                  title="No published videos yet"
                  description="Upload your first workshop walkthrough or coding demo to share with the TechTotsGen ecosystem."
                  action={
                    <Button variant="primary" onClick={() => handleTabChange('upload')}>
                      Upload first video
                    </Button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                  {creatorVideos.map((vid) => {
                    const canDelete = !isConfigured || (user && vid.creatorId === user.id);
                    const confirming = confirmDeleteId === vid.id;
                    return (
                      <Card
                        key={vid.id}
                        surface="low"
                        padding="none"
                        className="overflow-hidden flex flex-col h-full"
                      >
                        <Link to={`/learning/courses/${vid.id}`} className="block">
                          <div className="relative aspect-video bg-light-surface-container dark:bg-dark-surface-container">
                            {(() => {
                              const safeThumb = sanitizeMediaUrl(vid.thumbnailUrl);
                              return safeThumb ? (
                                <img
                                  src={safeThumb}
                                  alt={vid.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <MaterialIcon name="smart_display" size="xl" />
                                </div>
                              );
                            })()}
                            <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-dark-surface-container-lowest/90 text-dark-on-surface font-mono text-mono-sm tabular-nums">
                              {formatDuration(vid.durationSeconds)}
                            </span>
                          </div>
                        </Link>
                        <div className="p-gutter-md flex flex-col gap-1 flex-1">
                          <Link to={`/learning/courses/${vid.id}`} className="hover:underline">
                            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface line-clamp-2">
                              {vid.title}
                            </h3>
                          </Link>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {formatViews(vid.viewsCount)} · {formatRelativeTime(vid.createdAt)}
                          </span>
                          {canDelete &&
                            (confirming ? (
                              <div className="flex flex-wrap items-center gap-gutter-xs pt-1">
                                <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                                  Delete this video?
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  disabled={deletingId === vid.id}
                                  onClick={() => void handleDeleteVideo(vid)}
                                >
                                  {deletingId === vid.id ? 'Deleting...' : 'Delete'}
                                </Button>
                              </div>
                            ) : (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="mt-auto self-start"
                                aria-label={`Delete ${vid.title}`}
                                onClick={() => setConfirmDeleteId(vid.id)}
                              >
                                <MaterialIcon name="delete_outline" size="sm" />
                                <span>Delete</span>
                              </Button>
                            ))}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )
        ) : (
          <Card surface="low" padding="lg">
            <form onSubmit={handlePublish} className="flex flex-col gap-gutter-md" noValidate>
              <div className="flex flex-col gap-0.5">
                <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Publish a Watch lesson
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Upload youth-safe STEM, coding, design, or Bible study videos directly to TechTotsGen Watch.
                </p>
              </div>

              {publishedVideo && (
                <div className="flex flex-col gap-gutter-xs">
                  <SuccessBanner
                    title="Video published"
                    message={`"${publishedVideo.title}" is now live in the Watch catalog.`}
                  />
                  <div>
                    <Link
                      to={`/learning/courses/${publishedVideo.id}`}
                      className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline"
                    >
                      Open published video player
                    </Link>
                  </div>
                </div>
              )}

              {uploadError && <ErrorBanner title="Upload error" message={uploadError} />}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs p-gutter-md rounded-lg border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container cursor-pointer hover:border-light-primary dark:hover:border-dark-primary transition-colors">
                  <div className="flex items-center gap-gutter-xs font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    <MaterialIcon name="movie" size="md" className="text-light-primary dark:text-dark-primary" />
                    <span>Video file (MP4, WebM, MOV · max 50 MB)</span>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {videoFile
                      ? `${videoFile.name} (${(videoFile.size / (1024 * 1024)).toFixed(1)} MB${
                          videoDurationSeconds !== null
                            ? ` · ${formatDuration(videoDurationSeconds)}`
                            : ''
                        })`
                      : 'Choose video file from device'}
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="sr-only"
                    onChange={(e) => {
                      const picked = e.target.files?.[0] ?? null;
                      setVideoFile(picked);
                      probeVideoDuration(picked);
                    }}
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs p-gutter-md rounded-lg border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container cursor-pointer hover:border-light-primary dark:hover:border-dark-primary transition-colors">
                  <div className="flex items-center gap-gutter-xs font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    <MaterialIcon name="image" size="md" className="text-light-primary dark:text-dark-primary" />
                    <span>Cover thumbnail (JPG, PNG, WebP)</span>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {thumbFile ? thumbFile.name : 'Optional 16:9 poster image'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const picked = e.target.files?.[0] ?? null;
                      setThumbFile(picked);
                      if (picked) {
                        setThumbPreviewUrl(URL.createObjectURL(picked));
                      }
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                <div className="md:col-span-2">
                  <Input
                    label="Lesson title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Soldering Safe Breadboard Headers"
                    required
                  />
                </div>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Category
                  </span>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(
                        e.target.value as 'stem' | 'coding' | 'design' | 'faith' | 'general',
                      )
                    }
                    className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                  >
                    <option value="stem">STEM &amp; Robotics</option>
                    <option value="coding">Coding &amp; Python</option>
                    <option value="design">UI &amp; Creative Design</option>
                    <option value="faith">Faith &amp; Scripture</option>
                    <option value="general">General Makers</option>
                  </select>
                </label>
              </div>

              <Textarea
                label="Lesson summary &amp; learning goals"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what learners will build or discover during this video..."
              />

              <div className="flex flex-wrap justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                <Link to="/learning/courses">
                  <Button type="button" variant="ghost">
                    Cancel
                  </Button>
                </Link>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting ? 'Publishing...' : 'Publish video'}
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
