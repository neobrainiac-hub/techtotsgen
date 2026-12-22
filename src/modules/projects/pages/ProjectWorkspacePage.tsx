import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
  SuccessBanner,
  Tabs,
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { applyOptimisticMilestoneToggle, executeWithRollback } from '../../../lib/optimistic';
import { formatAuthError } from '../../../services/authService';
import {
  addMilestone,
  createMilestoneSchema,
  fetchProjectWorkspace,
  joinPublicProject,
  submitArtifactSchema,
  submitProjectBuild,
  subscribeProjectWorkspace,
  toggleMilestone,
  updateProjectSettings,
  uploadProjectArtifact,
} from '../../../services/projectsService';
import {
  createComment,
  createCommentSchema,
  fetchComments,
  formatRelativeTime,
  sanitizeExternalHttpUrl,
} from '../../../services/socialService';
import type { CommentItem, ProjectWorkspace } from '../../../types/domain';

type WorkspaceTab = 'progress' | 'team' | 'submissions' | 'settings';

export function ProjectWorkspacePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { user, profile, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('progress');
  const [workspace, setWorkspace] = useState<ProjectWorkspace | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add Milestone form
  const [msTitle, setMsTitle] = useState('');
  const [msDueDate, setMsDueDate] = useState('');
  const [msBusy, setMsBusy] = useState(false);

  // Team Chat / Discussion form
  const [chatText, setChatText] = useState('');
  const [chatBusy, setChatBusy] = useState(false);

  // Build Submission form
  const [artifactUrl, setArtifactUrl] = useState('');
  const [artifactNotes, setArtifactNotes] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submittingBuild, setSubmittingBuild] = useState(false);

  // Settings form
  const [setTitle, setSetTitle] = useState('');
  const [setSummary, setSetSummary] = useState('');
  const [setRepo, setSetRepo] = useState('');
  const [setVisibility, setSetVisibility] = useState<'public' | 'team'>('public');
  const [setStatus, setSetStatus] = useState<'active' | 'completed' | 'archived'>('active');
  const [savingSettings, setSavingSettings] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!projectId) return;
    setError(null);
    try {
      const [wsRes, commentRows] = await Promise.all([
        fetchProjectWorkspace(projectId, user?.id ?? null),
        fetchComments('project', projectId),
      ]);
      setWorkspace(wsRes.workspace);
      setComments(commentRows);
      if (wsRes.workspace) {
        const p = wsRes.workspace.project;
        setSetTitle(p.title);
        setSetSummary(p.summary);
        setSetRepo(p.repositoryLabel);
        setSetVisibility(p.visibility);
        setSetStatus(p.status);
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [projectId, user?.id]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (!projectId || !isConfigured) return;
    const unsubscribe = subscribeProjectWorkspace(projectId, () => {
      void loadWorkspace();
    });
    return unsubscribe;
  }, [isConfigured, loadWorkspace, projectId]);

  const progressPct = useMemo(() => {
    if (!workspace || workspace.milestones.length === 0) return 0;
    const done = workspace.milestones.filter((m) => m.isCompleted).length;
    return Math.round((done / workspace.milestones.length) * 100);
  }, [workspace]);

  const isMember = Boolean(workspace && workspace.project.viewerRole !== 'none');
  const isLead = Boolean(workspace && workspace.project.viewerRole === 'lead');

  const currentAuthorSummary = useMemo(
    () => ({
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'learner',
    }),
    [profile?.avatarUrl, profile?.displayName, profile?.primaryRole, profile?.username, user?.id],
  );

  const handleJoinProject = async () => {
    if (!workspace) return;
    if (isConfigured && !user) {
      navigate(`/auth/signin?next=/projects/${workspace.project.id}`);
      return;
    }
    setError(null);
    try {
      if (isConfigured && user) {
        await joinPublicProject(workspace.project.id, user.id);
        await loadWorkspace();
      } else {
        setWorkspace((prev) =>
          prev
            ? {
                ...prev,
                project: {
                  ...prev.project,
                  viewerRole: 'contributor',
                  membersCount: prev.project.membersCount + 1,
                },
                members: [
                  ...prev.members,
                  {
                    projectId: prev.project.id,
                    userId: currentAuthorSummary.id,
                    role: 'contributor',
                    joinedAt: new Date().toISOString(),
                    profile: currentAuthorSummary,
                  },
                ],
              }
            : prev,
        );
      }
      setNotice('Joined project team as a Contributor.');
    } catch (err) {
      setError(formatAuthError(err));
    }
  };

  const handleToggleMilestone = async (milestoneId: string, currentlyCompleted: boolean) => {
    if (!workspace || !isMember) return;
    const prevWorkspace = workspace;
    const nextCompleted = !currentlyCompleted;
    setError(null);
    await executeWithRollback({
      snapshot: prevWorkspace,
      optimisticValue: applyOptimisticMilestoneToggle(prevWorkspace, milestoneId, nextCompleted),
      applyState: setWorkspace,
      commit: async () => {
        if (isConfigured) {
          await toggleMilestone(milestoneId, nextCompleted);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
    });
  };

  const handleAddMilestone = async (e: FormEvent) => {
    e.preventDefault();
    if (!workspace) return;
    setError(null);

    const parsed = createMilestoneSchema.safeParse({ title: msTitle, dueDate: msDueDate });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check milestone title.');
      return;
    }

    setMsBusy(true);
    try {
      const created = await addMilestone(
        workspace.project.id,
        parsed.data.title,
        parsed.data.dueDate,
      );
      setWorkspace((prev) =>
        prev ? { ...prev, milestones: [...prev.milestones, created] } : prev,
      );
      setMsTitle('');
      setMsDueDate('');
      setNotice('Milestone added to board.');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setMsBusy(false);
    }
  };

  const handlePostDiscussion = async (e: FormEvent) => {
    e.preventDefault();
    if (!workspace) return;
    setError(null);

    const parsed = createCommentSchema.safeParse({ body: chatText });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Enter a message first.');
      return;
    }

    if (!isConfigured || !user) {
      const localComment: CommentItem = {
        id: `preview-proj-chat-${Date.now()}`,
        authorId: currentAuthorSummary.id,
        author: currentAuthorSummary,
        targetType: 'project',
        targetId: workspace.project.id,
        parentId: null,
        body: parsed.data.body,
        createdAt: new Date().toISOString(),
        replies: [],
      };
      setComments((prev) => [...prev, localComment]);
      setChatText('');
      return;
    }

    setChatBusy(true);
    try {
      const created = await createComment({
        authorId: user.id,
        authorSummary: currentAuthorSummary,
        targetType: 'project',
        targetId: workspace.project.id,
        body: parsed.data.body,
      });
      setComments((prev) => [...prev, created]);
      setChatText('');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setChatBusy(false);
    }
  };

  const handleArtifactFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isConfigured || !user) {
      setError('Connect Supabase Storage credentials to upload archive files directly, or paste a repository URL.');
      return;
    }
    setUploadingFile(true);
    setError(null);
    try {
      const url = await uploadProjectArtifact(user.id, file);
      setArtifactUrl(url);
      setNotice(`Uploaded ${file.name} to project artifacts storage.`);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmitBuild = async (e: FormEvent) => {
    e.preventDefault();
    if (!workspace) return;
    setError(null);
    setNotice(null);

    const parsed = submitArtifactSchema.safeParse({
      artifactUrl,
      notes: artifactNotes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check submission details.');
      return;
    }

    setSubmittingBuild(true);
    try {
      const created = await submitProjectBuild({
        projectId: workspace.project.id,
        submittedBy: currentAuthorSummary.id,
        submitterSummary: currentAuthorSummary,
        artifactUrl: parsed.data.artifactUrl,
        notes: parsed.data.notes,
      });
      setWorkspace((prev) =>
        prev ? { ...prev, submissions: [created, ...prev.submissions] } : prev,
      );
      setArtifactUrl('');
      setArtifactNotes('');
      setNotice('Build artifact submitted for mentor review.');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmittingBuild(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!workspace || !isLead) return;
    setError(null);
    setNotice(null);
    setSavingSettings(true);
    try {
      await updateProjectSettings({
        projectId: workspace.project.id,
        title: setTitle,
        summary: setSummary,
        visibility: setVisibility,
        status: setStatus,
        repositoryLabel: setRepo,
      });
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              project: {
                ...prev.project,
                title: setTitle.trim(),
                summary: setSummary.trim(),
                visibility: setVisibility,
                status: setStatus,
                repositoryLabel: setRepo.trim(),
              },
            }
          : prev,
      );
      setNotice('Workspace settings updated.');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <AppShell
      title={workspace?.project.title || 'Project Workspace'}
      primaryAction={
        workspace && isMember ? (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setActiveTab('submissions')}
          >
            <MaterialIcon name="publish" size="md" />
            <span className="hidden sm:inline">Submit build</span>
            <span className="sm:hidden">Submit</span>
          </Button>
        ) : undefined
      }
      rightRail={
        workspace && (
          <div className="flex flex-col gap-gutter-md">
            <Card surface="low" className="flex flex-col gap-gutter-sm">
              <h3 className="font-title text-title-md">Workspace Snapshot</h3>
              <div className="flex flex-col gap-1 font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>Completion: {progressPct}%</span>
                <span>
                  Team: {workspace.members.length} builder
                  {workspace.members.length === 1 ? '' : 's'}
                </span>
                {workspace.project.repositoryLabel && (
                  <span>Repo: {workspace.project.repositoryLabel}</span>
                )}
              </div>
              <div className="pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
                <Link
                  to="/explore/projects"
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
                >
                  Back to Projects Hub
                </Link>
              </div>
            </Card>
          </div>
        )
      }
    >
      <div className="max-w-5xl flex flex-col gap-gutter-lg">
        {error && <ErrorBanner title="Workspace error" message={error} onRetry={loadWorkspace} />}
        {notice && <SuccessBanner title="Workspace updated" message={notice} />}

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : !workspace ? (
          <EmptyState
            icon="folder_off"
            title="Project workspace not found"
            description="This workspace may be private to team members or no longer exists."
            action={
              <Link to="/explore/projects">
                <Button variant="primary">Return to Projects</Button>
              </Link>
            }
          />
        ) : (
          <>
            <Card surface="low" className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-start justify-between gap-gutter-md">
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                    {workspace.project.category} ·{' '}
                    {workspace.project.visibility === 'team' ? 'Team only' : 'Public'} ·{' '}
                    {workspace.project.status}
                  </span>
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface break-words">
                    {workspace.project.title}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
                    {workspace.project.summary}
                  </p>
                </div>

                {!isMember && workspace.project.visibility === 'public' && (
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => void handleJoinProject()}
                  >
                    Join team
                  </Button>
                )}
              </div>

              <div className="flex flex-col gap-1.5 pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex items-center justify-between font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>
                    {workspace.milestones.filter((m) => m.isCompleted).length} of{' '}
                    {workspace.milestones.length} milestones complete
                  </span>
                  <span>{progressPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                  <div
                    className="h-full bg-light-primary dark:bg-dark-primary transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </Card>

            <Tabs
              activeId={activeTab}
              onChange={(id) => setActiveTab(id as WorkspaceTab)}
              items={[
                {
                  id: 'progress',
                  label: 'Progress',
                  icon: 'checklist',
                  count: workspace.milestones.length,
                },
                {
                  id: 'team',
                  label: 'Team & Chat',
                  icon: 'groups',
                  count: workspace.members.length,
                },
                {
                  id: 'submissions',
                  label: 'Submissions',
                  icon: 'inventory_2',
                  count: workspace.submissions.length,
                },
                {
                  id: 'settings',
                  label: 'Settings',
                  icon: 'settings',
                },
              ]}
            />

            {activeTab === 'progress' ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
                <Card surface="low" className="lg:col-span-2 flex flex-col gap-gutter-md">
                  <h3 className="font-title text-title-lg">Project Milestones</h3>
                  {workspace.milestones.length === 0 ? (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      No milestones defined yet. Add the first build checkpoint on the right.
                    </p>
                  ) : (
                    <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                      {workspace.milestones.map((ms) => (
                        <label
                          key={ms.id}
                          className={`py-gutter-sm min-h-[44px] flex flex-wrap sm:flex-nowrap items-start justify-between gap-gutter-xs sm:gap-gutter-sm ${
                            isMember ? 'cursor-pointer' : 'cursor-default'
                          }`}
                        >
                          <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
                            <input
                              type="checkbox"
                              checked={ms.isCompleted}
                              disabled={!isMember}
                              onChange={() =>
                                void handleToggleMilestone(ms.id, ms.isCompleted)
                              }
                              className="mt-1 w-4 h-4 shrink-0 accent-light-primary dark:accent-dark-primary"
                            />
                            <span
                              className={`font-body text-body-md break-words ${
                                ms.isCompleted
                                  ? 'line-through text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                  : 'text-light-on-surface dark:text-dark-on-surface'
                              }`}
                            >
                              {ms.title}
                            </span>
                          </div>
                          {ms.dueDate && (
                            <span className="pl-7 sm:pl-0 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                              {ms.dueDate}
                            </span>
                          )}
                        </label>
                      ))}
                    </div>
                  )}
                </Card>

                <Card surface="low" className="flex flex-col gap-gutter-md">
                  <h3 className="font-title text-title-md">Add Milestone</h3>
                  {isMember ? (
                    <form
                      onSubmit={handleAddMilestone}
                      className="flex flex-col gap-gutter-sm"
                      noValidate
                    >
                      <Input
                        label="Checkpoint title"
                        value={msTitle}
                        onChange={(e) => setMsTitle(e.target.value)}
                        placeholder="e.g., Integrate LiDAR obstacle sweep"
                        required
                      />
                      <Input
                        label="Target date (optional)"
                        type="date"
                        value={msDueDate}
                        onChange={(e) => setMsDueDate(e.target.value)}
                      />
                      <Button type="submit" variant="primary" disabled={msBusy}>
                        {msBusy ? 'Adding...' : 'Add milestone'}
                      </Button>
                    </form>
                  ) : (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Join this project team to add or update build milestones.
                    </p>
                  )}
                </Card>
              </div>
            ) : activeTab === 'team' ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
                <Card surface="low" className="flex flex-col gap-gutter-md">
                  <h3 className="font-title text-title-md">Team Roster</h3>
                  <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {workspace.members.map((member) => (
                      <div
                        key={member.userId}
                        className="py-gutter-sm flex flex-wrap sm:flex-nowrap items-center justify-between gap-gutter-xs"
                      >
                        <div className="flex items-center gap-gutter-xs min-w-0 flex-1">
                          <Avatar
                            src={member.profile.avatarUrl}
                            name={member.profile.displayName}
                            size="sm"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                              {member.profile.displayName}
                            </span>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              @{member.profile.username}
                            </span>
                          </div>
                        </div>
                        <Badge variant={member.role === 'lead' ? 'success' : 'neutral'} className="shrink-0">
                          {member.role}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card surface="low" className="lg:col-span-2 flex flex-col gap-gutter-md">
                  <h3 className="font-title text-title-md">Team Discussion</h3>

                  <form
                    onSubmit={handlePostDiscussion}
                    className="flex flex-col gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant"
                    noValidate
                  >
                    <Textarea
                      aria-label="Post team update"
                      placeholder="Share a build note, blocker, or mentor check-in..."
                      rows={2}
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                    />
                    <div className="flex justify-end">
                      <Button type="submit" variant="primary" size="sm" disabled={chatBusy}>
                        {chatBusy ? 'Posting...' : 'Post note'}
                      </Button>
                    </div>
                  </form>

                  {comments.length === 0 ? (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      No workspace notes yet. Start the engineering log above.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-gutter-md">
                      {comments.map((comment) => (
                        <div key={comment.id} className="flex items-start gap-gutter-sm">
                          <Avatar
                            src={comment.author.avatarUrl}
                            name={comment.author.displayName}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                            <div className="flex flex-wrap items-center gap-gutter-xs">
                              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                                {comment.author.displayName}
                              </span>
                              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {formatRelativeTime(comment.createdAt)}
                              </span>
                            </div>
                            <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface break-words">
                              {comment.body}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            ) : activeTab === 'submissions' ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
                <Card surface="low" className="lg:col-span-2 flex flex-col gap-gutter-md">
                  <h3 className="font-title text-title-lg">Submitted Builds &amp; Artifacts</h3>
                  {workspace.submissions.length === 0 ? (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      No build artifacts submitted yet. Upload a package or repository link to submit for review.
                    </p>
                  ) : (
                    <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                      {workspace.submissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="py-gutter-md first:pt-0 last:pb-0 flex flex-col gap-gutter-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-gutter-xs">
                              <Avatar
                                src={sub.submitter.avatarUrl}
                                name={sub.submitter.displayName}
                                size="sm"
                              />
                              <span className="font-title text-title-sm">
                                {sub.submitter.displayName}
                              </span>
                              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                · {formatRelativeTime(sub.createdAt)}
                              </span>
                            </div>
                            <Badge variant={sub.status === 'approved' ? 'success' : 'neutral'}>
                              {sub.status}
                            </Badge>
                          </div>

                          {sub.notes && (
                            <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                              {sub.notes}
                            </p>
                          )}

                          {(() => {
                            const safeArtifactHref = sanitizeExternalHttpUrl(sub.artifactUrl);
                            if (!safeArtifactHref) {
                              return (
                                <span className="inline-flex items-center gap-1 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                  <MaterialIcon name="link_off" size="sm" />
                                  <span>Artifact link unavailable</span>
                                </span>
                              );
                            }
                            return (
                              <a
                                href={safeArtifactHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-mono text-mono-sm text-light-primary dark:text-dark-primary hover:underline break-all"
                              >
                                <MaterialIcon name="link" size="sm" />
                                <span>{safeArtifactHref}</span>
                              </a>
                            );
                          })()}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card surface="low" className="flex flex-col gap-gutter-md">
                  <h3 className="font-title text-title-md">Submit Build Artifact</h3>
                  {isMember ? (
                    <form onSubmit={handleSubmitBuild} className="flex flex-col gap-gutter-sm" noValidate>
                      <Input
                        label="Repository, demo, or artifact URL"
                        value={artifactUrl}
                        onChange={(e) => setArtifactUrl(e.target.value)}
                        placeholder="https://github.com/..."
                        required
                      />

                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Or upload build archive / PDF (max 15 MB)
                        </span>
                        <input
                          type="file"
                          disabled={uploadingFile}
                          onChange={(e) => void handleArtifactFileChange(e)}
                          className="w-full max-w-full file:mr-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        />
                      </label>

                      <Textarea
                        label="Release notes"
                        value={artifactNotes}
                        onChange={(e) => setArtifactNotes(e.target.value)}
                        placeholder="Summarize what changed or what mentors should test."
                        rows={3}
                      />

                      <Button
                        type="submit"
                        variant="primary"
                        disabled={submittingBuild || uploadingFile}
                      >
                        {submittingBuild ? 'Submitting...' : 'Submit build'}
                      </Button>
                    </form>
                  ) : (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Join this project team to submit build artifacts.
                    </p>
                  )}
                </Card>
              </div>
            ) : (
              <Card surface="low" className="max-w-2xl flex flex-col gap-gutter-md">
                <h3 className="font-title text-title-lg">Workspace Settings</h3>
                <form onSubmit={handleSaveSettings} className="flex flex-col gap-gutter-md" noValidate>
                  <Input
                    label="Project title"
                    value={setTitle}
                    onChange={(e) => setSetTitle(e.target.value)}
                    disabled={!isLead}
                    required
                  />
                  <Textarea
                    label="Summary"
                    value={setSummary}
                    onChange={(e) => setSetSummary(e.target.value)}
                    disabled={!isLead}
                    rows={3}
                    required
                  />
                  <Input
                    label="Repository label"
                    value={setRepo}
                    onChange={(e) => setSetRepo(e.target.value)}
                    disabled={!isLead}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-md">Visibility</span>
                      <select
                        value={setVisibility}
                        disabled={!isLead}
                        onChange={(e) => setSetVisibility(e.target.value as 'public' | 'team')}
                        className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface shadow-xs font-body text-base md:text-body-md focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary disabled:opacity-60"
                      >
                        <option value="public">Public</option>
                        <option value="team">Team Only</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-md">Project status</span>
                      <select
                        value={setStatus}
                        disabled={!isLead}
                        onChange={(e) =>
                          setSetStatus(e.target.value as 'active' | 'completed' | 'archived')
                        }
                        className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface shadow-xs font-body text-base md:text-body-md focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary disabled:opacity-60"
                      >
                        <option value="active">Active</option>
                        <option value="completed">Completed</option>
                        <option value="archived">Archived</option>
                      </select>
                    </label>
                  </div>

                  {isLead ? (
                    <div className="flex justify-end pt-2">
                      <Button type="submit" variant="primary" disabled={savingSettings}>
                        {savingSettings ? 'Saving...' : 'Save settings'}
                      </Button>
                    </div>
                  ) : (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Only the Project Lead can modify workspace visibility and status.
                    </p>
                  )}
                </form>
              </Card>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
