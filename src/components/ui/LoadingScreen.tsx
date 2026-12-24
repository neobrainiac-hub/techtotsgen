import type { CSSProperties } from 'react';

const WORDMARK = 'TECHTOTSGEN'.split('');
const ORIGINS = ['top', 'right', 'bottom', 'left'] as const;
const JITTER_X = [18, -22, 14, -18, 24, -14, 20, -24, 12, -16, 16];
const JITTER_Y = [-10, 16, -14, 12, -18, 14, -12, 18, -16, 10, -12];

/**
 * Each letter is a puzzle piece that flies in scattered from one of four
 * angles (top, right, bottom, left) and snaps into the wordmark.
 */
const PIECES = WORDMARK.map((letter, index) => {
  const origin = ORIGINS[index % ORIGINS.length];
  const jitterX = JITTER_X[index];
  const jitterY = JITTER_Y[index];
  const from = {
    top: { x: `${jitterX}px`, y: '-88vmax', rot: -16 },
    right: { x: '88vmax', y: `${jitterY}px`, rot: 18 },
    bottom: { x: `${jitterX}px`, y: '88vmax', rot: 14 },
    left: { x: '-88vmax', y: `${jitterY}px`, rot: -18 },
  }[origin];

  return {
    letter,
    origin,
    jitterX,
    jitterY,
    from,
    delay: 70 + index * 42,
  };
});

/**
 * The app's loading screen. Purely presentational and stays up until the
 * caller removes it — used while a session or connection is being restored.
 */
export function LoadingScreen({
  label = 'Loading TechTotsGen',
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label={label}
      aria-live="polite"
      data-testid="app-loading-screen"
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#05070C] ${className}`}
    >
      <div aria-hidden="true" className="absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 animate-splash-breathe rounded-full bg-[#1D4ED8]/25 blur-[140px]" />
        <div className="absolute left-[16%] top-[20%] h-[18rem] w-[18rem] animate-aurora rounded-full bg-[#7C3AED]/20 blur-[110px]" />
        <div className="absolute bottom-[14%] right-[12%] h-[16rem] w-[16rem] animate-aurora-reverse rounded-full bg-[#22D3EE]/15 blur-[110px]" />
        <div className="splash-grid absolute inset-0" />
        <div className="animate-splash-orbit absolute left-1/2 top-1/2 h-[42rem] w-[42rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,rgba(96,165,250,0.16)_38deg,transparent_88deg,transparent_180deg,rgba(167,139,250,0.14)_218deg,transparent_268deg)] blur-[36px]" />
        <div className="absolute inset-0 bg-[radial-gradient(72%_58%_at_50%_50%,transparent_0%,#05070C_78%)]" />
      </div>

      <div className="relative flex flex-col items-center px-6 text-center">
        <h1
          aria-label="TechTotsGen"
          className="flex items-center justify-center gap-[0.22em] font-display text-[clamp(1.2rem,5.4vw,2.6rem)] font-bold uppercase leading-none"
        >
          {PIECES.map((piece) => (
            <span
              key={`${piece.letter}-${piece.origin}-${piece.delay}`}
              aria-hidden="true"
              data-origin={piece.origin}
              className="puzzle-piece puzzle-tile"
              style={
                {
                  '--from-x': piece.from.x,
                  '--from-y': piece.from.y,
                  '--from-rot': `${piece.from.rot}deg`,
                  '--jitter-x': `${piece.jitterX}px`,
                  '--jitter-y': `${piece.jitterY}px`,
                  '--piece-delay': `${piece.delay}ms`,
                } as CSSProperties
              }
            >
              <span className="bg-gradient-to-b from-white via-[#E4EDFF] to-[#8FB2FF] bg-clip-text text-transparent">
                {piece.letter}
              </span>
            </span>
          ))}
        </h1>

        <span aria-hidden="true" className="puzzle-rule mt-6 h-px w-44 bg-gradient-to-r from-transparent via-white/55 to-transparent" />

        <p className="puzzle-tagline mt-5 max-w-xs font-body text-[0.7rem] uppercase tracking-[0.32em] text-white/55 sm:text-xs">
          Sparking Curiosity, Building the Future.
        </p>

        <div aria-hidden="true" className="puzzle-progress mt-10 h-[2px] w-40 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-full origin-left animate-splash-progress rounded-full bg-gradient-to-r from-[#60A5FA] via-[#A78BFA] to-[#22D3EE]" />
        </div>
      </div>
    </div>
  );
}
