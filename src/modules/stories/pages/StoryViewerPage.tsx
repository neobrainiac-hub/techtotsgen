import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Avatar, Button, ErrorBanner, MaterialIcon } from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  deleteStory,
  fetchStoryGroup,
  formatStoryTimeLeft,
  isStoryActive,
  STORY_IMAGE_DURATION_MS,
  type StoryGroup,
} from '../../../services/storiesService';

export function StoryViewerPage() {
  const { authorId } = useParams<{ authorId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [group, setGroup] = useState<StoryGroup | null>(null);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [muted, setMuted] = useState(true);
  const [videoDuration, setVideoDuration] = useState<number | null>(null);

  const close = useCallback(() => navigate('/home'), [navigate]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchStoryGroup(authorId ?? '')
      .then((result) => {
        if (!active) return;
        setGroup(result);
        setIndex(0);
      })
      .catch((err) => {
        if (active) setError(formatAuthError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authorId]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const stories = (group?.stories ?? []).filter((story) => isStoryActive(story.expiresAt));
  const current = stories[index] ?? null;
  const isOwn = Boolean(group && user?.id === group.authorId);

  const goNext = useCallback(() => {
    if (index + 1 < stories.length) {
      setIndex(index + 1);
      return;
    }
    close();
  }, [close, index, stories.length]);

  const goPrev = useCallback(() => {
    setIndex((prev) => Math.max(0, prev - 1));
  }, []);

  useEffect(() => {
    setVideoDuration(null);
  }, [current?.id]);

  useEffect(() => {
    if (!current || current.mediaType !== 'image') return;
    const timer = setTimeout(goNext, STORY_IMAGE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [current, goNext]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowRight') goNext();
      if (event.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [close, goNext, goPrev]);

  const handleDelete = async () => {
    if (!current || !group || !user) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteStory(current.id, user.id);
      const remaining = group.stories.filter((story) => story.id !== current.id);
      if (remaining.length === 0) {
        close();
        return;
      }
      setGroup({ ...group, stories: remaining });
      setIndex((prev) => Math.min(prev, remaining.length - 1));
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950 text-white flex items-center justify-center">
        <p className="font-body text-body-md text-white/70">Loading story…</p>
      </div>
    );
  }

  if (error && !group) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col items-center justify-center gap-gutter-md p-gutter-lg">
        <ErrorBanner title="Story unavailable" message={error} />
        <Button variant="secondary" onClick={close}>
          Back to home
        </Button>
      </div>
    );
  }

  if (!group || !current) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col items-center justify-center gap-gutter-md p-gutter-lg text-center">
        <MaterialIcon name="hourglass_disabled" size="xl" className="text-white/70" />
        <h1 className="font-title text-title-lg">This story is no longer available</h1>
        <p className="font-body text-body-sm text-white/70 max-w-sm">
          Stories disappear 24 hours after they are posted.
        </p>
        <Button variant="secondary" onClick={close}>
          Back to home
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col">
      <div className="px-3 pt-3 flex items-center gap-1" aria-label="Story progress">
        {stories.map((story, storyIndex) => (
          <div key={story.id} className="h-0.5 flex-1 rounded-full bg-white/30 overflow-hidden">
            <div
              className={
                storyIndex < index
                  ? 'h-full w-full bg-white'
                  : storyIndex === index
                    ? 'h-full bg-white story-progress-active'
                    : 'h-full w-0'
              }
              style={
                storyIndex === index
                  ? {
                      animationDuration:
                        current.mediaType === 'video' && videoDuration
                          ? `${videoDuration}s`
                          : `${STORY_IMAGE_DURATION_MS}ms`,
                    }
                  : undefined
              }
            />
          </div>
        ))}
      </div>

      <div className="px-3 py-2 flex items-center gap-2">
        <Avatar src={group.author.avatarUrl} name={group.author.displayName} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="font-label text-label-lg truncate">{group.author.displayName}</p>
          <p className="font-body text-body-sm text-white/70">
            {formatStoryTimeLeft(current.expiresAt)} · 24-hour story
          </p>
        </div>
        {isOwn && (
          <Button
            variant="icon"
            size="sm"
            onClick={handleDelete}
            disabled={deleting}
            aria-label="Delete this story"
            className="text-white/80 hover:text-white"
          >
            <MaterialIcon name="delete" size="md" />
          </Button>
        )}
        <Button
          variant="icon"
          size="sm"
          onClick={close}
          aria-label="Close stories"
          className="text-white/80 hover:text-white"
        >
          <MaterialIcon name="close" size="md" />
        </Button>
      </div>

      {error && (
        <div className="px-3 pb-2">
          <ErrorBanner title="Story problem" message={error} />
        </div>
      )}

      <div className="relative flex-1 min-h-0">
        {current.mediaType === 'video' ? (
          <video
            key={current.id}
            src={current.mediaUrl}
            autoPlay
            playsInline
            muted={muted}
            onEnded={goNext}
            onLoadedMetadata={(event) => setVideoDuration(event.currentTarget.duration)}
            className="absolute inset-0 w-full h-full object-contain bg-black"
          />
        ) : (
          <img
            key={current.id}
            src={current.mediaUrl}
            alt={`Story shared by ${group.author.displayName}`}
            className="absolute inset-0 w-full h-full object-contain bg-black"
          />
        )}

        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous story"
          className="absolute left-0 top-0 h-full w-2/5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70"
        />
        <button
          type="button"
          onClick={goNext}
          aria-label="Next story"
          className="absolute right-0 top-0 h-full w-3/5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70"
        />

        {current.mediaType === 'video' && (
          <button
            type="button"
            onClick={() => setMuted((prev) => !prev)}
            aria-label={muted ? 'Unmute story video' : 'Mute story video'}
            className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-black/60 text-white inline-flex items-center justify-center cursor-pointer"
          >
            <MaterialIcon name={muted ? 'volume_off' : 'volume_up'} size="md" />
          </button>
        )}
      </div>
    </div>
  );
}
