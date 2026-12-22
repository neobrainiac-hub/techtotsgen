import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  MaterialIcon,
  Tabs,
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  PROJECT_CATEGORIES,
  createProject,
  createProjectSchema,
  fetchProjectsHub,
} from '../../../services/projectsService';
import type { ProjectSummary } from '../../../types/domain';

type ProjectsTab = 'my-projects' | 'directory' | 'create';

export function ProjectsHubPage() {
  const { user, profile, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<ProjectsTab>('my-projects');
  const [searchQuery, setSearchQuery] = useState('');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [category, setCategory] = useState<string>(PROJECT_CATEGORIES[0]);
  const [visibility, setVisibility] = useState<'public' | 'team'>('public');
  const [repositoryLabel, setRepositoryLabel] = useState('');
  const [initialMilestone, setInitialMilestone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchProjectsHub(user?.id ?? null);
      setProjects(res.projects);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [projects, searchQuery]);

  const myProjects = useMemo(
    () => filteredProjects.filter((p) => p.viewerRole !== 'none'),
    [filteredProjects],
  );

  const publicDirectory = useMemo(
    () => filteredProjects.filter((p) => p.visibility === 'public' || p.viewerRole !== 'none'),
    [filteredProjects],
  );

  const handleCreateProject = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (isConfigured && !user) {
      navigate('/auth/signin?next=/projects');
      return;
    }

    const parsed = createProjectSchema.safeParse({
      title,
      summary,
      category,
      visibility,
      repositoryLabel,
      initialMilestone,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check your project details.');
      return;
    }

    const ownerSummary = {
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'creator',
    };

    if (!isConfigured || !user) {
      const localProject: ProjectSummary = {
        id: `preview-project-${Date.now()}`,
        ownerId: ownerSummary.id,
        owner: ownerSummary,
        title: parsed.data.title,
        summary: parsed.data.summary,
        category: parsed.data.category,
        visibility: parsed.data.visibility,
        status: 'active',
        repositoryLabel: parsed.data.repositoryLabel || '',
        coverUrl: '/src/assets/images/project_autonomous_rover_1797092548095.jpg',
        membersCount: 1,
        milestonesTotal: parsed.data.initialMilestone ? 1 : 0,
        milestonesCompleted: 0,
        viewerRole: 'lead',
        createdAt: new Date().toISOString(),
      };
      setProjects((prev) => [localProject, ...prev]);
      setTitle('');
      setSummary('');
      setRepositoryLabel('');
      setInitialMilestone('');
      setActiveTab('my-projects');
      return;
    }

    setCreating(true);
    try {
      const created = await createProject({
        ownerId: user.id,
        ownerSummary,
        title: parsed.data.title,
        summary: parsed.data.summary,
        category: parsed.data.category,
        visibility: parsed.data.visibility,
        repositoryLabel: parsed.data.repositoryLabel,
        initialMilestone: parsed.data.initialMilestone,
      });
      setProjects((prev) => [created, ...prev]);
      navigate(`/explore/projects/${created.id}`);
    } catch (err) {
      setFormError(formatAuthError(err));
    } finally {
      setCreating(false);
    }
  };

  const renderProjectGrid = (items: ProjectSummary[]) => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
      {items.map((proj) => {
        const pct =
          proj.milestonesTotal > 0
            ? Math.round((proj.milestonesCompleted / proj.milestonesTotal) * 100)
            : 0;
        return (
          <Card
            key={proj.id}
            surface="low"
            padding="none"
            className="overflow-hidden flex flex-col"
          >
            <div className="aspect-video bg-light-surface-container dark:bg-dark-surface-container">
              {proj.coverUrl ? (
                <img
                  src={proj.coverUrl}
                  alt={proj.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <MaterialIcon name="folder_special" size="xl" />
                </div>
              )}
            </div>

            <div className="p-gutter-md sm:p-gutter-lg flex-1 flex flex-col justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                    {proj.category} · {proj.visibility === 'team' ? 'Team only' : 'Public'}
                  </span>
                  <Badge variant={proj.status === 'completed' ? 'success' : 'neutral'}>
                    {proj.status === 'active'
                      ? 'Active'
                      : proj.status === 'completed'
                        ? 'Completed'
                        : 'Archived'}
                  </Badge>
                </div>

                <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  {proj.title}
                </h3>

                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                  {proj.summary}
                </p>

                <div className="flex flex-col gap-1 pt-2">
                  <div className="flex items-center justify-between font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    <span>
                      {proj.milestonesCompleted}/{proj.milestonesTotal} milestones
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                    <div
                      className="h-full bg-light-primary dark:bg-dark-primary transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex items-center gap-gutter-xs min-w-0">
                  <Avatar
                    src={proj.owner.avatarUrl}
                    name={proj.owner.displayName}
                    size="sm"
                  />
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate tabular-nums">
                    {proj.membersCount} member{proj.membersCount === 1 ? '' : 's'}
                  </span>
                </div>

                <Link to={`/explore/projects/${proj.id}`} className="shrink-0">
                  <Button variant="primary" size="sm">
                    Open workspace
                  </Button>
                </Link>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );

  return (
    <AppShell
      title="Projects"
      primaryAction={
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => setActiveTab('create')}
        >
          <MaterialIcon name="add" size="md" />
          <span className="hidden sm:inline">New project</span>
          <span className="sm:hidden">New</span>
        </Button>
      }
    >
      <div className="max-w-5xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Collaborative Projects &amp; Teams
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Organize milestones, review hardware and software builds, and ship team showcases together.
            </p>
          </div>

          {activeTab !== 'create' && (
            <div className="w-full md:w-72">
              <Input
                aria-label="Search projects"
                placeholder="Search project title or track..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          )}
        </div>

        <Tabs
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as ProjectsTab)}
          items={[
            {
              id: 'my-projects',
              label: 'My Projects',
              icon: 'folder_special',
              count: myProjects.length,
            },
            {
              id: 'directory',
              label: 'Directory',
              icon: 'explore',
              count: publicDirectory.length,
            },
            {
              id: 'create',
              label: 'Create Project',
              icon: 'add_circle_outline',
            },
          ]}
        />

        {error && <ErrorBanner title="Projects error" message={error} onRetry={loadProjects} />}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : activeTab === 'my-projects' ? (
          myProjects.length === 0 ? (
            <EmptyState
              icon="folder_special"
              title="No active team projects yet"
              description="Join an open build in the Directory or spin up a fresh team workspace."
              action={
                <Button variant="primary" onClick={() => setActiveTab('create')}>
                  Create your first project
                </Button>
              }
            />
          ) : (
            renderProjectGrid(myProjects)
          )
        ) : activeTab === 'directory' ? (
          publicDirectory.length === 0 ? (
            <EmptyState
              icon="search_off"
              title="No matching public projects"
              description="Try another keyword or launch a new project workspace."
            />
          ) : (
            renderProjectGrid(publicDirectory)
          )
        ) : (
          <Card surface="low" className="max-w-2xl flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-1">
              <h3 className="font-title text-title-lg">Start a Team Workspace</h3>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                You will automatically be assigned as Project Lead with milestone and submission management access.
              </p>
            </div>

            <form onSubmit={handleCreateProject} className="flex flex-col gap-gutter-md" noValidate>
              {formError && <ErrorBanner title="Check project fields" message={formError} />}

              <Input
                label="Project title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Solar Telemetry Weather Station"
                required
              />

              <Textarea
                label="Project summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Describe what your team is building and what roles or skills are helpful."
                rows={3}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Category
                  </span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low shadow-xs font-body text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                  >
                    {PROJECT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Visibility
                  </span>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as 'public' | 'team')}
                    className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low shadow-xs font-body text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                  >
                    <option value="public">Public (Discoverable in Directory)</option>
                    <option value="team">Team Only (Private to Members)</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <Input
                  label="Repository or kit label (optional)"
                  value={repositoryLabel}
                  onChange={(e) => setRepositoryLabel(e.target.value)}
                  placeholder="e.g., techtots-weather-node"
                />
                <Input
                  label="First milestone (optional)"
                  value={initialMilestone}
                  onChange={(e) => setInitialMilestone(e.target.value)}
                  placeholder="e.g., Wire BME280 sensor array"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setActiveTab('my-projects')}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={creating}>
                  {creating ? 'Creating workspace...' : 'Create workspace'}
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
