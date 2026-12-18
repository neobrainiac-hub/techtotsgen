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

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Create your age-safe profile',
    description:
      'Set up your account with private date-of-birth safeguards, pick your role as a learner, creator, or mentor, and tailor your learning topics.',
  },
  {
    step: '02',
    title: 'Join communities and live labs',
    description:
      'Connect in moderated topic clubs, join live mentor-led classrooms, and exchange direct messages with trusted collaborators.',
  },
  {
    step: '03',
    title: 'Build, learn, and study together',
    description:
      'Watch structured STEM lessons, ship team robotics and coding projects, sharpen logic in the Arcade, and explore the 66-book Bible reader.',
  },
];

export function PublicLandingPage() {
  const { user, profile } = useAuth();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [liveImgFailed, setLiveImgFailed] = useState(false);
  const [makerImgFailed, setMakerImgFailed] = useState(false);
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
      {/* A. Streamlined 3-Zone Navigation */}
      <header className="sticky top-0 z-30 h-16 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/90 dark:bg-dark-surface/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4">
          <BrandLogo to="/" size="md" />

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            <a
              href="#overview"
              className="hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap"
            >
              Overview
            </a>
            <a
              href="#ecosystem"
              className="hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap"
            >
              Ecosystem
            </a>
            <a
              href="#how-it-works"
              className="hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap"
            >
              How it works
            </a>
            <a
              href="#support"
              className="hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap"
            >
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <ThemeToggle />
            {!user && (
              <Link
                to="/auth/signin"
                className="inline-flex items-center min-h-[38px] px-3 py-1.5 rounded-lg font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors whitespace-nowrap"
              >
                Sign in
              </Link>
            )}
            <Link
              to={user ? workspacePath : '/auth/signup'}
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-lg bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-label text-label-md hover:bg-light-primary-container dark:hover:brightness-110 transition-all whitespace-nowrap shadow-xs"
            >
              <span>{user ? 'Open workspace' : 'Get started'}</span>
              <MaterialIcon name="arrow_forward" size="sm" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* B. High-Whitespace Editorial Hero */}
        <section className="border-b border-light-outline-variant dark:border-dark-outline-variant">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 flex flex-col gap-6 min-w-0">
              <div className="flex flex-col gap-4">
                <span className="font-mono text-mono-sm uppercase tracking-[0.08em] text-light-primary dark:text-dark-primary">
                  Unified learning &amp; creative ecosystem
                </span>
                <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                  Sparking Curiosity, Building the Future.
                </h1>
                <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xl text-pretty">
                  TechTotsGen brings moderated communities, live STEM classrooms, team project workspaces, logic arcade games, and scripture study into one calm, age-safe digital home.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={user ? workspacePath : '/auth/signup'}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-lg bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container hover:bg-light-primary-container dark:hover:brightness-110 transition-all font-label text-label-lg whitespace-nowrap shadow-sm"
                >
                  <span>{user ? 'Go to workspace' : 'Get started free'}</span>
                  <MaterialIcon name="arrow_forward" size="md" />
                </Link>
                <Link
                  to="/home"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-light-surface dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-all font-label text-label-lg whitespace-nowrap shadow-xs"
                >
                  <MaterialIcon name="explore" size="md" className="text-light-primary dark:text-dark-primary" />
                  <span>Explore workspace</span>
                </Link>
              </div>

              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
                Youth Safeguard defaults · Mentor-moderated classrooms · One unified account
              </p>
            </div>

            <div className="lg:col-span-6 min-w-0">
              <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low p-2 shadow-lg">
                <div className="rounded-xl overflow-hidden bg-light-surface-container dark:bg-dark-surface-container">
                  {!heroImgFailed ? (
                    <img
                      src="/src/assets/images/nigerian_hero_studio_1797094460859.jpg"
                      alt="Students, families, and mentors collaborating on laptops and robotics kits inside a technology studio"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full aspect-video object-cover"
                    />
                  ) : (
                    <div className="w-full aspect-video flex flex-col items-center justify-center gap-2 p-8 text-center">
                      <MaterialIcon name="hub" size="xl" className="text-light-primary dark:text-dark-primary" />
                      <span className="font-title text-title-md">Collaborative Learning Studio</span>
                    </div>
                  )}
                </div>
                <div className="px-3 py-3 flex items-center justify-between gap-3">
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                      Built for families, schools, and young makers
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      Feeds, live rooms, and project milestones connected under one roof
                    </span>
                  </div>
                  <Link
                    to="/discover"
                    className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap shrink-0"
                  >
                    Browse
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* C. Concise Introduction */}
        <section
          id="overview"
          className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container-low"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-5">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                One cohesive ecosystem instead of scattered tools.
              </h2>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-6">
              <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Move seamlessly from a morning STEM tutorial to a robotics team workspace, join a live mentor session, or spend quiet time reading scripture — all with a single identity and age-aware privacy defaults.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex flex-col gap-1">
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Unified identity
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    One profile, saved library, and thread history across every module.
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Youth Safeguard Mode
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Private DOB checks, moderated clubs, and explicit DM controls.
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Calm across screens
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Crisp daylight workspace with optional low-glare dark mode.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* D. Explore the Ecosystem (Asymmetric Editorial Bento) */}
        <section
          id="ecosystem"
          className="border-b border-light-outline-variant dark:border-dark-outline-variant"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 flex flex-col gap-10">
            <div className="max-w-2xl flex flex-col gap-2">
              <span className="font-mono text-mono-sm uppercase tracking-[0.08em] text-light-primary dark:text-dark-primary">
                Explore the ecosystem
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                Designed around how young builders learn and connect.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Lead Showcase Card */}
              <Card
                surface="lowest"
                padding="none"
                className="lg:col-span-7 overflow-hidden flex flex-col justify-between"
              >
                <div className="aspect-[16/9] bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                  {!liveImgFailed ? (
                    <img
                      src="/src/assets/images/nigerian_live_mentor_1797094461408.jpg"
                      alt="Mentor guiding students during an interactive live classroom session"
                      referrerPolicy="no-referrer"
                      onError={() => setLiveImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <MaterialIcon name="cast_for_education" size="xl" className="text-light-primary dark:text-dark-primary" />
                    </div>
                  )}
                </div>
                <div className="p-6 flex flex-col justify-between gap-5 flex-1">
                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                      Communities, Messaging &amp; Live Classrooms
                    </span>
                    <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                      Collaborate in moderated clubs and interactive mentor sessions
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Join topic-focused guilds, raise your hand in live virtual workshops, and stay connected with peers and mentors through structured group chats.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-5 pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant">
                    <Link
                      to="/communities"
                      className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline inline-flex items-center gap-1"
                    >
                      <span>Explore communities</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                    <Link
                      to="/live"
                      className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary hover:underline inline-flex items-center gap-1"
                    >
                      <span>Live classrooms</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                  </div>
                </div>
              </Card>

              {/* Stacked Secondary Pillars */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                <Card surface="lowest" padding="lg" className="flex-1 flex flex-col justify-between gap-5">
                  <div className="flex items-start gap-4">
                    <div className="w-20 h-20 rounded-lg overflow-hidden bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shrink-0">
                      {!makerImgFailed ? (
                        <img
                          src="/src/assets/images/nigerian_makerspace_lab_1797094461772.jpg"
                          alt="Students assembling collaborative robotics hardware in makerspace"
                          referrerPolicy="no-referrer"
                          onError={() => setMakerImgFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <MaterialIcon name="precision_manufacturing" size="lg" />
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                        Watch, Projects &amp; Events
                      </span>
                      <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Curated lessons and team build workspaces
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Learn from concise mentor videos, track engineering milestones, and showcase projects at community events.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-5 pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant">
                    <Link
                      to="/watch"
                      className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline inline-flex items-center gap-1"
                    >
                      <span>Open Watch</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                    <Link
                      to="/projects"
                      className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary hover:underline inline-flex items-center gap-1"
                    >
                      <span>Projects hub</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                  </div>
                </Card>

                <Card surface="lowest" padding="lg" className="flex-1 flex flex-col justify-between gap-5">
                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                      Arcade, Bible &amp; Study Library
                    </span>
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Play STEM logic challenges and grow through daily study
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Practice circuit puzzles in single or multiplayer lobbies, browse facilitator kits, and read the full 66-book Bible with audio and personal notes.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-5 pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant">
                    <Link
                      to="/arcade"
                      className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline inline-flex items-center gap-1"
                    >
                      <span>Enter Arcade</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                    <Link
                      to="/bible"
                      className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary hover:underline inline-flex items-center gap-1"
                    >
                      <span>Bible reader</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                    <Link
                      to="/resources"
                      className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary hover:underline inline-flex items-center gap-1"
                    >
                      <span>Resources</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* E. How It Works */}
        <section
          id="how-it-works"
          className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container-low"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 flex flex-col gap-10">
            <div className="max-w-2xl flex flex-col gap-2">
              <span className="font-mono text-mono-sm uppercase tracking-[0.08em] text-light-primary dark:text-dark-primary">
                How it works
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                From onboarding to your first shared build in minutes.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {HOW_IT_WORKS.map((item) => (
                <div
                  key={item.step}
                  className="pt-5 border-t-2 border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2.5"
                >
                  <span className="font-mono text-mono-md font-medium text-light-primary dark:text-dark-primary tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {item.title}
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* F. Final CTA & Contact Section */}
        <section id="support" className="bg-light-surface dark:bg-dark-surface">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 flex flex-col gap-5">
              <span className="font-mono text-mono-sm uppercase tracking-[0.08em] text-light-primary dark:text-dark-primary">
                Ready to begin
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                Join a calmer, safer space for curious minds.
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Whether you are an independent learner, a mentor leading weekly labs, or a school coordinator, you can start for free or send us a note directly.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={user ? workspacePath : '/auth/signup'}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container hover:bg-light-primary-container dark:hover:brightness-110 transition-all font-label text-label-lg whitespace-nowrap shadow-xs"
                >
                  <span>{user ? 'Open workspace' : 'Create free account'}</span>
                  <MaterialIcon name="arrow_forward" size="sm" />
                </Link>
                {!user && (
                  <Link
                    to="/auth/signin"
                    className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors whitespace-nowrap"
                  >
                    Sign in
                  </Link>
                )}
              </div>
            </div>

            <Card surface="lowest" padding="lg" className="lg:col-span-7 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Contact TechTotsGen
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Questions about schools, community partnerships, or youth safety?
                </p>
              </div>

              {submitted && (
                <SuccessBanner
                  title="Message sent successfully"
                  message="Thank you for reaching out. Our support team will respond to your email shortly."
                />
              )}

              <form onSubmit={handleContactSubmit} noValidate className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  rows={4}
                  placeholder="How can we help your family or school?"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  error={formErrors.message}
                  aria-label="Message"
                />
                <div className="flex justify-end pt-1">
                  <Button type="submit" variant="primary">
                    Send message
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        </section>
      </main>

      {/* G. Quiet Footer */}
      <footer className="border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container-low">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-2.5">
            <BrandLogo to="/" size="sm" showWordmark={false} />
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              TechTotsGen · Sparking Curiosity, Building the Future.
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-7">
            <Link
              to="/discover"
              className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Discover
            </Link>
            <Link
              to="/bible"
              className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Bible
            </Link>
            <Link
              to="/auth/signin"
              className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Sign in
            </Link>
            <Link
              to="/auth/signup"
              className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Get started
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
