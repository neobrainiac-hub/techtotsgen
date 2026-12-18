import { z } from 'zod';
import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AuthorSummary,
  ProjectMember,
  ProjectMilestone,
  ProjectSubmission,
  ProjectSummary,
  ProjectWorkspace,
} from '../types/domain';
import { PRESET_AVATARS } from './onboardingService';
import { sanitizeExternalHttpUrl, sanitizeMediaUrl } from './socialService';

export const PROJECT_CATEGORIES = [
  'Robotics',
  'Software & AI',
  'UI & Design Systems',
  'Curriculum & Faith',
] as const;

export const createProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Project title must be at least 3 characters.')
    .max(120, 'Project title must be 120 characters or fewer.'),
  summary: z
    .string()
    .trim()
    .min(8, 'Add a short project summary (at least 8 characters).')
    .max(1000, 'Summary must be 1000 characters or fewer.'),
  category: z.string().trim().min(2).max(50).default('Robotics'),
  visibility: z.enum(['public', 'team']).default('public'),
  repositoryLabel: z.string().trim().max(120).optional().default(''),
  initialMilestone: z.string().trim().max(140).optional().default(''),
});

export const createMilestoneSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Milestone title must be at least 3 characters.')
    .max(140, 'Milestone title must be 140 characters or fewer.'),
  dueDate: z.string().optional().default(''),
});

export const submitArtifactSchema = z.object({
  artifactUrl: z
    .string()
    .trim()
    .min(4, 'Provide a repository/demo link or upload a build archive.')
    .max(500)
    .refine(
      (val) => sanitizeExternalHttpUrl(val) !== null,
      'Artifact URL must be a valid https:// or http:// link.',
    ),
  notes: z.string().trim().max(1000).optional().default(''),
});

const PREVIEW_TEAM: Record<string, AuthorSummary> = {
  amara: {
    id: 'preview-amara',
    displayName: 'Amara Okafor',
    username: 'amara_robotics',
    avatarUrl: PRESET_AVATARS[0].url,
    primaryRole: 'creator',
  },
  david: {
    id: 'preview-david',
    displayName: 'David Kim',
    username: 'david_py',
    avatarUrl: PRESET_AVATARS[1].url,
    primaryRole: 'mentor',
  },
  jordan: {
    id: 'preview-jordan',
    displayName: 'Jordan Cole',
    username: 'jordan_builds',
    avatarUrl: PRESET_AVATARS[2].url,
    primaryRole: 'learner',
  },
};

