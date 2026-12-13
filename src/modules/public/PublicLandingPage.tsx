import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import {
  BrandLogo,
  Button,
  Card,
  Input,
  MaterialIcon,
  SuccessBanner,
  Textarea,
  ThemeToggle,
} from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  message: z.string().trim().min(10, 'Please include at least 10 characters in your message.'),
});

const ECOSYSTEM_MODULES = [
  {
    title: 'Social & Home',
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
    title: 'Live Classrooms',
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
    title: 'Projects & Events',
    icon: 'folder_shared',
    path: '/projects',
    description: 'Team workspaces, milestone submissions, and community event calendars.',
  },
];

export function PublicLandingPage() {
  const { user, profile } = useAuth();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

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
      className="min-h-dvh overflow-x-clip flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface"
    >
      {/* Public Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-gutter-md lg:px-gutter-lg h-full flex items-center justify-between gap-1 sm:gap-gutter-md lg:gap-gutter-lg">
          <BrandLogo to="/" size="md" />

          <nav aria-label="Primary" className="hidden md:flex items-center gap-3 lg:gap-gutter-lg">
            <a
              href="#overview"
              className="font-label text-label-md lg:text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              Platform
            </a>
            <a
              href="#modules"
              className="font-label text-label-md lg:text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              Modules
            </a>
            <a
              href="#highlights"
              className="font-label text-label-md lg:text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              Community
            </a>
            <a
              href="#events"
              className="font-label text-label-md lg:text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              Events
            </a>
            <a
              href="#about"
              className="font-label text-label-md lg:text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              About
            </a>
          </nav>

          <div className="flex items-center gap-1 sm:gap-gutter-sm shrink-0">
            <div className="hidden sm:inline-flex">
              <ThemeToggle />
            </div>
            {!user && (
              <Link
                to="/auth/signin"
                className="hidden sm:inline-flex items-center min-h-[38px] px-2.5 lg:px-3 py-1.5 rounded font-label text-label-md lg:text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors whitespace-nowrap"
              >
                Sign in
              </Link>
            )}
            <Link
              to={workspacePath}
              className="inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[40px] px-2 sm:px-gutter-md py-1.5 sm:py-gutter-sm rounded bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-label text-[12px] sm:text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              {user ? 'Open workspace' : 'Explore workspace'}
            </Link>
            <Button
              variant="icon"
              size="sm"
              className="md:hidden min-w-[36px] min-h-[36px] p-1"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              <MaterialIcon name={mobileMenuOpen ? 'close' : 'menu'} size="md" />
            </Button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden absolute inset-x-0 top-full z-40 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low shadow-xl">
            <nav
              aria-label="Mobile navigation"
              className="max-w-7xl mx-auto px-3 py-gutter-md flex flex-col gap-1"
            >
              {[
                { href: '#overview', label: 'Platform' },
                { href: '#modules', label: 'Modules' },
                { href: '#highlights', label: 'Community' },
                { href: '#events', label: 'Events' },
                { href: '#about', label: 'About' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-gutter-sm flex items-center rounded font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
                >
                  {item.label}
                </a>
              ))}

              <div className="mt-gutter-xs pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <ThemeToggle />
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Switch theme
                  </span>
                </div>

                {!user && (
                  <div className="flex items-center gap-gutter-xs">
                    <Link
                      to="/auth/signin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="min-h-[40px] inline-flex items-center px-3 rounded border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                    >
                      Sign in
                    </Link>
                    <Link
                      to="/auth/signup"
                      onClick={() => setMobileMenuOpen(false)}
                      className="min-h-[40px] inline-flex items-center px-3 rounded bg-light-primary dark:bg-dark-primary-container font-label text-label-md text-light-on-primary dark:text-dark-on-primary-container"
                    >
                      Get started
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-light-outline-variant dark:border-dark-outline-variant">
          <div className="max-w-7xl mx-auto px-3 sm:px-gutter-md lg:px-gutter-lg py-8 sm:py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-center">
            <div className="lg:col-span-6 flex flex-col gap-gutter-md sm:gap-gutter-lg min-w-0">
              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                Sparking Curiosity, Building the Future.
              </h1>
              <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
                TechTotsGen brings social networking, interactive learning, live classrooms, collaborative projects, gaming, and faith-based study into a single calm, age-safe digital home.
              </p>

              <div className="flex flex-wrap items-center gap-gutter-sm sm:gap-gutter-md pt-gutter-xs">
                <Link
                  to="/auth/signup"
                  className="inline-flex items-center justify-center gap-gutter-sm min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container hover:opacity-90 transition-opacity font-label text-label-lg whitespace-nowrap"
                >
                  <span>Get started free</span>
                  <MaterialIcon name="arrow_forward" size="md" />
                </Link>
                <a
                  href="#modules"
                  className="inline-flex items-center justify-center gap-gutter-sm min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-bright transition-colors font-label text-label-lg whitespace-nowrap"
                >
                  <MaterialIcon name="explore" size="md" />
                  <span>Explore modules</span>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-gutter-sm sm:gap-gutter-md pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-title-md sm:text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    12+
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Integrated modules
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-title-md sm:text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    66 Books
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Scripture reader
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-title-md sm:text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    Age-Safe
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Moderated spaces
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 min-w-0">
              <Card surface="low" padding="sm" className="overflow-hidden">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/nigerian_hero_studio_1797094460859.jpg"
                    alt="Nigerian students, families, and mentors collaborating on laptops and robotics kits in a Lagos technology studio"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full aspect-video object-cover rounded-lg"
                  />
                ) : (
                  <div className="w-full aspect-video rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center justify-center gap-gutter-sm p-gutter-lg text-center">
                    <MaterialIcon name="hub" size="xl" className="text-light-primary dark:text-dark-primary" />
                    <span className="font-title text-title-md">Live Collaborative Studio</span>
                  </div>
                )}

                <div className="p-gutter-sm sm:p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-md">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Live Collaborative Studio
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Social feeds, virtual classrooms, and project rooms in sync
                    </span>
                  </div>
                  <Link
                    to="/home"
                    className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap shrink-0"
                  >
                    Open shell
                  </Link>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Platform Overview */}
        <section
          id="overview"
          className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-gutter-md lg:px-gutter-lg py-8 sm:py-section flex flex-col gap-gutter-lg sm:gap-gutter-xl">
            <div className="max-w-2xl flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                Built as one cohesive ecosystem, not scattered apps
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Move from a morning video lesson to a team robotics workspace, join a live mentor session, or unwind in the puzzle arcade without switching accounts or losing context.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
              <Card surface="lowest" className="h-full flex flex-col gap-gutter-sm bg-light-surface dark:bg-dark-surface">
                <MaterialIcon name="hub" size="xl" className="text-light-primary dark:text-dark-primary" />
                <h3 className="font-title text-title-lg">Unified identity</h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  One profile, saved library, and notification stream across social posts, communities, live classrooms, and projects.
                </p>
              </Card>

              <Card surface="lowest" className="h-full flex flex-col gap-gutter-sm bg-light-surface dark:bg-dark-surface">
                <MaterialIcon name="verified_user" size="xl" className="text-light-primary dark:text-dark-primary" />
                <h3 className="font-title text-title-lg">Age-appropriate safeguards</h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Date-of-birth onboarding, moderated communities, granular privacy controls, and clear content reporting built into every room.
                </p>
              </Card>

              <Card surface="lowest" className="h-full flex flex-col gap-gutter-sm bg-light-surface dark:bg-dark-surface">
                <MaterialIcon name="contrast" size="xl" className="text-light-primary dark:text-dark-primary" />
                <h3 className="font-title text-title-lg">Calm, dark-first craft</h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Low-glare charcoal dark mode by default with full crisp light mode parity across desktop, tablet, and mobile.
                </p>
              </Card>
            </div>
          </div>
        </section>

        {/* Modules Grid */}
        <section id="modules" className="border-b border-light-outline-variant dark:border-dark-outline-variant">
          <div className="max-w-7xl mx-auto px-3 sm:px-gutter-md lg:px-gutter-lg py-8 sm:py-section flex flex-col gap-gutter-lg sm:gap-gutter-xl">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
              <div className="max-w-2xl flex flex-col gap-gutter-sm">
                <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                  Every module in one workspace
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Inspect the interactive shell for any module below or create an account as backend phases roll out.
                </p>
              </div>
              <Link
                to="/auth/signup"
                className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Create free account</span>
                <MaterialIcon name="chevron_right" size="md" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
              {ECOSYSTEM_MODULES.map((mod) => (
                <Link key={mod.path} to={mod.path} className="group block h-full">
                  <Card surface="low" interactive padding="md" className="h-full flex flex-col gap-gutter-xs">
                    <div className="flex items-center gap-gutter-sm">
                      <MaterialIcon
                        name={mod.icon}
                        size="lg"
                        className="text-light-primary dark:text-dark-primary"
                      />
                      <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors">
                        {mod.title}
                      </h3>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {mod.description}
                    </p>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Community & Educational Highlights */}
        <section
          id="highlights"
          className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-gutter-md lg:px-gutter-lg py-8 sm:py-section grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg lg:gap-gutter-xl items-stretch">
            <Card surface="lowest" className="h-full flex flex-col justify-between gap-gutter-md bg-light-surface dark:bg-dark-surface">
              <div className="flex flex-col gap-gutter-sm">
                <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                  Featured Learning Community · Young Builders Guild
                </span>
                <h3 className="font-title text-title-lg">
                  Hands-on robotics, microcontrollers, and peer project reviews
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Learners collaborate with verified mentors on weekly hardware builds, Python labs, and showcase submissions.
                </p>
              </div>
              <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-xs">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Communities &amp; Projects
                </span>
                <Link
                  to="/communities"
                  className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline"
                >
                  Open Communities
                </Link>
              </div>
            </Card>

            <Card surface="lowest" className="h-full flex flex-col justify-between gap-gutter-md bg-light-surface dark:bg-dark-surface">
              <div className="flex flex-col gap-gutter-sm">
                <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                  Study &amp; Reflection · Scripture &amp; Learning Library
                </span>
                <h3 className="font-title text-title-lg">
                  66-book Bible reader paired with personal notes and facilitator kits
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Read with adjustable typography, track structured 30-day plans, and bookmark guides for family and classroom study.
                </p>
              </div>
              <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-xs">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Bible &amp; Resources
                </span>
                <Link
                  to="/bible"
                  className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline"
                >
                  Open Bible Reader
                </Link>
              </div>
            </Card>
          </div>
        </section>

        {/* Events & Announcements */}
        <section id="events" className="border-b border-light-outline-variant dark:border-dark-outline-variant">
          <div className="max-w-7xl mx-auto px-3 sm:px-gutter-md lg:px-gutter-lg py-8 sm:py-section flex flex-col gap-gutter-lg">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-md">Upcoming events &amp; announcements</h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Public summits, weekend challenges, and platform milestones.
                </p>
              </div>
              <Link
                to="/events"
                className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
              >
                View events hub
              </Link>
            </div>

            <Card surface="low" padding="none" className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              <div className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-md">Winter Curiosity Showcase 2026</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Dec 18 · 4:00 PM UTC · Live Main Stage
                  </span>
                </div>
                <Link
                  to="/events"
                  className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline shrink-0"
                >
                  Reserve seat
                </Link>
              </div>

              <div className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-md">Weekend Logic &amp; Puzzle Tournament</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Dec 21 · 2:00 PM UTC · Arcade Lobby
                  </span>
                </div>
                <Link
                  to="/arcade"
                  className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline shrink-0"
                >
                  View details
                </Link>
              </div>

              <div className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-md">Platform Update: 66-Book Audio Bible &amp; Notes</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Announcement · Available in Explore More
                  </span>
                </div>
                <Link
                  to="/bible"
                  className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline shrink-0"
                >
                  Open reader
                </Link>
              </div>
            </Card>
          </div>
        </section>

        {/* About & Contact */}
        <section id="about" className="bg-light-surface-container-low dark:bg-dark-surface-container-low">
          <div className="max-w-7xl mx-auto px-3 sm:px-gutter-md lg:px-gutter-lg py-8 sm:py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl">
            <div className="lg:col-span-6 flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-md">About TechTotsGen</h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                TechTotsGen was created to give learners, creators, families, and mentors a unified digital environment where curiosity thrives. Instead of fragmented feeds and noisy distractions, every module is designed around clarity, safety, and meaningful collaboration.
              </p>
              <div className="flex items-center gap-gutter-md pt-gutter-xs">
                <img
                  src="/assets/aistudio/screen_8b224fba.jpeg"
                  alt="TechTots official logo"
                  className="w-12 h-12 object-contain rounded-sm bg-light-surface-container-lowest p-1 shrink-0"
                />
                <div className="flex flex-col">
                  <span className="font-title text-title-md">TechTotsGen</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Sparking Curiosity, Building the Future.
                  </span>
                </div>
              </div>
            </div>

            <Card surface="lowest" className="lg:col-span-6 flex flex-col gap-gutter-md bg-light-surface dark:bg-dark-surface">
              <h3 className="font-title text-title-lg">Contact &amp; Support</h3>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Questions about schools, community partnerships, or account safety? Reach our support team directly.
              </p>

              {submitted && (
                <SuccessBanner
                  title="Message validated"
                  message="Thank you for reaching out. Live email dispatch will connect with Supabase Edge Functions in Phase 9."
                />
              )}

              <form onSubmit={handleContactSubmit} noValidate className="flex flex-col gap-gutter-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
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
                <div className="flex justify-end pt-gutter-xs">
                  <Button type="submit" variant="primary">
                    Send message
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        </section>
      </main>

      {/* Public Footer */}
      <footer className="border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface">
        <div className="max-w-7xl mx-auto px-3 sm:px-gutter-md lg:px-gutter-lg py-gutter-lg flex flex-col sm:flex-row items-center justify-between gap-gutter-md text-center sm:text-left">
          <div className="flex items-center gap-gutter-sm">
            <img
              src="/assets/aistudio/screen_8b224fba.jpeg"
              alt="TechTots official logo"
              className="w-7 h-7 object-contain rounded-sm bg-light-surface-container-lowest p-0.5 shrink-0"
            />
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              TechTotsGen · Sparking Curiosity, Building the Future.
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-gutter-md sm:gap-gutter-lg">
            <Link
              to="/auth/signup"
              className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Terms
            </Link>
            <Link
              to="/auth/signup"
              className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Privacy
            </Link>
            <Link
              to="/support"
              className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
