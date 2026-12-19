import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Button, Input, MaterialIcon, SuccessBanner, Textarea } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { LandingBackdrop } from './components/LandingBackdrop';
import { LandingHeader } from './components/LandingHeader';
import { LandingMobileNav } from './components/LandingMobileNav';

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

const EYEBROW_CLASS =
  'font-mono text-mono-sm uppercase tracking-[0.16em] text-light-primary dark:text-dark-primary';

const MUTED_TEXT = 'text-light-on-surface-variant dark:text-dark-on-surface-variant';

const CARD_LINK_CLASS =
  'inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-white/70 bg-white/60 px-3.5 py-1.5 font-label text-label-md text-light-on-surface transition-colors hover:bg-white/90 dark:border-white/10 dark:bg-white/5 dark:text-dark-on-surface dark:hover:bg-white/10';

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
      className={`relative flex min-h-dvh flex-col overflow-x-clip pb-mobile-nav-clearance text-light-on-surface dark:text-dark-on-surface ${MUTED_TEXT}`}
    >
      <LandingBackdrop />

      <LandingHeader isSignedIn={Boolean(user)} workspacePath={workspacePath} />

      <main className="relative z-10 flex-1">
        {/* Hero */}
        <section className="px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-20 lg:px-8">
          <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 text-center sm:gap-7">
            <span className="glass-chip inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-mono text-mono-sm uppercase tracking-[0.14em]">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-light-primary/70 dark:bg-dark-primary/70" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-light-primary dark:bg-dark-primary" />
              </span>
              Unified learning &amp; creative ecosystem
            </span>

            <h1 className="font-display text-[clamp(2.5rem,1rem+5vw,4.5rem)] font-extrabold leading-[1.02] tracking-[-0.045em] text-balance">
              Sparking curiosity.
              <br />
              <span className="text-gradient-brand">Building the future.</span>
            </h1>

            <p className="max-w-2xl font-body text-body-lg leading-relaxed text-pretty">
              TechTotsGen brings moderated communities, live STEM classrooms, team project
              workspaces, logic arcade games, and scripture study into one calm, age-safe digital
              home.
            </p>

            <div className="flex w-full flex-col items-stretch justify-center gap-3 pt-1 sm:w-auto sm:flex-row sm:items-center">
              <Link
                to={user ? workspacePath : '/auth/signup'}
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-light-primary px-7 py-3 font-label text-label-lg text-white shadow-[0_16px_40px_-16px_rgba(37,99,235,0.85)] transition-all hover:bg-light-primary-container active:scale-[0.98] dark:bg-dark-primary-container dark:text-white dark:hover:brightness-110"
              >
                <span>{user ? 'Go to workspace' : 'Get started free'}</span>
                <MaterialIcon name="arrow_forward" size="md" />
              </Link>
              <Link
                to="/home"
                className="glass-chip inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full px-6 py-3 font-label text-label-lg text-light-on-surface transition-all hover:brightness-[1.02] active:scale-[0.98] dark:text-dark-on-surface"
              >
                <MaterialIcon
                  name="explore"
                  size="md"
                  className="text-light-primary dark:text-dark-primary"
                />
                <span>Explore workspace</span>
              </Link>
            </div>

            <p className="font-body text-body-sm">
              Youth Safeguard defaults · Mentor-moderated classrooms · One unified account
            </p>
          </div>

          <div className="relative mx-auto mt-12 max-w-5xl sm:mt-16">
            <div className="glass-panel rounded-[1.75rem] p-2 sm:p-2.5">
              <div className="overflow-hidden rounded-[1.35rem] bg-light-surface-container dark:bg-dark-surface-container">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/nigerian_hero_studio_1797094460859.jpg"
                    alt="Students, families, and mentors collaborating on laptops and robotics kits inside a technology studio"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="aspect-[4/3] w-full object-cover sm:aspect-[16/8]"
                  />
                ) : (
                  <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 p-8 text-center sm:aspect-[16/8]">
                    <MaterialIcon
                      name="hub"
                      size="xl"
                      className="text-light-primary dark:text-dark-primary"
                    />
                    <span className="font-title text-title-md">Collaborative Learning Studio</span>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-3 px-3 py-3 sm:px-4">
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Built for families, schools, and young makers
                  </span>
                  <span className="truncate font-body text-body-sm">
                    Feeds, live rooms, and project milestones connected under one roof
                  </span>
                </div>
                <Link to="/discover" className={CARD_LINK_CLASS}>
                  <span>Browse</span>
                  <MaterialIcon name="chevron_right" size="sm" />
                </Link>
              </div>
            </div>

            <div className="glass-chip absolute -left-4 top-10 hidden animate-float-soft items-center gap-2.5 rounded-2xl px-3.5 py-2.5 lg:flex">
              <MaterialIcon
                name="groups"
                size="md"
                className="text-light-primary dark:text-dark-primary"
              />
              <div className="flex flex-col leading-tight">
                <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  Moderated clubs
                </span>
                <span className="font-body text-body-sm">Safe by default</span>
              </div>
            </div>

            <div className="glass-chip absolute -right-4 bottom-24 hidden items-center gap-2.5 rounded-2xl px-3.5 py-2.5 lg:flex">
              <MaterialIcon
                name="science"
                size="md"
                className="text-light-primary dark:text-dark-primary"
              />
              <div className="flex flex-col leading-tight">
                <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  Live STEM labs
                </span>
                <span className="font-body text-body-sm">Mentor-led sessions</span>
              </div>
            </div>
          </div>
        </section>

        {/* Overview */}
        <section id="overview" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-12 lg:items-start">
            <div className="flex flex-col gap-4 lg:col-span-5">
              <span className={EYEBROW_CLASS}>One ecosystem</span>
              <h2 className="font-headline text-headline-lg-mobile text-balance tracking-[-0.02em] text-light-on-surface dark:text-dark-on-surface md:text-headline-lg">
                One cohesive ecosystem instead of scattered tools.
              </h2>
            </div>

            <div className="flex flex-col gap-6 lg:col-span-7">
              <p className="font-body text-body-lg leading-relaxed text-pretty">
                Move seamlessly from a morning STEM tutorial to a robotics team workspace, join a
                live mentor session, or spend quiet time reading scripture — all with a single
                identity and age-aware privacy defaults.
              </p>

              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  {
                    icon: 'badge',
                    title: 'Unified identity',
                    text: 'One profile, saved library, and thread history across every module.',
                  },
                  {
                    icon: 'shield_person',
                    title: 'Youth Safeguard Mode',
                    text: 'Private DOB checks, moderated clubs, and explicit DM controls.',
                  },
                  {
                    icon: 'dark_mode',
                    title: 'Calm across screens',
                    text: 'Crisp daylight workspace with optional low-glare dark mode.',
                  },
                ].map((feature) => (
                  <div key={feature.title} className="glass-chip flex flex-col gap-2 rounded-2xl p-4">
                    <MaterialIcon
                      name={feature.icon}
                      size="md"
                      className="text-light-primary dark:text-dark-primary"
                    />
                    <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                      {feature.title}
                    </span>
                    <span className="font-body text-body-sm">{feature.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Ecosystem */}
        <section id="ecosystem" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-10">
            <div className="flex max-w-2xl flex-col gap-3">
              <span className={EYEBROW_CLASS}>Explore the ecosystem</span>
              <h2 className="font-headline text-headline-lg-mobile text-balance tracking-[-0.02em] text-light-on-surface dark:text-dark-on-surface md:text-headline-lg">
                Designed around how young builders learn and connect.
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
              <article className="glass-panel flex flex-col overflow-hidden rounded-3xl lg:col-span-7">
                <div className="aspect-[16/9] overflow-hidden bg-light-surface-container dark:bg-dark-surface-container">
                  {!liveImgFailed ? (
                    <img
                      src="/src/assets/images/nigerian_live_mentor_1797094461408.jpg"
                      alt="Mentor guiding students during an interactive live classroom session"
                      referrerPolicy="no-referrer"
                      onError={() => setLiveImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <MaterialIcon
                        name="cast_for_education"
                        size="xl"
                        className="text-light-primary dark:text-dark-primary"
                      />
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col justify-between gap-5 p-5 sm:p-6">
                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                      Communities, Messaging &amp; Live Classrooms
                    </span>
                    <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                      Collaborate in moderated clubs and interactive mentor sessions
                    </h3>
                    <p className="font-body text-body-md">
                      Join topic-focused guilds, raise your hand in live virtual workshops, and stay
                      connected with peers and mentors through structured group chats.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 pt-4">
                    <Link to="/communities" className={CARD_LINK_CLASS}>
                      <span>Explore communities</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                    <Link to="/live" className={CARD_LINK_CLASS}>
                      <span>Live classrooms</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                  </div>
                </div>
              </article>

              <div className="flex flex-col gap-4 lg:col-span-5">
                <article className="glass-panel flex flex-1 flex-col justify-between gap-5 rounded-3xl p-5 sm:p-6">
                  <div className="flex items-start gap-4">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-white/60 bg-light-surface-container dark:border-white/10 dark:bg-dark-surface-container">
                      {!makerImgFailed ? (
                        <img
                          src="/src/assets/images/nigerian_makerspace_lab_1797094461772.jpg"
                          alt="Students assembling collaborative robotics hardware in makerspace"
                          referrerPolicy="no-referrer"
                          onError={() => setMakerImgFailed(true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <MaterialIcon name="precision_manufacturing" size="lg" />
                        </div>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                        Watch, Projects &amp; Events
                      </span>
                      <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Curated lessons and team build workspaces
                      </h3>
                      <p className="font-body text-body-sm">
                        Learn from concise mentor videos, track engineering milestones, and showcase
                        projects at community events.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 pt-4">
                    <Link to="/watch" className={CARD_LINK_CLASS}>
                      <span>Open Watch</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                    <Link to="/projects" className={CARD_LINK_CLASS}>
                      <span>Projects hub</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                  </div>
                </article>

                <article className="glass-panel flex flex-1 flex-col justify-between gap-5 rounded-3xl p-5 sm:p-6">
                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                      Arcade, Bible &amp; Study Library
                    </span>
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Play STEM logic challenges and grow through daily study
                    </h3>
                    <p className="font-body text-body-sm">
                      Practice circuit puzzles in single or multiplayer lobbies, browse facilitator
                      kits, and read the full 66-book Bible with audio and personal notes.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 pt-4">
                    <Link to="/arcade" className={CARD_LINK_CLASS}>
                      <span>Enter Arcade</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                    <Link to="/bible" className={CARD_LINK_CLASS}>
                      <span>Bible reader</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                    <Link to="/resources" className={CARD_LINK_CLASS}>
                      <span>Resources</span>
                      <MaterialIcon name="chevron_right" size="sm" />
                    </Link>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-10">
            <div className="flex max-w-2xl flex-col gap-3">
              <span className={EYEBROW_CLASS}>How it works</span>
              <h2 className="font-headline text-headline-lg-mobile text-balance tracking-[-0.02em] text-light-on-surface dark:text-dark-on-surface md:text-headline-lg">
                From onboarding to your first shared build in minutes.
              </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {HOW_IT_WORKS.map((item) => (
                <div key={item.step} className="glass-panel flex flex-col gap-3 rounded-3xl p-6">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-light-primary/10 font-mono text-mono-md font-medium tabular-nums text-light-primary dark:bg-dark-primary/15 dark:text-dark-primary">
                    {item.step}
                  </span>
                  <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    {item.title}
                  </h3>
                  <p className="font-body text-body-md">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA & Contact */}
        <section id="support" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-12 lg:items-start">
            <div className="flex flex-col gap-5 lg:col-span-5">
              <span className={EYEBROW_CLASS}>Ready to begin</span>
              <h2 className="font-headline text-headline-lg-mobile text-balance tracking-[-0.02em] text-light-on-surface dark:text-dark-on-surface md:text-headline-lg">
                Join a calmer, safer space for curious minds.
              </h2>
              <p className="font-body text-body-md text-pretty">
                Whether you are an independent learner, a mentor leading weekly labs, or a school
                coordinator, you can start for free or send us a note directly.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={user ? workspacePath : '/auth/signup'}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-light-primary px-5 py-2.5 font-label text-label-lg text-white shadow-[0_12px_32px_-14px_rgba(37,99,235,0.85)] transition-all hover:bg-light-primary-container active:scale-[0.98] dark:bg-dark-primary-container dark:text-white dark:hover:brightness-110"
                >
                  <span>{user ? 'Open workspace' : 'Create free account'}</span>
                  <MaterialIcon name="arrow_forward" size="sm" />
                </Link>
                {!user && (
                  <Link
                    to="/auth/signin"
                    className="glass-chip inline-flex min-h-[46px] items-center justify-center whitespace-nowrap rounded-full px-5 py-2.5 font-label text-label-lg text-light-on-surface transition-colors dark:text-dark-on-surface"
                  >
                    Sign in
                  </Link>
                )}
              </div>
            </div>

            <div className="glass-panel flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-7">
              <div className="flex flex-col gap-1">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Contact TechTotsGen
                </h3>
                <p className="font-body text-body-sm">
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
                  rows={4}
                  placeholder="How can we help your family or school?"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  error={formErrors.message}
                  aria-label="Message"
                />
                <div className="flex justify-end pt-1">
                  <Button type="submit" variant="primary" className="rounded-full">
                    Send message
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/50 px-4 py-8 backdrop-blur-xl dark:border-white/10 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-2.5">
            <span className="font-display text-[15px] font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface">
              TechTotsGen
            </span>
            <span className="font-body text-body-sm">
              · Sparking Curiosity, Building the Future.
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-7">
            <Link
              to="/discover"
              className="font-body text-body-sm transition-colors hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Discover
            </Link>
            <Link
              to="/bible"
              className="font-body text-body-sm transition-colors hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Bible
            </Link>
            <Link
              to="/auth/signin"
              className="font-body text-body-sm transition-colors hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Sign in
            </Link>
            <Link
              to="/auth/signup"
              className="font-body text-body-sm transition-colors hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Get started
            </Link>
            <Link
              to="/support"
              className="font-body text-body-sm transition-colors hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Support
            </Link>
          </div>
        </div>
      </footer>

      <LandingMobileNav />
    </div>
  );
}