export const PREVIEW_WORKSPACES: Record<string, ProjectWorkspace> = {
  'preview-project-rover-v2': {
    project: {
      id: 'preview-project-rover-v2',
      ownerId: PREVIEW_TEAM.amara.id,
      owner: PREVIEW_TEAM.amara,
      title: 'Autonomous Rover Kit v2',
      summary:
        'Four-wheel student telemetry rover featuring ultrasonic obstacle avoidance, modular Python control scripts, and a live showcase dashboard.',
      category: 'Robotics',
      visibility: 'public',
      status: 'active',
      repositoryLabel: 'techtots-rover-v2',
      coverUrl: '/src/assets/images/project_autonomous_rover_1797092548095.jpg',
      membersCount: 3,
      milestonesTotal: 4,
      milestonesCompleted: 3,
      viewerRole: 'lead',
      createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    },
    members: [
      {
        projectId: 'preview-project-rover-v2',
        userId: PREVIEW_TEAM.amara.id,
        role: 'lead',
        joinedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
        profile: PREVIEW_TEAM.amara,
      },
      {
        projectId: 'preview-project-rover-v2',
        userId: PREVIEW_TEAM.david.id,
        role: 'mentor',
        joinedAt: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000).toISOString(),
        profile: PREVIEW_TEAM.david,
      },
      {
        projectId: 'preview-project-rover-v2',
        userId: PREVIEW_TEAM.jordan.id,
        role: 'contributor',
        joinedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
        profile: PREVIEW_TEAM.jordan,
      },
    ],
    milestones: [
      {
        id: 'preview-ms-1',
        projectId: 'preview-project-rover-v2',
        title: 'Assemble aluminum chassis & brushless motor drivers',
        dueDate: '2026-12-08',
        isCompleted: true,
        createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'preview-ms-2',
        projectId: 'preview-project-rover-v2',
        title: 'Calibrate ultrasonic collision threshold in Python',
        dueDate: '2026-12-12',
        isCompleted: true,
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'preview-ms-3',
        projectId: 'preview-project-rover-v2',
        title: 'Wire battery telemetry readouts to dashboard',
        dueDate: '2026-12-14',
        isCompleted: true,
        createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'preview-ms-4',
        projectId: 'preview-project-rover-v2',
        title: 'Record showcase verification test run & export CAD package',
        dueDate: '2026-12-16',
        isCompleted: false,
        createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      },
    ],
    submissions: [
      {
        id: 'preview-sub-1',
        projectId: 'preview-project-rover-v2',
        submittedBy: PREVIEW_TEAM.amara.id,
        submitter: PREVIEW_TEAM.amara,
        artifactUrl: 'https://github.com/techtotsgen/rover-v2-firmware',
        notes: 'v2.1 motor PID loop & LiDAR safety clamp ready for mentor review.',
        status: 'approved',
        createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      },
    ],
  },
  'preview-project-study-companion': {
    project: {
      id: 'preview-project-study-companion',
      ownerId: PREVIEW_TEAM.david.id,
      owner: PREVIEW_TEAM.david,
      title: 'Python Loops Visual Lab',
      summary:
        'Interactive step-by-step debugger built by learners to visualize loop invariants and list comprehensions in real time.',
      category: 'Software & AI',
      visibility: 'public',
      status: 'active',
      repositoryLabel: 'python-visual-lab',
      coverUrl: '/src/assets/images/nigerian_watch_coding_1797094461972.jpg',
      membersCount: 2,
      milestonesTotal: 3,
      milestonesCompleted: 2,
      viewerRole: 'contributor',
      createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    },
    members: [
      {
        projectId: 'preview-project-study-companion',
        userId: PREVIEW_TEAM.david.id,
        role: 'lead',
        joinedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        profile: PREVIEW_TEAM.david,
      },
      {
        projectId: 'preview-project-study-companion',
        userId: PREVIEW_TEAM.jordan.id,
        role: 'contributor',
        joinedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
        profile: PREVIEW_TEAM.jordan,
      },
    ],
    milestones: [
      {
        id: 'preview-ms-py-1',
        projectId: 'preview-project-study-companion',
        title: 'Design accessible keyboard stepper controls',
        dueDate: '2026-12-10',
        isCompleted: true,
        createdAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'preview-ms-py-2',
        projectId: 'preview-project-study-companion',
        title: 'Build variable trace inspector table',
        dueDate: '2026-12-13',
        isCompleted: true,
        createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'preview-ms-py-3',
        projectId: 'preview-project-study-companion',
        title: 'Publish guided classroom worksheet pack',
        dueDate: '2026-12-19',
        isCompleted: false,
        createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      },
    ],
    submissions: [],
  },
};

export const PREVIEW_PROJECTS: ProjectSummary[] = Object.values(PREVIEW_WORKSPACES).map(
  (w) => w.project,
);

