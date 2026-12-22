import { Link } from 'react-router-dom';
import { Badge, BrandLogo, Card, MaterialIcon, ThemeToggle } from '../../components/ui';

interface ValuePillar {
  icon: string;
  title: string;
  description: string;
  items: string[];
}

interface PublicPreview {
  id: string;
  kind: string;
  title: string;
  description: string;
  meta: string;
  metaIcon: string;
  image: string;
  imageAlt: string;
  href: string;
  cta: string;
}

/**
 * Curated, static discovery previews.
 *
 * Row-level security blocks anonymous reads of communities, projects and
 * resources, so this public page never queries Supabase. The content below is
 * illustrative and each card routes a visitor to sign in with a clear next path.
 */
const PUBLIC_PREVIEWS: PublicPreview[] = [
  {
    id: 'communities',
    kind: 'Community',
    title: 'Creative Code Collective',
    description:
      'A public community where young coders share weekly builds and swap feedback.',
    meta: '1,240 members · 18 discussions',
    metaIcon: 'groups',
    image: '/src/assets/images/community_creative_code_1797091596776.jpg',
    imageAlt: 'Learners collaborating around laptops in a TechTotsGen community meetup',
    href: '/auth/signin?next=/explore/communities',
    cta: 'Sign in to join the conversation',
  },
  {
    id: 'projects',
    kind: 'Project',
    title: 'Autonomous Rover Showcase',
    description:
      'A teen team documents their sensor-driven rover from first sketch to final demo.',
    meta: '3 published projects · 42 build logs',
    metaIcon: 'handyman',
    image: '/src/assets/images/project_autonomous_rover_1797092548095.jpg',
    imageAlt: 'A student-built autonomous rover on a workbench in a makerspace',
    href: '/auth/signin?next=/explore/projects',
    cta: 'Sign in to view the showcase',
  },
  {
    id: 'resources',
    kind: 'Learning resource',
    title: 'Python Loops Lab',
    description:
      'A guided first-lesson walkthrough that turns loops into a working mini game.',
    meta: '24 resources · 6 guided tracks',
    metaIcon: 'menu_book',
    image: '/src/assets/images/watch_python_loops_lab_1797092020406.jpg',
    imageAlt: 'A learner following a Python lesson on screen during a coding lab',
    href: '/auth/signin?next=/learning/courses',
    cta: 'Sign in to start learning',
  },
];

const VALUE_PILLARS: ValuePillar[] = [
  {
    icon: 'school',
    title: 'Learn',
    description: 'Structured pathways that meet every learner where they are.',
    items: ['Classes', 'Live sessions', 'Reading plans'],
  },
  {
    icon: 'handyman',
    title: 'Build',
    description: 'Turn ideas into real, shareable work with mentor feedback.',
    items: ['Projects', 'Showcases'],
  },
  {
    icon: 'diversity_3',
    title: 'Belong',
    description: 'Friendly, moderated spaces to ask questions and grow together.',
    items: ['Communities', 'Messaging'],
  },
];

const PRIMARY_ACTION_CLASSES =
  'inline-flex min-h-[44px] items-center justify-center gap-gutter-sm rounded-lg bg-light-primary px-gutter-lg font-label text-label-lg text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:bg-dark-primary-container dark:text-dark-on-primary-container dark:hover:brightness-110';

const SECONDARY_ACTION_CLASSES =
  'inline-flex min-h-[44px] items-center justify-center gap-gutter-sm rounded-lg border border-light-outline-variant bg-light-surface px-gutter-lg font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:border-dark-outline-variant dark:bg-dark-surface-container dark:text-dark-on-surface dark:hover:bg-dark-surface-container-high dark:focus-visible:ring-dark-primary/60';

const HEADER_PRIMARY_CLASSES =
  'inline-flex min-h-[40px] items-center justify-center rounded-lg bg-light-primary px-2.5 font-label text-label-md whitespace-nowrap text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:bg-dark-primary-container dark:text-dark-on-primary-container dark:hover:brightness-110 sm:px-gutter-md sm:text-label-lg';

