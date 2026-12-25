import { useEffect, useState, type CSSProperties } from 'react';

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
 * Coordinates are in vmin so the animation scales with the viewport.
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
      size: round(0.6 + rand() * 0.6),
      delay: Math.round(delayBase + rand() * delayJitter),
      dur,
      peak: round(peak * (0.55 + rand() * 0.6)),
      spread,
    };
  });
}

// Inward stream: digits drift in from the edges and dissolve near the centre.
const INWARD_DIGITS = createParticles({
  count: 36,
  seed: 7,
  minRadius: 5,
  maxRadius: 24,
  delayBase: 0,
  delayJitter: 650,
  dur: 2300,
  spread: 0.55,
  peak: 0.5,
});

// Outward ripple: digits emerge from the centre and spread into quiet dust.
const OUTWARD_DIGITS = createParticles({
  count: 30,
  seed: 23,
  minRadius: 9,
  maxRadius: 25,
  delayBase: 1500,
  delayJitter: 420,
  dur: 2000,
  spread: 1.85,
  peak: 0.42,
});

function DigitLayer({
  particles,
  variant,
}: {
  particles: DigitParticle[];
  variant: 'in' | 'out';
}) {
  return (
    <div aria-hidden="true" className="absolute inset-0">
      {particles.map((particle) => (
        <span
          key={particle.id}
          className={`binary-digit binary-digit--${variant}`}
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

const WORDMARK = 'TechTotsGen';
const DECODE_START_MS = 1750;
const DECODE_STAGGER_MS = 95;
const DECODE_STEP_MS = 45;

/**
 * The TechTotsGen wordmark resolves from binary noise: each character flickers
 * between 0/1 before locking into its final letter, left to right.
 */
function DecodingWordmark() {
  const [display, setDisplay] = useState(() =>
    WORDMARK.replace(/./g, () => (Math.random() > 0.5 ? '1' : '0')),
  );
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setDisplay(WORDMARK);
      setSettled(true);
      return;
    }

    let frame = 0;
    const startAt = performance.now() + DECODE_START_MS;
    const totalDecode = DECODE_STAGGER_MS * WORDMARK.length + 140;

    const tick = () => {
      const elapsed = performance.now() - startAt;
      if (elapsed < 0) {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (elapsed >= totalDecode) {
        setDisplay(WORDMARK);
        setSettled(true);
        return;
      }
      setDisplay(
        WORDMARK.replace(/./g, (char, index) => {
          if (index === 0) return char;
          const resolveAt = index * DECODE_STAGGER_MS;
          return elapsed >= resolveAt ? char : Math.random() > 0.5 ? '1' : '0';
        }),
      );
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <h1
      aria-label={WORDMARK}
      className={`binary-wordmark font-display text-[clamp(1.9rem,8vw,3.4rem)] font-bold leading-none tracking-tight text-[var(--color-dark-on-surface)] ${
        settled ? 'is-settled' : ''
      }`}
    >
      <span aria-hidden="true" className="inline-flex">
        {display.split('').map((char, index) => (
          <span
            key={index}
            className={`binary-letter ${
              char === WORDMARK[index] ? 'is-locked' : 'is-scrambled'
            }`}
            style={{ '--i': index } as CSSProperties}
          >
            {char}
          </span>
        ))}
      </span>
    </h1>
  );
}

/**
 * The app's loading screen: a dark canvas where binary digits stream
 * inward, ripple outward, and resolve into the TechTotsGen wordmark with its
 * tagline. Purely presentational and stays up until the caller removes it.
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
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[var(--color-dark-background)] ${className}`}
    >
      <div aria-hidden="true" className="binary-core" />

      <DigitLayer particles={INWARD_DIGITS} variant="in" />
      <DigitLayer particles={OUTWARD_DIGITS} variant="out" />

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <DecodingWordmark />
        <p className="binary-tagline mt-4 max-w-xs font-body text-[0.68rem] font-medium uppercase tracking-[0.32em] text-[var(--color-dark-on-surface-variant)] sm:text-[0.76rem]">
          Sparking Curiosity, Building the Future.
        </p>
      </div>

      <div aria-hidden="true" className="binary-progress">
        <span className="binary-progress-fill" />
      </div>
    </div>
  );
}
