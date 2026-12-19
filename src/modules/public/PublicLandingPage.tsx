import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import {
  BrandLogo,
  Button,
  Input,
  MaterialIcon,
  SuccessBanner,
  Textarea,
  ThemeToggle,
} from '../../components/ui';
import { PublicMobileNav } from '../../components/layout/PublicMobileNav';
import { useAuth } from '../../contexts/AuthContext';
import { fetchEvents } from '../../services/eventsService';
import type { EventItem } from '../../types/domain';

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  message: z.string().trim().min(10, 'Please include at least 10 characters in your message.'),
});

const SECTION_LINKS = [
  { href: '#overview', label: 'Platform' },
  { href: '#modules', label: 'Modules' },
  { href: '#highlights', label: 'Community' },
  { href: '#events', label: 'Events' },
  { href: '#about', label: 'About' },
];

const ECOSYSTEM_MODULES = [
  {
    title: 'Home',
    icon: 'home',
    path: '/home',
    description: 'Personalized feed, reactions, saved posts, and trending topics.',
  },
  {
    title: 'Watch',
    icon: 'play_circle',
    path: '/watch',
    description: 'Curated educational video discovery, creator channels, and playlists.',
  },
  {
    title: 'Communities',
    icon: 'groups',
    path: '/communities',
    description: 'Moderated topic clubs, structured discussions, and real-time chatrooms.',
  },
  {
    title: 'Live',
    icon: 'videocam',
    path: '/live',
    description: 'Interactive meetings, screen sharing, and on-demand session recordings.',
  },
  {
    title: 'Messages',
    icon: 'chat',
    path: '/messages',
    description: 'Direct conversations, study groups, message requests, and media sharing.',
  },
  {
    title: 'Arcade',
    icon: 'sports_esports',
    path: '/arcade',
    description: 'Logic puzzles, multiplayer lobbies, weekly leaderboards, and badges.',
  },
  {
    title: 'Bible',
    icon: 'menu_book',
    path: '/bible',
    description: 'Optional 66-book scripture reader, audio player, notes, and reading plans.',
  },
  {
    title: 'Projects',
    icon: 'folder_shared',
    path: '/projects',
    description: 'Team workspaces, milestone submissions, and collaborative showcases.',
  },
];

const STATS = [
  { value: '12+', label: 'Integrated modules' },
  { value: '66 Books', label: 'Scripture reader' },
  { value: 'Age-Safe', label: 'Moderated spaces' },
];

function formatEventDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
  }).format(date);
}

