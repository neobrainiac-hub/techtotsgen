import type { CSSProperties } from 'react';

interface DigitParticle {
  id: number;
  char: '0' | '1';
  x: number;
  y: number;
  size: number;
  delay: number;
  dur: number;
  peak: number;
  spread: number;
}

/**
 * Deterministic scatter of binary digits around the centre of the screen.
 * Coordinates are in vmin so the burst scales with the viewport.
 */
function createParticles({
  count,
  seed,
  minRadius,
  maxRadius,
  delayBase,
  delayJitter,
  dur,
  spread,
  peak,
}: {
  count: number;
  seed: number;
  minRadius: number;
  maxRadius: number;
  delayBase: number;
  delayJitter: number;
  dur: number;
  spread: number;
  peak: number;
}): DigitParticle[] {
  let state = seed;
  const rand = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };

  return Array.from({ length: count }, (_, index) => {
    const angle = rand() * Math.PI * 2;
    const radius = minRadius + rand() * (maxRadius - minRadius);
    const round = (value: number) => Math.round(value * 100) / 100;
    return {
      id: index,
      char: rand() > 0.5 ? '1' : '0',
      x: round(Math.cos(angle) * radius),
      y: round(Math.sin(angle) * radius),
      size: round(0.62 + rand() * 0.55),
      delay: Math.round(delayBase + rand() * delayJitter),
      dur,
      peak: round(peak * (0.6 + rand() * 0.6)),
      spread,
    };
  });
}

// Stage one: digits emerge around the M + TECH TOTS mark, then burst outward.
const STAGE_ONE_DIGITS = createParticles({
  count: 32,
  seed: 7,
  minRadius: 4,
  maxRadius: 22,
  delayBase: 0,
  delayJitter: 170,
  dur: 1500,
  spread: 2.05,
  peak: 0.55,
});

// Stage two: digits emerge around the TechTotsGen wordmark, then spread outward.
const STAGE_TWO_DIGITS = createParticles({
  count: 28,
  seed: 23,
  minRadius: 10,
  maxRadius: 26,
  delayBase: 1440,
  delayJitter: 180,
  dur: 1150,
  spread: 1.55,
  peak: 0.5,
});

function DigitLayer({ particles }: { particles: DigitParticle[] }) {
  return (
    <div aria-hidden="true" className="absolute inset-0">
      {particles.map((particle) => (
        <span
          key={particle.id}
          className="binary-digit"
          style={
            {
              '--x': `${particle.x}vmin`,
              '--y': `${particle.y}vmin`,
              '--spread': particle.spread,
              '--delay': `${particle.delay}ms`,
              '--dur': `${particle.dur}ms`,
              '--peak': particle.peak,
              fontSize: `${particle.size}rem`,
            } as CSSProperties
          }
        >
          {particle.char}
        </span>
      ))}
    </div>
  );
}

/**
 * The app's loading screen: a white canvas where binary digits gather around
 * the existing M + TECH TOTS mark, burst outward, and hand over to the
 * TechTotsGen wordmark with its tagline. Purely presentational and stays up
 * until the caller removes it.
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
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-white ${className}`}
    >
      <DigitLayer particles={STAGE_ONE_DIGITS} />

      {/* Existing M + TECH TOTS identity */}
      <img
        src="/assets/aistudio/screen_8b224fba.jpeg"
        alt=""
        aria-hidden="true"
        className="binary-logo"
      />

      <DigitLayer particles={STAGE_TWO_DIGITS} />

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <h1
          aria-label="TechTotsGen"
          className="binary-wordmark font-display text-[clamp(1.7rem,7.5vw,3.2rem)] font-bold leading-none tracking-tight text-neutral-900"
        >
          TechTotsGen
        </h1>
        <p className="binary-tagline mt-4 max-w-xs font-body text-[0.68rem] font-medium uppercase tracking-[0.32em] text-neutral-500 sm:text-[0.76rem]">
          Sparking Curiosity, Building the Future.
        </p>
      </div>
    </div>
  );
}
