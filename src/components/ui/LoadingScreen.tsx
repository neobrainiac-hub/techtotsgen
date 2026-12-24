const WORDMARK = 'TECHTOTSGEN'.split('');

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
          className="flex items-baseline justify-center font-display text-[clamp(1.65rem,6.4vw,3.25rem)] font-bold uppercase leading-none tracking-[0.24em]"
        >
          {WORDMARK.map((letter, index) => (
            <span
              key={`${letter}-${index}`}
              aria-hidden="true"
              className="splash-letter inline-block bg-gradient-to-b from-white via-[#E4EDFF] to-[#8FB2FF] bg-clip-text text-transparent"
              style={{
                animationDelay: `${90 + index * 55}ms, ${1150 + index * 70}ms`,
              }}
            >
              {letter}
            </span>
          ))}
        </h1>

        <span aria-hidden="true" className="splash-rule mt-6 h-px w-44 bg-gradient-to-r from-transparent via-white/55 to-transparent" />

        <p className="splash-tagline mt-5 max-w-xs font-body text-[0.7rem] uppercase tracking-[0.32em] text-white/55 sm:text-xs">
          Sparking Curiosity, Building the Future.
        </p>

        <div aria-hidden="true" className="splash-fade mt-10 h-[2px] w-40 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-full origin-left animate-splash-progress rounded-full bg-gradient-to-r from-[#60A5FA] via-[#A78BFA] to-[#22D3EE]" />
        </div>
      </div>
    </div>
  );
}