export async function fetchProjectsHub(
  viewerId?: string | null,
): Promise<{ projects: ProjectSummary[]; isLive: boolean }> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return { projects: PREVIEW_PROJECTS, isLive: false };
  }

  const primaryRes = await client
    .from('projects')
    .select(
      'id, owner_id, title, summary, category, visibility, status, repository_label, cover_url, created_at, owner:profiles!projects_owner_id_fkey(id, display_name, username, avatar_url, primary_role)',
    )
    .order('created_at', { ascending: false });

  let projectRows = (primaryRes.data ?? []) as Array<Record<string, unknown>>;
  if (primaryRes.error) {
    const isColumnOrSchemaErr =
      isSchemaMissingError(primaryRes.error) || primaryRes.error.code === '42703';
    if (!isColumnOrSchemaErr) {
      throw primaryRes.error;
    }
    const baseRes = await client
      .from('projects')
      .select(
        'id, owner_id, title, summary, category, visibility, status, created_at, owner:profiles!projects_owner_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .order('created_at', { ascending: false });
    if (baseRes.error) {
      throw baseRes.error;
    }
    projectRows = (baseRes.data ?? []) as Array<Record<string, unknown>>;
  }

  if (projectRows.length === 0) {
    return { projects: [], isLive: true };
  }

  const ids = projectRows.map((p) => String(p.id));
  const membersMap = new Map<string, number>();
  const viewerRoleMap = new Map<string, 'lead' | 'contributor' | 'mentor'>();
  const milestonesTotalMap = new Map<string, number>();
  const milestonesDoneMap = new Map<string, number>();

  if (ids.length > 0) {
    const [memRes, msRes] = await Promise.all([
      client.from('project_memberships').select('project_id, user_id, role').in('project_id', ids),
      client.from('project_milestones').select('project_id, is_completed').in('project_id', ids),
    ]);

    if (memRes.error) throw memRes.error;
    if (msRes.error) throw msRes.error;

    for (const m of memRes.data ?? []) {
      membersMap.set(m.project_id, (membersMap.get(m.project_id) ?? 0) + 1);
      if (viewerId && m.user_id === viewerId) {
        viewerRoleMap.set(m.project_id, m.role);
      }
    }

    for (const ms of msRes.data ?? []) {
      milestonesTotalMap.set(ms.project_id, (milestonesTotalMap.get(ms.project_id) ?? 0) + 1);
      if (ms.is_completed) {
        milestonesDoneMap.set(ms.project_id, (milestonesDoneMap.get(ms.project_id) ?? 0) + 1);
      }
    }
  }

  const projects: ProjectSummary[] = projectRows.map((row) => {
    const ownerRef = (Array.isArray(row.owner) ? row.owner[0] : row.owner) as
      | Record<string, unknown>
      | undefined;
    const rowId = String(row.id);
    const ownerId = String(row.owner_id);
    const isOwner = Boolean(viewerId && ownerId === viewerId);
    return {
      id: rowId,
      ownerId,
      owner: {
        id: String(ownerRef?.id ?? ownerId),
        displayName: String(ownerRef?.display_name || ownerRef?.username || 'Project Lead'),
        username: String(ownerRef?.username || 'lead'),
        avatarUrl: typeof ownerRef?.avatar_url === 'string' ? ownerRef.avatar_url : null,
        primaryRole: (ownerRef?.primary_role as AuthorSummary['primaryRole']) ?? 'creator',
      },
      title: String(row.title),
      summary: String(row.summary ?? ''),
      category: String(row.category ?? 'Robotics'),
      visibility: (row.visibility as ProjectSummary['visibility']) ?? 'public',
      status: (row.status as ProjectSummary['status']) ?? 'active',
      repositoryLabel: typeof row.repository_label === 'string' ? row.repository_label : '',
      coverUrl:
        sanitizeMediaUrl(typeof row.cover_url === 'string' ? row.cover_url : null) ??
        '/src/assets/images/project_autonomous_rover_1797092548095.jpg',
      membersCount: Math.max(1, membersMap.get(rowId) ?? 1),
      milestonesTotal: milestonesTotalMap.get(rowId) ?? 0,
      milestonesCompleted: milestonesDoneMap.get(rowId) ?? 0,
      viewerRole: isOwner ? 'lead' : (viewerRoleMap.get(rowId) ?? 'none'),
      createdAt: String(row.created_at),
    };
  });

  return { projects, isLive: true };
}

export async function createProject(params: {
  ownerId: string;
  ownerSummary: AuthorSummary;
  title: string;
  summary: string;
  category: string;
  visibility: 'public' | 'team';
  repositoryLabel?: string;
  initialMilestone?: string;
}): Promise<ProjectSummary> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const coverUrl =
    params.category === 'Robotics'
      ? '/src/assets/images/project_autonomous_rover_1797092548095.jpg'
      : '/src/assets/images/nigerian_live_mentor_1797094461408.jpg';

  const { data, error } = await supabase
    .from('projects')
    .insert({
      owner_id: params.ownerId,
      title: params.title.trim(),
      summary: params.summary.trim(),
      category: params.category.trim() || 'Robotics',
      visibility: params.visibility,
      status: 'active',
      repository_label: params.repositoryLabel?.trim() || '',
      cover_url: coverUrl,
    })
    .select('id, owner_id, title, summary, category, visibility, status, repository_label, cover_url, created_at')
    .single();

  if (error) throw error;

  let milestonesTotal = 0;
  if (params.initialMilestone && params.initialMilestone.trim().length >= 3) {
    const { error: msErr } = await supabase.from('project_milestones').insert({
      project_id: data.id,
      title: params.initialMilestone.trim(),
      is_completed: false,
    });
    if (msErr) throw msErr;
    milestonesTotal = 1;
  }

  return {
    id: data.id,
    ownerId: data.owner_id,
    owner: params.ownerSummary,
    title: data.title,
    summary: data.summary,
    category: data.category,
    visibility: data.visibility,
    status: data.status,
    repositoryLabel: data.repository_label || '',
    coverUrl,
    membersCount: 1,
    milestonesTotal,
    milestonesCompleted: 0,
    viewerRole: 'lead',
    createdAt: data.created_at,
  };
}