const HEADER_SECONDARY_CLASSES =
  'inline-flex min-h-[40px] items-center justify-center rounded-lg px-2.5 font-label text-label-md whitespace-nowrap text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container hover:text-light-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:text-dark-on-surface-variant dark:hover:bg-dark-surface-container-high dark:hover:text-dark-on-surface dark:focus-visible:ring-dark-primary/60 sm:px-gutter-md sm:text-label-lg';

const FOOTER_LINK_CLASSES =
  'inline-flex min-h-[40px] items-center font-label text-label-md text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:text-light-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface dark:focus-visible:ring-dark-primary/60';

export function WelcomePage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-light-background text-light-on-surface dark:bg-dark-background dark:text-dark-on-surface">
      <header className="border-b border-light-outline-variant bg-light-surface dark:border-dark-outline-variant dark:bg-dark-surface-container">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-gutter-sm gap-y-gutter-xs px-4 py-gutter-sm sm:h-16 sm:flex-nowrap sm:px-6 sm:py-0 lg:px-8">
          <BrandLogo to="/" size="md" />
          <div className="flex items-center gap-1 sm:gap-gutter-sm">
            <ThemeToggle />
            <Link to="/auth/signin" className={HEADER_SECONDARY_CLASSES}>
              Sign in
            </Link>
            <Link to="/auth/signup" className={HEADER_PRIMARY_CLASSES}>
              Create account
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section
          aria-labelledby="welcome-hero-heading"
          className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-gutter-lg px-4 py-gutter-xl sm:px-6 lg:grid-cols-2 lg:gap-gutter-xl lg:px-8 lg:py-section"
        >
          <div className="flex min-w-0 flex-col items-start gap-gutter-md">
            <Badge variant="neutral">Public preview · open to everyone</Badge>
            <h1
              id="welcome-hero-heading"
              className="font-display text-display-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Sparking Curiosity, Building the Future.
            </h1>
            <p className="max-w-xl font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
              TechTotsGen brings classes, live mentor sessions, hands-on projects and supportive
              communities into one calm space where young builders learn by making.
            </p>
            <div className="flex w-full flex-col gap-gutter-sm pt-gutter-xs sm:w-auto sm:flex-row sm:items-center">
              <Link to="/auth/signup" className={PRIMARY_ACTION_CLASSES}>
                <span>Create account</span>
                <MaterialIcon name="arrow_forward" size="sm" />
              </Link>
              <Link to="/auth/signin" className={SECONDARY_ACTION_CLASSES}>
                <span>Sign in</span>
              </Link>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Free to browse public communities, projects and learning resources.
            </p>
          </div>

          <figure className="min-w-0 overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface dark:border-dark-outline-variant dark:bg-dark-surface-container">
            <img
              src="/src/assets/images/nigerian_hero_studio_1797094460859.jpg"
              alt="Learners and mentors building a robotics project together in a TechTotsGen studio"
              className="aspect-[4/3] w-full object-cover"
            />
            <figcaption className="flex items-start gap-gutter-sm border-t border-light-outline-variant px-gutter-md py-gutter-sm dark:border-dark-outline-variant">
              <MaterialIcon
                name="school"
                size="sm"
                className="mt-0.5 shrink-0 text-light-primary dark:text-dark-primary"
              />
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Mentor-led studio sessions where curiosity turns into working prototypes.
              </span>
            </figcaption>
          </figure>
        </section>

        <section
          aria-labelledby="welcome-pillars-heading"
          className="border-y border-light-outline-variant dark:border-dark-outline-variant"
        >
          <div className="mx-auto w-full max-w-6xl px-4 py-gutter-xl sm:px-6 lg:px-8 lg:py-section">
            <div className="flex flex-col gap-gutter-xs">
              <h2
                id="welcome-pillars-heading"
                className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Learn. Build. Belong.
              </h2>
              <p className="max-w-2xl font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Three simple ideas shape everything on TechTotsGen, from a first reading plan to a
                finished showcase project.
              </p>
            </div>

            <div className="mt-gutter-lg grid grid-cols-1 gap-gutter-md md:grid-cols-3">
              {VALUE_PILLARS.map((pillar) => (
                <Card key={pillar.title} surface="low" className="flex flex-col gap-gutter-sm">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-light-outline-variant bg-light-surface-container text-light-primary dark:border-dark-outline-variant dark:bg-dark-surface-container-high dark:text-dark-primary">
                    <MaterialIcon name={pillar.icon} size="lg" />
                  </span>
                  <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {pillar.title}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {pillar.description}
                  </p>
                  <ul className="flex flex-col gap-1">
                    {pillar.items.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-gutter-xs font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        <MaterialIcon
                          name="check"
                          size="sm"
                          className="mt-0.5 shrink-0 text-light-primary dark:text-dark-primary"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="welcome-discovery-heading"
          className="mx-auto w-full max-w-6xl px-4 py-gutter-xl sm:px-6 lg:px-8 lg:py-section"
        >
          <div className="flex flex-col gap-gutter-xs">
            <h2
              id="welcome-discovery-heading"
              className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Explore before you sign in
            </h2>
            <p className="max-w-2xl font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Public communities, projects and learning resources are open to browse. A free account
              unlocks joining, publishing and progress tracking.
            </p>
          </div>

          <div className="mt-gutter-lg grid grid-cols-1 gap-gutter-md md:grid-cols-3">
            {PUBLIC_PREVIEWS.map((preview) => (
              <Link
                key={preview.id}
                to={preview.href}
                className="group flex min-w-0 flex-col overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface transition-colors duration-state-change ease-state-change hover:border-light-outline focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:border-dark-outline-variant dark:bg-dark-surface-container dark:hover:border-dark-outline dark:focus-visible:ring-dark-primary/60"
              >
                <img
                  src={preview.image}
                  alt={preview.imageAlt}
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="flex flex-1 flex-col gap-gutter-xs p-gutter-md">
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <h3 className="min-w-0 font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {preview.title}
                    </h3>
                    <Badge variant="neutral">{preview.kind}</Badge>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {preview.description}
                  </p>
                  <p className="mt-auto flex items-center gap-gutter-xs pt-gutter-xs font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <MaterialIcon name={preview.metaIcon} size="sm" className="shrink-0" />
                    <span>{preview.meta}</span>
                  </p>
                </div>
                <span className="flex items-center justify-between gap-gutter-sm border-t border-light-outline-variant px-gutter-md py-gutter-sm font-label text-label-lg text-light-primary dark:border-dark-outline-variant dark:text-dark-primary">
                  <span>{preview.cta}</span>
                  <MaterialIcon
                    name="arrow_forward"
                    size="sm"
                    className="shrink-0 transition-transform duration-state-change ease-state-change group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="welcome-cta-heading"
          className="mx-auto w-full max-w-6xl px-4 pb-gutter-xl sm:px-6 lg:px-8 lg:pb-section"
        >
          <div className="flex flex-col items-start gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface p-gutter-lg dark:border-dark-outline-variant dark:bg-dark-surface-container sm:p-gutter-xl lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-col gap-gutter-xs">
              <h2
                id="welcome-cta-heading"
                className="font-display text-headline-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Start learning, building and belonging.
              </h2>
              <p className="max-w-xl font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Create a free account to join communities, publish projects and follow live classes
                with mentors.
              </p>
            </div>
            <div className="flex w-full flex-col gap-gutter-sm sm:w-auto sm:flex-row sm:items-center">
              <Link to="/auth/signup" className={PRIMARY_ACTION_CLASSES}>
                <span>Create account</span>
                <MaterialIcon name="arrow_forward" size="sm" />
              </Link>
              <Link to="/auth/signin" className={SECONDARY_ACTION_CLASSES}>
                <span>Sign in</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-light-outline-variant dark:border-dark-outline-variant">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-md px-4 py-gutter-lg sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex min-w-0 flex-col gap-gutter-xs">
            <BrandLogo to="/" size="sm" />
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Sparking Curiosity, Building the Future.
            </p>
          </div>
          <nav
            aria-label="Public footer"
            className="flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-xs"
          >
            <Link to="/auth/signin" className={FOOTER_LINK_CLASSES}>
              Sign in
            </Link>
            <Link to="/auth/signup" className={FOOTER_LINK_CLASSES}>
              Create account
            </Link>
            <Link to="/profile/help" className={FOOTER_LINK_CLASSES}>
              Help &amp; support
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
