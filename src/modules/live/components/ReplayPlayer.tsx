import { useCallback, useEffect, useRef, useState } from 'react';
import { MaterialIcon } from '../../../components/ui';

const SKIP_SECONDS = 10;

export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

interface ReplayPlayerProps {
  src: string;
  poster?: string | null;
  title?: string;
}

/**
 * In-app session replay player with explicit play/pause, 10-second rewind and
 * forward controls, plus a seek bar — so downloaded recordings are scrubbable.
 */
export function ReplayPlayer({ src, poster, title = 'Session replay' }: ReplayPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      // A blocked autoplay is not a broken recording; stay paused.
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, []);

  const skip = useCallback((delta: number) => {
    const video = videoRef.current;
    if (!video) return;
    const max = Number.isFinite(video.duration) ? video.duration : 0;
    const next = Math.min(Math.max(0, video.currentTime + delta), max);
    video.currentTime = next;
    setCurrentTime(next);
  }, []);

  const handleSeek = (value: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = value;
    setCurrentTime(value);
  };

  useEffect(() => {
    setFailed(false);
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [src]);

  const controlButton =
    'inline-flex items-center justify-center w-10 h-10 rounded-full text-white hover:bg-white/15 cursor-pointer transition-colors';

  return (
    <div className="flex flex-col rounded-xl overflow-hidden bg-black border border-light-outline-variant dark:border-dark-outline-variant">
      <div className="relative">
        <video
          ref={videoRef}
          src={src}
          poster={poster ?? undefined}
          preload="metadata"
          playsInline
          className="block w-full max-h-[70dvh] bg-black"
          onClick={togglePlay}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) =>
            setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)
          }
          onDurationChange={(e) =>
            setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)
          }
          onEnded={() => setPlaying(false)}
          onError={() => setFailed(true)}
        />
        {!playing && !failed && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label={`Play ${title}`}
            className="absolute inset-0 flex items-center justify-center bg-black/25 cursor-pointer"
          >
            <span className="w-16 h-16 rounded-full bg-white/90 text-slate-900 flex items-center justify-center">
              <MaterialIcon name="play_arrow" size="xl" />
            </span>
          </button>
        )}
        {failed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/70 text-white text-center p-gutter-md">
            <MaterialIcon name="error" size="lg" />
            <span className="font-body text-body-sm">
              This recording could not be played in your browser.
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 px-gutter-md pb-gutter-md pt-1">
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(currentTime, duration || 0)}
          onChange={(e) => handleSeek(Number(e.target.value))}
          aria-label="Seek recording"
          className="w-full accent-light-primary dark:accent-dark-primary cursor-pointer"
        />
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => skip(-SKIP_SECONDS)}
              aria-label="Back 10 seconds"
              title="Back 10 seconds"
              className={controlButton}
            >
              <MaterialIcon name="replay_10" size="md" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause recording' : 'Play recording'}
              aria-pressed={playing}
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white text-slate-900 hover:bg-white/90 cursor-pointer transition-colors"
            >
              <MaterialIcon name={playing ? 'pause' : 'play_arrow'} size="md" />
            </button>
            <button
              type="button"
              onClick={() => skip(SKIP_SECONDS)}
              aria-label="Forward 10 seconds"
              title="Forward 10 seconds"
              className={controlButton}
            >
              <MaterialIcon name="forward_10" size="md" />
            </button>
          </div>
          <span className="font-mono text-[12px] tabular-nums text-white/85">
            {formatClock(currentTime)} / {formatClock(duration)}
          </span>
        </div>
      </div>
    </div>
  );
}
