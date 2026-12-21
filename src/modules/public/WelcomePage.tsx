import { Link } from 'react-router-dom';
import { MaterialIcon, ThemeToggle } from '../../components/ui';

export function WelcomePage() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-light-background text-light-on-surface dark:bg-dark-background dark:text-dark-on-surface">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(125%_85%_at_50%_-15%,#FFFFFF_0%,#F2F5FF_42%,#EDF1FF_68%,#F8FAFC_100%)] dark:bg-[radial-gradient(125%_85%_at_50%_-15%,#141C2C_0%,#0B0F17_52%,#070A10_100%)]" />
        <div className="absolute -left-40 -top-44 h-[26rem] w-[26rem] animate-aurora rounded-full bg-[#2563EB]/20 blur-[110px] dark:bg-[#2563EB]/30" />
        <div className="absolute -right-44 top-1/4 h-[28rem] w-[28rem] animate-aurora-reverse rounded-full bg-[#7C3AED]/[0.16] blur-[130px] dark:bg-[#7C3AED]/[0.24]" />
      </div>

      <header className="relative z-10 flex justify-end px-4 pt-4 sm:px-6 sm:pt-6">
        <ThemeToggle />
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <section className="glass-panel flex w-full max-w-lg flex-col items-center gap-6 rounded-[28px] px-6 py-10 text-center sm:px-10 sm:py-12">
          <div className="rounded-[22px] border border-white/70 bg-white/70 p-1.5 shadow-[0_18px_45px_-24px_rgba(37,99,235,0.75)] dark:border-white/10 dark:bg-white/5">
            <img
              src="/assets/aistudio/screen_8b224fba.jpeg"
              alt="TechTotsGen logo"
              className="h-20 w-20 rounded-[18px] object-contain sm:h-24 sm:w-24"
            />
          </div>

          <div className="flex flex-col gap-3">
            <h1 className="font-display text-[clamp(1.9rem,1.2rem+3.5vw,2.75rem)] font-extrabold leading-tight tracking-[-0.035em] text-balance">
              Welcome to TechTotsGen
            </h1>
            <p className="font-headline text-title-md font-semibold text-light-primary dark:text-dark-primary">
              Sparking Curiosity, Building the Future.
            </p>
            <p className="font-body text-body-md leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Discover new ideas, develop skills, connect with communities and explore opportunities
              to create.
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 pt-1 sm:flex-row sm:justify-center">
            <Link
              to="/auth/signin"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-2.5 font-label text-label-lg text-white shadow-[0_14px_34px_-16px_rgba(37,99,235,0.85)] transition-all hover:bg-light-primary-container active:scale-[0.98] dark:bg-dark-primary-container dark:text-white dark:hover:brightness-110"
            >
              <span>Sign In</span>
              <MaterialIcon name="arrow_forward" size="sm" />
            </Link>
            <Link
              to="/auth/signup"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-light-outline-variant bg-white/70 px-6 py-2.5 font-label text-label-lg text-light-on-surface transition-all hover:bg-white active:scale-[0.98] dark:border-dark-outline-variant dark:bg-white/5 dark:text-dark-on-surface dark:hover:bg-white/10"
            >
              <span>Create Account</span>
            </Link>
          </div>

          <p className="font-body text-body-sm italic text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Curiosity starts here.
          </p>
        </section>
      </main>
    </div>
  );
}
