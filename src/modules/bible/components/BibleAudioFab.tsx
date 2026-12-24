import { MaterialIcon } from '../../../components/ui';

interface BibleAudioFabProps {
  isPlaying: boolean;
  isBuffering: boolean;
  progressPercent: number;
  notice: string | null;
  onToggle: () => void;
}

const RING_RADIUS = 29;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Floating audio control pinned to the bottom-right of the reader. The ring
 * around the button fills as the chapter audio progresses.
 */
export function BibleAudioFab({
  isPlaying,
  isBuffering,
  progressPercent,
  notice,
  onToggle,
}: BibleAudioFabProps) {
  const clampedProgress = Math.min(100, Math.max(0, progressPercent));
  const dashOffset = RING_CIRCUMFERENCE * (1 - clampedProgress / 100);

  return (
    <div className="fixed bottom-24 right-4 lg:bottom-6 lg:right-6 z-40 flex flex-col items-end gap-2">
      {notice && (
        <p className="max-w-[260px] rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container px-3 py-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shadow-md">
          {notice}
        </p>
      )}

      <button
        type="button"
        onClick={onToggle}
        aria-label={isPlaying ? 'Pause Bible audio' : 'Play Bible audio'}
        title={isPlaying ? 'Pause Bible audio' : 'Play Bible audio'}
        className="relative w-16 h-16 rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container shadow-xl flex items-center justify-center cursor-pointer transition-transform duration-state-change hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus-visible:ring-offset-2"
      >
        <svg
          viewBox="0 0 64 64"
          className="absolute inset-0 w-full h-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="32"
            r={RING_RADIUS}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.3"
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
    </div>
  );
}
