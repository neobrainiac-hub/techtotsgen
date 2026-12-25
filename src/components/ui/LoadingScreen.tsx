const LOGO_SRC = '/assets/aistudio/ChatGPT_Image_Dec_24__2026__09_24_57_PM_79878e55.webp';

/**
 * Sleek glassmorphic loading screen with soft atmospheric lighting, precision
 * orbital glass rings framing the TechTots emblem, clean typography, and a
 * minimal hairline progress track.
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
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#060911] text-slate-50 ${className}`}
    >
      {/* Atmospheric ambient light behind the glass */}
      <div
        aria-hidden="true"
        className="loader-ambient-a pointer-events-none absolute -top-32 left-1/4 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(59,130,246,0.28)_0%,rgba(59,130,246,0.06)_42%,transparent_72%)] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="loader-ambient-b pointer-events-none absolute -bottom-32 right-1/4 h-[32rem] w-[32rem] translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.26)_0%,rgba(14,165,233,0.08)_44%,transparent_72%)] blur-3xl"
      />
      {/* Subtle architectural vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_28%,rgba(3,5,10,0.72)_100%)]"
      />

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        {/* Glass emblem medallion with delicate orbital arcs */}
        <div className="loader-logo-reveal relative flex h-40 w-40 items-center justify-center sm:h-44 sm:w-44">
          {/* Outer hairline ring with luminous arc */}
          <div
            aria-hidden="true"
            className="loader-ring-outer pointer-events-none absolute inset-0 rounded-full border border-white/10"
          >
            <span className="absolute -top-[1px] left-1/2 h-[2px] w-14 -translate-x-1/2 rounded-full bg-gradient-to-r from-transparent via-blue-400 to-transparent shadow-[0_0_16px_rgba(96,165,250,0.9)]" />
          </div>

          {/* Inner counter-rotating subtle ring */}
          <div
            aria-hidden="true"
            className="loader-ring-inner pointer-events-none absolute inset-3 rounded-full border border-white/[0.08]"
          >
            <span className="absolute -bottom-[1px] left-1/2 h-[2px] w-10 -translate-x-1/2 rounded-full bg-gradient-to-r from-transparent via-indigo-300/80 to-transparent" />
          </div>

          {/* Frosted glass disc cradling the crisp monochrome emblem */}
          <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-[28px] border border-white/25 bg-white/[0.08] p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-2xl sm:h-30 sm:w-30">
            <div className="relative h-full w-full overflow-hidden rounded-[22px] bg-white shadow-[0_8px_24px_-12px_rgba(15,23,42,0.55)]">
              <img
                src={LOGO_SRC}
                alt="TechTots official logo"
                className="h-full w-full object-contain p-1"
              />
            </div>
            {/* Soft passing glass sheen */}
            <span
              aria-hidden="true"
              className="loader-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent -skew-x-12"
            />
          </div>
        </div>

        {/* Clean display wordmark */}
        <h1 className="loader-wordmark-reveal mt-7 font-display text-[clamp(1.75rem,6vw,2.6rem)] font-bold leading-none tracking-[-0.03em] text-white">
          TechTots
          <span className="bg-gradient-to-r from-blue-300 via-sky-200 to-indigo-300 bg-clip-text text-transparent">
            Gen
          </span>
        </h1>

        <p className="loader-tagline-reveal mt-3 max-w-xs font-body text-[13px] leading-relaxed tracking-[0.02em] text-slate-300/75 sm:text-[14px]">
          Sparking Curiosity, Building the Future.
        </p>

        {/* Minimal frosted hairline progress indicator */}
        <div
          aria-hidden="true"
          className="relative mt-9 h-[3px] w-44 overflow-hidden rounded-full bg-white/10 backdrop-blur-sm sm:w-52"
        >
          <span className="loader-progress-fill block h-full w-full rounded-full bg-gradient-to-r from-blue-500 via-sky-300 to-indigo-400 shadow-[0_0_12px_rgba(96,165,250,0.7)]" />
        </div>
      </div>
    </div>
  );
}
