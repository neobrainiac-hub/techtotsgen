import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  Tabs,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import { formatRelativeTime, sanitizeMediaUrl } from '../../../services/socialService';
import {
  fetchWatchCatalog,
  formatDuration,
  formatViews,
  toggleSaveVideo,
} from '../../../services/watchService';
import type { PlaylistSummary, VideoItem } from '../../../types/domain';

type WatchTab = 'discover' | 'saved' | 'playlists';

const WATCH_CATEGORIES = [
  { id: 'all', label: 'All topics' },
  { id: 'stem', label: 'STEM' },
  { id: 'coding', label: 'Coding' },
  { id: 'design', label: 'Design' },
  { id: 'faith', label: 'Faith' },
] as const;

export function WatchHomePage() {
  const { user, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<WatchTab>('discover');
  const [category, setCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  const loadWatch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWatchCatalog(user?.id ?? null);
      setVideos(res.videos);
      setPlaylists(res.playlists);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadWatch();
  }, [loadWatch]);

  const handleToggleSave = async (video: VideoItem) => {
    if (isConfigured && !user) {
      navigate('/auth/signin?next=/watch');
      return;
    }

    const nextSaved = !video.viewerHasSaved;
    setVideos((prev) =>
      prev.map((v) => (v.id === video.id ? { ...v, viewerHasSaved: nextSaved } : v)),
    );

    if (isConfigured && user) {
      try {
        await toggleSaveVideo(video.id, user.id, video.viewerHasSaved);
      } catch (err) {
        setError(formatAuthError(err));
        void loadWatch();
      }
    }
  };

  const savedVideos = useMemo(
    () => videos.filter((v) => v.viewerHasSaved),
    [videos],
  );

  const visibleVideos = useMemo(() => {
    const base = activeTab === 'saved' ? savedVideos : videos;
    const q = searchQuery.trim().toLowerCase();
    return base.filter((v) => {
      const catMatch = category === 'all' || v.category.toLowerCase() === category;
      const textMatch =
        !q ||
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.creator.displayName.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [activeTab, category, savedVideos, searchQuery, videos]);

  return (
    <AppShell
      title="Courses & classes"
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
      <div className="max-w-6xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Watch &amp; Learn
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Curated STEM workshops, design breakdowns, and builder tutorials from mentors.
            </p>
          </div>

          <div className="w-full md:w-72">
            <Input
              icon="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search lessons or creators..."
              aria-label="Search videos"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <Tabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as WatchTab)}
            items={[
              { id: 'discover', label: 'Discover', icon: 'smart_display', count: videos.length },
              { id: 'saved', label: 'Saved videos', icon: 'bookmark', count: savedVideos.length },
              { id: 'playlists', label: 'Playlists', icon: 'playlist_play', count: playlists.length },
            ]}
          />

          {activeTab !== 'playlists' && (
            <div
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full sm:flex-wrap pb-0.5"
              role="group"
              aria-label="Category filter"
            >
              {WATCH_CATEGORIES.map((item) => {
                const active = category === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCategory(item.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                      active
                        ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container border-transparent'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {error && <ErrorBanner title="Could not load Watch library" message={error} onRetry={loadWatch} />}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : activeTab === 'playlists' ? (
          playlists.length === 0 ? (
            <EmptyState
              icon="playlist_play"
              title="No playlists yet"
              description="Open any lesson and choose Save to playlist to organize a learning track."
              action={
                <Button variant="primary" onClick={() => setActiveTab('discover')}>
                  Explore lessons
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              {playlists.map((pl) => {
                const plVideos = pl.videoIds
                  .map((id) => videos.find((v) => v.id === id))
                  .filter((v): v is VideoItem => Boolean(v));
                const leadThumb = sanitizeMediaUrl(plVideos[0]?.thumbnailUrl);
                return (
                  <Card key={pl.id} surface="low" padding="lg" className="flex flex-col gap-gutter-md">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-1 min-w-0">
                        <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
                          {pl.title}
                        </h3>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {plVideos.length} {plVideos.length === 1 ? 'lesson' : 'lessons'} ·{' '}
                          {pl.isPublic ? 'Public playlist' : 'Private playlist'}
                        </span>
                      </div>
                      <Badge variant="neutral">{pl.isPublic ? 'Public' : 'Private'}</Badge>
                    </div>

                    {leadThumb && (
                      <div className="aspect-video rounded-lg overflow-hidden bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                        <img
                          src={leadThumb}
                          alt={pl.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <div className="flex flex-col gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
                      {plVideos.length === 0 ? (
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          No videos added to this playlist yet.
                        </span>
                      ) : (
                        plVideos.map((vid) => (
                          <Link
                            key={vid.id}
                            to={`/learning/courses/${vid.id}`}
                            className="flex items-center justify-between gap-gutter-sm py-1.5 px-2 rounded hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
                          >
                            <div className="flex items-center gap-gutter-xs min-w-0">
                              <MaterialIcon
                                name="play_circle"
                                size="sm"
                                className="text-light-primary dark:text-dark-primary shrink-0"
                              />
                              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                                {vid.title}
                              </span>
                            </div>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                              {formatDuration(vid.durationSeconds)}
                            </span>
                          </Link>
                        ))
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )
        ) : visibleVideos.length === 0 ? (
          <EmptyState
            icon={activeTab === 'saved' ? 'bookmark_border' : 'smart_display'}
            title={
              activeTab === 'saved'
                ? 'No saved videos yet'
                : 'No lessons match your filters'
            }
            description={
              activeTab === 'saved'
                ? 'Bookmark lessons from Watch Discover so you can revisit them quickly.'
                : 'Try clearing the search bar or switching back to all topics.'
            }
            action={
              activeTab === 'saved' ? (
                <Button variant="primary" onClick={() => setActiveTab('discover')}>
                  Browse Discover
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setCategory('all');
                    setSearchQuery('');
                  }}
                >
                  Reset filters
                </Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            {visibleVideos.map((video) => {
              const thumbFailed = failedThumbIds[video.id];
              return (
                <Card
                  key={video.id}
                  surface="low"
                  padding="none"
                  interactive
                  className="flex flex-col overflow-hidden"
                >
                  <Link
                    to={`/learning/courses/${video.id}`}
                    className="relative aspect-video bg-light-surface-container dark:bg-dark-surface-container overflow-hidden block group"
                  >
                    {(() => {
                      const safeThumb = sanitizeMediaUrl(video.thumbnailUrl);
                      return safeThumb && !thumbFailed ? (
                        <img
                          src={safeThumb}
                          alt={video.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedThumbIds((prev) => ({ ...prev, [video.id]: true }))
                          }
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <MaterialIcon
                          name="smart_display"
                          size="xl"
                          className="text-light-primary dark:text-dark-primary"
                        />
                      </div>
                      );
                    })()}
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-dark-surface-container-lowest/90 text-dark-on-surface font-mono text-mono-sm tabular-nums">
                      {formatDuration(video.durationSeconds)}
                    </span>
                  </Link>

                  <div className="p-gutter-md flex-1 flex flex-col justify-between gap-gutter-sm">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-start justify-between gap-gutter-xs">
                        <Link
                          to={`/learning/courses/${video.id}`}
                          className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary line-clamp-2"
                        >
                          {video.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleToggleSave(video)}
                          aria-label={video.viewerHasSaved ? 'Remove saved video' : 'Save video'}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary cursor-pointer shrink-0"
                        >
                          <MaterialIcon
                            name={video.viewerHasSaved ? 'bookmark' : 'bookmark_border'}
                            size="md"
                            filled={video.viewerHasSaved}
                            className={
                              video.viewerHasSaved
                                ? 'text-light-primary dark:text-dark-primary'
                                : ''
                            }
                          />
                        </button>
                      </div>

                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {formatViews(video.viewsCount)} · {formatRelativeTime(video.createdAt)} ·{' '}
                        <span className="uppercase">{video.category}</span>
                      </span>
                    </div>

                    <Link
                      to={`/learning/studio?creator=${video.creatorId}`}
                      className="flex items-center gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant hover:opacity-85"
                    >
                      <Avatar
                        src={video.creator.avatarUrl}
                        name={video.creator.displayName}
                        size="sm"
                      />
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {video.creator.displayName}
                      </span>
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