export function PublicLandingPage() {
  const { user, profile } = useAuth();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    fetchEvents(user?.id ?? null)
      .then((res) => {
        if (mounted) setEvents(res.events.slice(0, 3));
      })
      .catch(() => {
        if (mounted) setEvents([]);
      })
      .finally(() => {
        if (mounted) setEventsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  const handleContactSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = contactSchema.safeParse({ name, email, message });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        nextErrors[key] = issue.message;
      }
      setFormErrors(nextErrors);
      setSubmitted(false);
      return;
    }
    setFormErrors({});
    setSubmitted(true);
    setName('');
    setEmail('');
    setMessage('');
  };

  const workspacePath =
    user && profile && !profile.onboardingCompleted ? '/onboarding/profile' : '/home';

  return (
    <div
      id="top"
      className="relative min-h-dvh overflow-x-clip bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface pb-28 md:pb-0"
    >
      {/* Ambient background */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute -top-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-light-primary/15 blur-[140px] dark:bg-dark-primary/20" />
        <div className="absolute right-[-15%] top-[30%] h-80 w-80 rounded-full bg-light-secondary-container/60 blur-[120px] dark:bg-dark-primary-container/20" />
        <div className="absolute bottom-[5%] left-[-15%] h-80 w-80 rounded-full bg-light-tertiary-container/50 blur-[120px] dark:bg-dark-primary/10" />
      </div>

      {/* Floating glass header */}
      <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[calc(100%+18px)] bg-gradient-to-b from-light-surface/95 via-light-surface/70 to-transparent backdrop-blur-md dark:from-dark-surface/95 dark:via-dark-surface/70"
        />
        <div className="glass-panel-strong mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 rounded-full pl-3 pr-2 sm:h-16 sm:pl-4 sm:pr-3">
          <BrandLogo to="/" size="md" />

          <nav aria-label="Primary" className="hidden items-center gap-0.5 md:flex">
            {SECTION_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-full px-3 py-1.5 font-label text-label-md text-light-on-surface-variant transition-colors hover:bg-light-surface-container/70 hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:bg-dark-surface-container/70 dark:hover:text-dark-on-surface"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            {!user && (
              <Link
                to="/auth/signin"
                className="hidden items-center rounded-full px-3 py-1.5 font-label text-label-md text-light-on-surface-variant transition-colors hover:bg-light-surface-container/70 hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:bg-dark-surface-container/70 dark:hover:text-dark-on-surface sm:inline-flex"
              >
                Sign in
              </Link>
            )}
            <Link
              to={workspacePath}
              className="glass-cta inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-3 font-label text-label-md transition-opacity hover:opacity-90 sm:px-4"
            >
              <span className="sr-only sm:not-sr-only">
                {user ? 'Open workspace' : 'Explore workspace'}
              </span>
              <MaterialIcon name="arrow_forward" size="sm" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 pt-24 sm:pt-28">
        {/* Hero */}
        <section className="relative">
          <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pb-20 sm:pt-14 lg:px-8">
            <div className="flex flex-col items-center gap-6 text-center sm:gap-7">
              <span className="glass-panel inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="h-1.5 w-1.5 rounded-full bg-light-primary dark:bg-dark-primary" />
                Safe, creative, connected learning
              </span>

              <h1 className="max-w-4xl text-balance font-display text-[34px] font-bold leading-[1.08] tracking-[-0.035em] text-light-on-surface dark:text-dark-on-surface sm:text-[56px] lg:text-[64px]">
                Sparking Curiosity,{' '}
                <span className="bg-gradient-to-r from-light-primary to-light-primary-container bg-clip-text text-transparent dark:from-dark-primary dark:to-dark-on-primary-container">
                  Building the Future.
                </span>
              </h1>

              <p className="max-w-2xl text-pretty font-body text-[16px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant sm:text-[18px]">
                TechTotsGen brings social networking, interactive learning, live classrooms, collaborative projects, gaming, and faith-based study into a single calm, age-safe digital home.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/auth/signup"
                  className="glass-cta inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-6 font-label text-label-lg transition-opacity hover:opacity-90"
                >
                  <span>Get started free</span>
                  <MaterialIcon name="arrow_forward" size="md" />
                </Link>
                <a
                  href="#modules"
                  className="glass-panel inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-6 font-label text-label-lg text-light-on-surface transition-colors hover:bg-light-surface-container/70 dark:text-dark-on-surface dark:hover:bg-dark-surface-container/70"
                >
                  <MaterialIcon name="explore" size="md" />
                  <span>Explore modules</span>
                </a>
              </div>

              <div className="mt-2 grid w-full max-w-2xl grid-cols-3 gap-2 sm:gap-3">
                {STATS.map((stat) => (
                  <div
                    key={stat.label}
                    className="glass-panel flex flex-col items-center gap-0.5 rounded-2xl px-2 py-3 sm:px-4 sm:py-4"
                  >
                    <span className="font-title text-title-md tabular-nums text-light-on-surface dark:text-dark-on-surface sm:text-title-lg">
                      {stat.value}
                    </span>
                    <span className="font-body text-[11px] leading-tight text-light-on-surface-variant dark:text-dark-on-surface-variant sm:text-body-sm">
                      {stat.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-10 sm:mt-14">
              <div className="glass-panel rounded-[28px] p-2 sm:p-3">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/nigerian_hero_studio_1797094460859.jpg"
                    alt="Nigerian students, families, and mentors collaborating on laptops and robotics kits in a Lagos technology studio"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="aspect-[16/10] w-full rounded-[22px] object-cover sm:aspect-video"
                  />
                ) : (
                  <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-3 rounded-[22px] bg-light-surface-container/70 p-6 text-center dark:bg-dark-surface-container/70 sm:aspect-video">
                    <MaterialIcon
                      name="hub"
                      size="xl"
                      className="text-light-primary dark:text-dark-primary"
                    />
                    <span className="font-title text-title-md">Live Collaborative Studio</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-4 sm:py-4">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Live Collaborative Studio
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Social feeds, virtual classrooms, and project rooms in sync
                    </span>
                  </div>
                  <Link
                    to="/home"
                    className="shrink-0 whitespace-nowrap font-label text-label-md text-light-primary hover:underline dark:text-dark-primary"
                  >
                    Open shell
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Overview */}
        <section
          id="overview"
          className="scroll-mt-24 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 sm:scroll-mt-28"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="flex max-w-2xl flex-col gap-3">
              <span className="font-label text-label-md uppercase tracking-[0.14em] text-light-primary dark:text-dark-primary">
                Platform
              </span>
              <h2 className="text-balance font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface md:text-headline-lg">
                Built as one cohesive ecosystem, not scattered apps
              </h2>
              <p className="text-pretty font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Move from a morning video lesson to a team robotics workspace, join a live mentor session, or unwind in the puzzle arcade without switching accounts or losing context.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3 sm:gap-5">
              <div className="glass-panel flex h-full flex-col gap-3 rounded-3xl p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-light-primary/10 text-light-primary dark:bg-dark-primary/15 dark:text-dark-primary">
                  <MaterialIcon name="hub" size="lg" />
                </span>
                <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Unified identity
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  One profile, saved library, and notification stream across social posts, communities, live classrooms, and projects.
                </p>
              </div>

              <div className="glass-panel flex h-full flex-col gap-3 rounded-3xl p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-light-primary/10 text-light-primary dark:bg-dark-primary/15 dark:text-dark-primary">
                  <MaterialIcon name="verified_user" size="lg" />
                </span>
                <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Age-appropriate safeguards
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Date-of-birth onboarding, moderated communities, granular privacy controls, and clear content reporting built into every room.
                </p>
              </div>

              <div className="glass-panel flex h-full flex-col gap-3 rounded-3xl p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-light-primary/10 text-light-primary dark:bg-dark-primary/15 dark:text-dark-primary">
                  <MaterialIcon name="contrast" size="lg" />
                </span>
                <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Calm, dark-first craft
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Low-glare charcoal dark mode by default with full crisp light mode parity across desktop, tablet, and mobile.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Modules Grid */}
        <section
          id="modules"
          className="scroll-mt-24 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 sm:scroll-mt-28"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="flex max-w-2xl flex-col gap-3">
                <span className="font-label text-label-md uppercase tracking-[0.14em] text-light-primary dark:text-dark-primary">
                  Modules
                </span>
                <h2 className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface md:text-headline-lg">
                  Every module in one workspace
                </h2>
                <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Inspect the interactive shell for any module below or create an account as backend phases roll out.
                </p>
              </div>
              <Link
                to="/auth/signup"
                className="inline-flex shrink-0 items-center gap-1 font-label text-label-lg text-light-primary hover:underline dark:text-dark-primary"
              >
                <span>Create free account</span>
                <MaterialIcon name="chevron_right" size="md" />
              </Link>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {ECOSYSTEM_MODULES.map((mod) => (
                <Link key={mod.path} to={mod.path} className="group block h-full">
                  <div className="glass-panel flex h-full flex-col gap-3 rounded-3xl p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-light-primary/30 dark:hover:border-dark-primary/30">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-light-primary/10 text-light-primary dark:bg-dark-primary/15 dark:text-dark-primary">
                        <MaterialIcon name={mod.icon} size="lg" />
                      </span>
                      <h3 className="font-title text-title-md text-light-on-surface transition-colors group-hover:text-light-primary dark:text-dark-on-surface dark:group-hover:text-dark-primary">
                        {mod.title}
                      </h3>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {mod.description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Community & Educational Highlights */}
        <section
          id="highlights"
          className="scroll-mt-24 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 sm:scroll-mt-28"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-4 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2 sm:gap-5 lg:px-8">
            <div className="glass-panel flex h-full flex-col justify-between gap-5 rounded-3xl p-6 sm:p-7">
              <div className="flex flex-col gap-3">
                <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                  Featured Learning Community · Young Builders Guild
                </span>
                <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Hands-on robotics, microcontrollers, and peer project reviews
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Learners collaborate with verified mentors on weekly hardware builds, Python labs, and showcase submissions.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-light-outline-variant/50 pt-4 dark:border-dark-outline-variant/50">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Communities &amp; Projects
                </span>
                <Link
                  to="/communities"
                  className="font-label text-label-lg text-light-primary hover:underline dark:text-dark-primary"
                >
                  Open Communities
                </Link>
              </div>
            </div>

            <div className="glass-panel flex h-full flex-col justify-between gap-5 rounded-3xl p-6 sm:p-7">
              <div className="flex flex-col gap-3">
                <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                  Study &amp; Reflection · Scripture &amp; Learning Library
                </span>
                <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  66-book Bible reader paired with personal notes and facilitator kits
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Read with adjustable typography, track structured 30-day plans, and bookmark guides for family and classroom study.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-light-outline-variant/50 pt-4 dark:border-dark-outline-variant/50">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Bible &amp; Resources
                </span>
                <Link
                  to="/bible"
                  className="font-label text-label-lg text-light-primary hover:underline dark:text-dark-primary"
                >
                  Open Bible Reader
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Events & Announcements */}
        <section
          id="events"
          className="scroll-mt-24 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 sm:scroll-mt-28"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="flex flex-col gap-3">
                <span className="font-label text-label-md uppercase tracking-[0.14em] text-light-primary dark:text-dark-primary">
                  Events
                </span>
                <h2 className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface md:text-headline-lg">
                  Upcoming events &amp; announcements
                </h2>
                <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Public summits, weekend challenges, and platform milestones.
                </p>
              </div>
              <Link
                to="/events"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-label text-label-lg text-light-primary hover:underline dark:text-dark-primary"
              >
                <span>View events hub</span>
                <MaterialIcon name="chevron_right" size="md" />
              </Link>
            </div>

            <div className="glass-panel divide-y divide-light-outline-variant/50 rounded-3xl p-2 dark:divide-dark-outline-variant/50 sm:p-3">
              {eventsLoading ? (
                [0, 1, 2].map((row) => (
                  <div key={row} className="flex items-center gap-3 p-4 sm:px-5">
                    <div className="h-11 w-11 animate-pulse rounded-2xl bg-light-surface-container/70 dark:bg-dark-surface-container/70" />
                    <div className="flex flex-1 flex-col gap-2">
                      <div className="h-3.5 w-2/3 animate-pulse rounded-full bg-light-surface-container/70 dark:bg-dark-surface-container/70" />
                      <div className="h-3 w-1/2 animate-pulse rounded-full bg-light-surface-container/70 dark:bg-dark-surface-container/70" />
                    </div>
                  </div>
                ))
              ) : events.length === 0 ? (
                <div className="p-6 text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  New events will appear here soon.
                </div>
              ) : (
                events.map((event) => (
                  <div
                    key={event.id}
                    className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:px-5"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="glass-panel flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                        <MaterialIcon
                          name="event"
                          size="md"
                          className="text-light-primary dark:text-dark-primary"
                        />
                      </span>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                          {event.title}
                        </span>
                        <span className="font-body text-body-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {formatEventDate(event.startsAt)}
                          {event.locationLabel ? ` · ${event.locationLabel}` : ''}
                        </span>
                      </div>
                    </div>
                    <Link
                      to={`/events/${event.id}`}
                      className="shrink-0 font-label text-label-lg text-light-primary hover:underline dark:text-dark-primary"
                    >
                      View details
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* About & Contact */}
        <section
          id="about"
          className="scroll-mt-24 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 sm:scroll-mt-28"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:gap-12 lg:px-8">
            <div className="flex flex-col gap-5 lg:col-span-6">
              <span className="font-label text-label-md uppercase tracking-[0.14em] text-light-primary dark:text-dark-primary">
                About
              </span>
              <h2 className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface md:text-headline-lg">
                About TechTotsGen
              </h2>
              <p className="text-pretty font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
                TechTotsGen was created to give learners, creators, families, and mentors a unified digital environment where curiosity thrives. Instead of fragmented feeds and noisy distractions, every module is designed around clarity, safety, and meaningful collaboration.
              </p>
              <div className="flex items-center gap-4 pt-1">
                <img
                  src="/assets/aistudio/screen_8b224fba.jpeg"
                  alt="TechTots official logo"
                  className="h-12 w-12 shrink-0 rounded-xl bg-light-surface-container-lowest p-1 object-contain"
                />
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    TechTotsGen
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Sparking Curiosity, Building the Future.
                  </span>
                </div>
              </div>
            </div>

            <div className="glass-panel flex flex-col gap-5 rounded-3xl p-6 sm:p-7 lg:col-span-6">
              <div className="flex flex-col gap-2">
                <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Contact &amp; Support
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Questions about schools, community partnerships, or account safety? Reach our support team directly.
                </p>
              </div>

              {submitted && (
                <SuccessBanner
                  title="Message validated"
                  message="Thank you for reaching out. Live email dispatch will connect with Supabase Edge Functions in Phase 9."
                />
              )}

              <form onSubmit={handleContactSubmit} noValidate className="flex flex-col gap-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    type="text"
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    error={formErrors.name}
                    aria-label="Your name"
                  />
                  <Input
                    type="email"
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    error={formErrors.email}
                    aria-label="Email address"
                  />
                </div>
                <Textarea
                  rows={2}
                  placeholder="How can we help?"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  error={formErrors.message}
                  aria-label="How can we help?"
                />
                <div className="flex justify-end pt-1">
                  <Button
                    type="submit"
                    variant="primary"
                    className="glass-cta rounded-full border-transparent"
                  >
                    Send message
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/screen_8b224fba.jpeg"
              alt="TechTots official logo"
              className="h-7 w-7 shrink-0 rounded-lg bg-light-surface-container-lowest p-0.5 object-contain"
            />
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              TechTotsGen · Sparking Curiosity, Building the Future.
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <Link
              to="/auth/signup"
              className="font-body text-body-sm text-light-on-surface-variant transition-colors hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface"
            >
              Terms
            </Link>
            <Link
              to="/auth/signup"
              className="font-body text-body-sm text-light-on-surface-variant transition-colors hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface"
            >
              Privacy
            </Link>
            <Link
              to="/support"
              className="font-body text-body-sm text-light-on-surface-variant transition-colors hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface"
            >
              Support
            </Link>
          </div>
        </div>
      </footer>

      <PublicMobileNav />
    </div>
  );
}
