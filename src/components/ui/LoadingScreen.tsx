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
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#04060B] ${className}`}
    >
      <div aria-hidden="true" className="absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_-10%,#0C1830_0%,#070B14_42%,#04060B_78%)]" />
        <div className="absolute left-1/2 top-1/2 h-[38rem] w-[38rem] -translate-x-1/2 -translate-y-1/2 animate-splash-breathe rounded-full bg-[#1D4ED8]/25 blur-[150px]" />
        <div className="absolute left-[14%] top-[16%] h-[20rem] w-[20rem] animate-aurora rounded-full bg-[#7C3AED]/20 blur-[120px]" />
        <div className="absolute bottom-[12%] right-[10%] h-[18rem] w-[18rem] animate-aurora-reverse rounded-full bg-[#22D3EE]/15 blur-[120px]" />
        <div className="splash-grid absolute inset-0 opacity-80" />
        <div className="animate-splash-orbit absolute left-1/2 top-1/2 h-[46rem] w-[46rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,rgba(96,165,250,0.16)_38deg,transparent_88deg,transparent_180deg,rgba(167,139,250,0.14)_218deg,transparent_268deg)] blur-[40px]" />
        <div className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(148,197,255,0.28),transparent)]" />
        <div className="splash-grain absolute inset-0" />
        <div className="absolute inset-0 bg-[radial-gradient(74%_60%_at_50%_50%,transparent_0%,rgba(4,6,11,0.85)_82%)]" />
        <span className="puzzle-corner absolute left-5 top-5 h-5 w-5 border-l border-t border-white/15 sm:left-8 sm:top-8" />
        <span className="puzzle-corner absolute right-5 top-5 h-5 w-5 border-r border-t border-white/15 sm:right-8 sm:top-8" />
        <span className="puzzle-corner absolute bottom-5 left-5 h-5 w-5 border-b border-l border-white/15 sm:bottom-8 sm:left-8" />
        <span className="puzzle-corner absolute bottom-5 right-5 h-5 w-5 border-b border-r border-white/15 sm:bottom-8 sm:right-8" />
      </div>

      <div className="relative flex flex-col items-center px-6 text-center">
        <div aria-hidden="true" className="puzzle-emblem relative mb-7 flex h-14 w-14 items-center justify-center">
          <span className="absolute -inset-5 rounded-full bg-[#2563EB]/35 blur-2xl" />
          <span className="puzzle-halo" />
          <img
            src="/assets/aistudio/screen_8b224fba.jpeg"
            alt=""
            className="relative h-14 w-14 rounded-2xl border border-white/15 object-contain p-0.5 shadow-[0_12px_30px_-10px_rgba(37,99,235,0.9),inset_0_1px_0_rgba(255,255,255,0.25)]"
          />
        </div>

        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <span className="puzzle-burst block h-[26rem] w-[26rem] rounded-full border border-[#60A5FA]/30 bg-[radial-gradient(circle,rgba(96,165,250,0.18)_0%,transparent_62%)]" />
          </div>

          <h1
            aria-label="TechTotsGen"
            className="puzzle-wordmark relative flex items-center justify-center gap-[0.18em] overflow-hidden font-display text-[clamp(1.2rem,5.4vw,2.6rem)] font-bold uppercase leading-none"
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
                <span className="bg-gradient-to-b from-white via-[#E8F0FF] to-[#93B4FF] bg-clip-text text-transparent">
                  {piece.letter}
                </span>
              </span>
            ))}
          </h1>
        </div>

        <span aria-hidden="true" className="puzzle-rule mt-6 flex items-center gap-3">
          <span className="h-px w-16 bg-gradient-to-r from-transparent to-white/45 sm:w-24" />
          <span className="h-1.5 w-1.5 rotate-45 bg-gradient-to-br from-[#93C5FD] to-[#A78BFA] shadow-[0_0_10px_rgba(96,165,250,0.9)]" />
          <span className="h-px w-16 bg-gradient-to-l from-transparent to-white/45 sm:w-24" />
        </span>

        <p className="puzzle-tagline mt-5 max-w-xs font-body text-[0.66rem] font-medium uppercase tracking-[0.34em] text-white/65 sm:text-[0.72rem]">
          Sparking Curiosity, Building the Future.
        </p>

        <div className="puzzle-progress mt-9 flex flex-col items-center gap-3">
          <div
            aria-hidden="true"
            className="relative h-[3px] w-48 overflow-hidden rounded-full bg-white/[0.08] ring-1 ring-white/10"
          >
            <div className="h-full w-full origin-left animate-splash-progress rounded-full bg-gradient-to-r from-[#60A5FA] via-[#A78BFA] to-[#22D3EE] shadow-[0_0_12px_rgba(96,165,250,0.9)]" />
          </div>
          <span
            aria-hidden="true"
            className="flex items-center gap-1.5 font-body text-[0.6rem] uppercase tracking-[0.3em] text-white/40"
          >
            Loading your space
            <span className="puzzle-dot h-1 w-1 rounded-full bg-[#93C5FD]" />
            <span className="puzzle-dot h-1 w-1 rounded-full bg-[#93C5FD]" style={{ animationDelay: '200ms' }} />
            <span className="puzzle-dot h-1 w-1 rounded-full bg-[#93C5FD]" style={{ animationDelay: '400ms' }} />
          </span>
        </div>
      </div>
    </div>
  );
}
