interface AppLoadingScreenProps {
  leaving?: boolean;
}

export function AppLoadingScreen({ leaving = false }: AppLoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading TechTotsGen"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-light-surface dark:bg-dark-surface ${
        leaving ? 'splash-leave' : 'splash-enter'
      }`}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="splash-glow absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-light-primary/25 blur-[120px] dark:bg-dark-primary/25" />
        <div className="absolute left-[12%] top-[16%] h-56 w-56 rounded-full bg-light-secondary-container/60 blur-[90px] dark:bg-dark-primary-container/25" />
        <div className="absolute bottom-[12%] right-[8%] h-64 w-64 rounded-full bg-light-primary/15 blur-[110px] dark:bg-dark-primary/15" />
      </div>

      <div className="relative flex flex-col items-center gap-6 px-6 text-center">
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="splash-ring absolute h-28 w-28 rounded-full border border-light-primary/25 dark:border-dark-primary/25"
            style={{ borderTopColor: 'transparent', borderLeftColor: 'transparent' }}
          />
          <span
            aria-hidden="true"
            className="absolute h-36 w-36 rounded-full border border-light-primary/10 dark:border-dark-primary/10"
          />
          <div className="glass-panel-strong splash-float relative flex h-20 w-20 items-center justify-center rounded-[26px]">
            <img
              src="/assets/aistudio/screen_8b224fba.jpeg"
              alt=""
              className="h-14 w-14 rounded-xl object-contain"
            />
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <h1 className="font-display text-[28px] font-bold tracking-[-0.03em] text-light-on-surface dark:text-dark-on-surface sm:text-[34px]">
            TechTotsGen
          </h1>
          <p className="max-w-xs font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Sparking Curiosity, Building the Future.
          </p>
        </div>

        <div className="relative h-1 w-40 overflow-hidden rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high">
          <span className="splash-progress absolute inset-y-0 left-0 w-1/2 rounded-full bg-light-primary dark:bg-dark-primary" />
        </div>
      </div>

      <span className="sr-only">Loading TechTotsGen…</span>
    </div>
  );
}
