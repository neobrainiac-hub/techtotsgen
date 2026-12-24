import { MaterialIcon } from '../../../components/ui';

interface BiblePlaybackControlsProps {
  isPlaying: boolean;
  isBuffering: boolean;
  progressPercent: number;
  notice: string | null;
  canPrev: boolean;
  canNext: boolean;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
}

const RING_RADIUS = 29;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Floating chapter controls centred near the bottom of the reader: previous
 * chapter, play/pause audio with a circular progress ring, next chapter.
 */
export function BiblePlaybackControls({
  isPlaying,
  isBuffering,
  progressPercent,
  notice,
  canPrev,
  canNext,
  onToggle,
  onPrev,
  onNext,
}: BiblePlaybackControlsProps) {
  const clampedProgress = Math.min(100, Math.max(0, progressPercent));
  const dashOffset = RING_CIRCUMFERENCE * (1 - clampedProgress / 100);

  const sideButtonClass =
    'w-12 h-12 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/95 dark:bg-dark-surface-container/95 backdrop-blur text-light-on-surface dark:text-dark-on-surface shadow-lg flex items-center justify-center cursor-pointer transition-colors hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary';

  return (
    <div className="fixed bottom-[76px] lg:bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 pointer-events-none">
      {notice && (
        <p className="pointer-events-auto max-w-[280px] rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container px-3 py-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shadow-md text-center">
          {notice}
        </p>
      )}

      <div className="pointer-events-auto flex items-center gap-5">
        <button
          type="button"
          disabled={!canPrev}
          onClick={onPrev}
          aria-label="Previous chapter"
          className={sideButtonClass}
        >
          <MaterialIcon name="chevron_left" size="lg" />
        </button>

        <button
          type="button"
          onClick={onToggle}
          aria-label={isPlaying ? 'Pause Bible audio' : 'Play Bible audio'}
          title={isPlaying ? 'Pause Bible audio' : 'Play Bible audio'}
          className="relative w-16 h-16 rounded-full bg-light-surface/95 dark:bg-dark-surface-container/95 backdrop-blur text-light-on-surface dark:text-dark-on-surface shadow-xl flex items-center justify-center cursor-pointer transition-transform duration-state-change hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
        >
          <svg
            viewBox="0 0 64 64"
            className="absolute inset-0 w-full h-full -rotate-90 text-light-primary dark:text-dark-primary"
            aria-hidden="true"
          >
            <circle
              cx="32"
              cy="32"
              r={RING_RADIUS}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.25"
              strokeWidth="3"
            />
            <circle
              cx="32"
              cy="32"
              r={RING_RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-300 ease-linear"
            />
          </svg>
          <MaterialIcon
            name={isBuffering ? 'hourglass_top' : isPlaying ? 'pause' : 'play_arrow'}
            size="xl"
            className="relative"
          />
        </button>

        <button
          type="button"
          disabled={!canNext}
          onClick={onNext}
          aria-label="Next chapter"
          className={sideButtonClass}
        >
          <MaterialIcon name="chevron_right" size="lg" />
        </button>
      </div>
    </div>
  );
}