export async function fetchProjectWorkspace(
  projectId: string,
  viewerId?: string | null,
): Promise<{ workspace: ProjectWorkspace | null; isLive: boolean }> {
  if (!isSupabaseConfigured || !supabase) {
    return { workspace: PREVIEW_WORKSPACES[projectId] ?? null, isLive: false };
  }
  if (projectId.startsWith('preview-')) {
    return { workspace: null, isLive: true };
  }

  const [projRes, memRes, msRes, subRes] = await Promise.all([
    supabase
      .from('projects')
      .select(
        'id, owner_id, title, summary, category, visibility, status, repository_label, cover_url, created_at, owner:profiles!projects_owner_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .eq('id', projectId)
      .maybeSingle(),
    supabase
      .from('project_memberships')
      .select(
        'project_id, user_id, role, joined_at, profile:profiles!project_memberships_user_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .eq('project_id', projectId)
      .order('joined_at', { ascending: true }),
    supabase
      .from('project_milestones')
      .select('id, project_id, title, due_date, is_completed, created_at')
      .eq('project_id', projectId)
      .order('created_at', { ascending: true }),
    supabase
      .from('project_submissions')
      .select(
        'id, project_id, submitted_by, artifact_url, notes, status, created_at, submitter:profiles!project_submissions_submitted_by_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .eq('project_id', projectId)
      .order('created_at', { ascending: false }),
  ]);

  if (projRes.error) throw projRes.error;
  if (memRes.error) throw memRes.error;
  if (msRes.error) throw msRes.error;
  if (subRes.error) throw subRes.error;
  if (!projRes.data) return { workspace: null, isLive: true };

  const row = projRes.data;
  const ownerRef = Array.isArray(row.owner) ? row.owner[0] : row.owner;

  const members: ProjectMember[] = (memRes.data ?? []).map((m) => {
    const prof = Array.isArray(m.profile) ? m.profile[0] : m.profile;
    return {
      projectId: m.project_id,
      userId: m.user_id,
      role: m.role,
      joinedAt: m.joined_at,
      profile: {
        id: prof?.id ?? m.user_id,
        displayName: prof?.display_name || prof?.username || 'Contributor',
        username: prof?.username || 'member',
        avatarUrl: prof?.avatar_url ?? null,
        primaryRole: prof?.primary_role ?? 'learner',
      },
    };
  });

  const milestones: ProjectMilestone[] = (msRes.data ?? []).map((ms) => ({
    id: ms.id,
    projectId: ms.project_id,
    title: ms.title,
    dueDate: ms.due_date,
    isCompleted: ms.is_completed,
    createdAt: ms.created_at,
  }));

  const submissions: ProjectSubmission[] = (subRes.data ?? []).map((s) => {
    const subRef = Array.isArray(s.submitter) ? s.submitter[0] : s.submitter;
    return {
      id: s.id,
      projectId: s.project_id,
      submittedBy: s.submitted_by,
      submitter: {
        id: subRef?.id ?? s.submitted_by,
        displayName: subRef?.display_name || subRef?.username || 'Contributor',
        username: subRef?.username || 'member',
        avatarUrl: subRef?.avatar_url ?? null,
        primaryRole: subRef?.primary_role ?? 'learner',
      },
      artifactUrl: sanitizeExternalHttpUrl(s.artifact_url) ?? '',
      notes: s.notes,
      status: s.status,
      createdAt: s.created_at,
    };
  });

  const viewerMem = viewerId ? members.find((m) => m.userId === viewerId) : undefined;
  const isOwner = Boolean(viewerId && row.owner_id === viewerId);

  return {
    workspace: {
      project: {
        id: row.id,
        ownerId: row.owner_id,
        owner: {
          id: ownerRef?.id ?? row.owner_id,
          displayName: ownerRef?.display_name || ownerRef?.username || 'Project Lead',
          username: ownerRef?.username || 'lead',
          avatarUrl: ownerRef?.avatar_url ?? null,
          primaryRole: ownerRef?.primary_role ?? 'creator',
        },
        title: row.title,
        summary: row.summary,
        category: row.category,
        visibility: row.visibility,
        status: row.status,
        repositoryLabel: row.repository_label || '',
        coverUrl:
          sanitizeMediaUrl(row.cover_url) ?? '/src/assets/images/project_autonomous_rover_1797092548095.jpg',
        membersCount: Math.max(1, members.length),
        milestonesTotal: milestones.length,
        milestonesCompleted: milestones.filter((m) => m.isCompleted).length,
        viewerRole: isOwner ? 'lead' : (viewerMem?.role ?? 'none'),
        createdAt: row.created_at,
      },
      members,
      milestones,
      submissions,
    },
    isLive: true,
  };
}

export async function joinPublicProject(projectId: string, userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.from('project_memberships').upsert(
    { project_id: projectId, user_id: userId, role: 'contributor' },
    { onConflict: 'project_id,user_id', ignoreDuplicates: true },
  );
  if (error) throw error;
}

export async function toggleMilestone(milestoneId: string, nextCompleted: boolean): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from('project_milestones')
    .update({ is_completed: nextCompleted })
    .eq('id', milestoneId);
  if (error) throw error;
}

export async function addMilestone(
  projectId: string,
  title: string,
  dueDate?: string,
): Promise<ProjectMilestone> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      id: `preview-ms-${Date.now()}`,
      projectId,
      title: title.trim(),
      dueDate: dueDate || null,
      isCompleted: false,
      createdAt: new Date().toISOString(),
    };
  }

  const { data, error } = await supabase
    .from('project_milestones')
    .insert({
      project_id: projectId,
      title: title.trim(),
      due_date: dueDate ? dueDate : null,
      is_completed: false,
    })
    .select('id, project_id, title, due_date, is_completed, created_at')
    .single();

  if (error) throw error;

  return {
    id: data.id,
    projectId: data.project_id,
    title: data.title,
    dueDate: data.due_date,
    isCompleted: data.is_completed,
    createdAt: data.created_at,
  };
}

