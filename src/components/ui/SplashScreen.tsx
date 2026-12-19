import { useEffect, useState } from 'react';

const VISIBLE_MS = 2200;
const FADE_MS = 650;

/**
 * Immersive app launch screen. Shows once per document load, then fades away
 * to reveal the app. Purely presentational — no data or routing side effects.
 */
export function SplashScreen() {
  const [phase, setPhase] = useState<'visible' | 'leaving' | 'done'>('visible');

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const fadeTimer = window.setTimeout(() => setPhase('leaving'), VISIBLE_MS);
    const doneTimer = window.setTimeout(() => setPhase('done'), VISIBLE_MS + FADE_MS);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      data-testid="app-splash"
      role="status"
      aria-label="Loading TechTotsGen"
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#070A10] transition-opacity duration-700 ease-out ${
        phase === 'leaving' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div aria-hidden="true" className="absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-[30rem] w-[30rem] -translate-x-1/2 animate-aurora rounded-full bg-[#2563EB]/40 blur-[120px]" />
        <div className="absolute bottom-[-10rem] left-[8%] h-[24rem] w-[24rem] animate-aurora-reverse rounded-full bg-[#7C3AED]/35 blur-[130px]" />
        <div className="absolute bottom-[4%] right-[6%] h-[20rem] w-[20rem] animate-aurora rounded-full bg-[#22D3EE]/25 blur-[120px]" />
        <div className="absolute inset-0 bg-[radial-gradient(85%_65%_at_50%_42%,transparent_0%,#070A10_82%)]" />
      </div>

      <div className="relative flex animate-splash-rise flex-col items-center gap-7 px-6 text-center">
        <div className="relative">
          <span className="absolute inset-0 -m-5 animate-ping rounded-[1.9rem] border border-white/15 [animation-duration:2.6s]" />
          <div className="relative rounded-[1.6rem] border border-white/20 bg-white/10 p-1.5 shadow-[0_30px_80px_-30px_rgba(37,99,235,0.8)] backdrop-blur-xl">
            <img
              src="/assets/aistudio/screen_8b224fba.jpeg"
              alt=""
              className="h-16 w-16 rounded-[1.2rem] object-cover sm:h-20 sm:w-20"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="font-display text-2xl font-extrabold tracking-[-0.03em] text-white sm:text-3xl">
            TechTotsGen
          </span>
          <span className="font-body text-sm text-white/55">
            Sparking Curiosity, Building the Future.
          </span>
        </div>

        <div className="h-[3px] w-44 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-full origin-left animate-splash-progress rounded-full bg-gradient-to-r from-[#60A5FA] via-[#A78BFA] to-[#F472B6]" />
        </div>

        <div className="flex items-center gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="h-1.5 w-1.5 animate-bounce rounded-full bg-white/60"
              style={{ animationDelay: `${dot * 140}ms`, animationDuration: '1.1s' }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