export async function uploadProjectArtifact(userId: string, file: File): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase Storage is not configured yet.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Build artifact file must be 15 MB or smaller.');
  }
  const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
  const safeExt = /^[a-z0-9]{2,8}$/.test(ext) ? ext : 'bin';
  const filePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

  const { error: uploadError } = await supabase.storage
    .from('project-artifacts')
    .upload(filePath, file, { upsert: false, contentType: file.type || 'application/octet-stream' });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('project-artifacts').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function submitProjectBuild(params: {
  projectId: string;
  submittedBy: string;
  submitterSummary: AuthorSummary;
  artifactUrl: string;
  notes: string;
}): Promise<ProjectSubmission> {
  const safeUrl = sanitizeExternalHttpUrl(params.artifactUrl);
  if (!safeUrl) {
    throw new Error('Artifact URL must be a valid https:// or http:// link.');
  }

  if (!isSupabaseConfigured || !supabase) {
    return {
      id: `preview-sub-${Date.now()}`,
      projectId: params.projectId,
      submittedBy: params.submittedBy,
      submitter: params.submitterSummary,
      artifactUrl: safeUrl,
      notes: params.notes.trim(),
      status: 'submitted',
      createdAt: new Date().toISOString(),
    };
  }

  const { data, error } = await supabase
    .from('project_submissions')
    .insert({
      project_id: params.projectId,
      submitted_by: params.submittedBy,
      artifact_url: safeUrl,
      notes: params.notes.trim(),
      status: 'submitted',
    })
    .select('id, project_id, submitted_by, artifact_url, notes, status, created_at')
    .single();

  if (error) throw error;

  return {
    id: data.id,
    projectId: data.project_id,
    submittedBy: data.submitted_by,
    submitter: params.submitterSummary,
    artifactUrl: sanitizeExternalHttpUrl(data.artifact_url) ?? safeUrl,
    notes: data.notes,
    status: data.status,
    createdAt: data.created_at,
  };
}

export async function updateProjectSettings(params: {
  projectId: string;
  title: string;
  summary: string;
  visibility: 'public' | 'team';
  status: 'active' | 'completed' | 'archived';
  repositoryLabel: string;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from('projects')
    .update({
      title: params.title.trim(),
      summary: params.summary.trim(),
      visibility: params.visibility,
      status: params.status,
      repository_label: params.repositoryLabel.trim(),
    })
    .eq('id', params.projectId);
  if (error) throw error;
}

export function subscribeProjectWorkspace(projectId: string, onChange: () => void): () => void {
  const client = supabase;
  if (!isSupabaseConfigured || !client) return () => {};
  const channel = client
    .channel(`project-workspace-${projectId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'project_milestones',
        filter: `project_id=eq.${projectId}`,
      },
      () => onChange(),
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'project_submissions',
        filter: `project_id=eq.${projectId}`,
      },
      () => onChange(),
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
