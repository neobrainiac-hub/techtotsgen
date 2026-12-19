import { z } from 'zod';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { SafetyReportItem, SupportTicketItem } from '../types/domain';
import { signOutAccount } from './authService';

export const supportTicketSchema = z.object({
  topic: z.string().trim().min(2).max(100),
  message: z
    .string()
    .trim()
    .min(10, 'Please describe your issue in at least 10 characters.')
    .max(2000, 'Message must be 2,000 characters or fewer.'),
});

export const safetyReportSchema = z.object({
  reason: z.string().trim().min(2).max(120),
  details: z
    .string()
    .trim()
    .min(8, 'Please provide details or a post/profile reference (at least 8 characters).')
    .max(2000, 'Details must be 2,000 characters or fewer.'),
  targetType: z
    .enum(['post', 'comment', 'video', 'user', 'community', 'message', 'general'])
    .default('general'),
  targetId: z.string().uuid().optional(),
});

const DEFAULT_GENERAL_TARGET_ID = '00000000-0000-0000-0000-000000000000';
const STORAGE_TICKETS_KEY = 'ttg_preview_support_tickets';
const STORAGE_REPORTS_KEY = 'ttg_preview_safety_reports';

function readSession<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeSession<T>(key: string, value: T): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage issues
  }
}

function mapSupportTicket(row: Record<string, unknown>): SupportTicketItem {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    topic: String(row.topic),
    message: String(row.message),
    status: (row.status as SupportTicketItem['status']) ?? 'open',
    createdAt: String(row.created_at),
    updatedAt: row.updated_at ? String(row.updated_at) : String(row.created_at),
    moderatorNotes: typeof row.moderator_notes === 'string' ? row.moderator_notes : '',
  };
}

export async function fetchSupportTickets(
  userId: string | null | undefined,
): Promise<SupportTicketItem[]> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return readSession<SupportTicketItem[]>(STORAGE_TICKETS_KEY, []);
  }
  if (!userId) {
    return [];
  }

  const { data, error } = await client
    .from('support_tickets')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => mapSupportTicket(row as Record<string, unknown>));
}

export async function fetchModerationSupportTickets(
  moderatorId: string | null | undefined,
): Promise<SupportTicketItem[]> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return readSession<SupportTicketItem[]>(STORAGE_TICKETS_KEY, []);
  }
  if (!moderatorId) {
    return [];
  }

  const { data, error } = await client
    .from('support_tickets')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => mapSupportTicket(row as Record<string, unknown>));
}

export async function updateSupportTicketStatus(
  ticketId: string,
  status: SupportTicketItem['status'],
  moderatorNotes: string,
): Promise<SupportTicketItem> {
  const client = supabase;
  const cleanNotes = moderatorNotes.trim();
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured || !client) {
    const existing = readSession<SupportTicketItem[]>(STORAGE_TICKETS_KEY, []);
    let updated: SupportTicketItem | null = null;
    const next = existing.map((t) => {
      if (t.id !== ticketId) return t;
      updated = {
        ...t,
        status,
        moderatorNotes: cleanNotes,
        updatedAt: nowIso,
      };
      return updated;
    });
    if (!updated) {
      throw new Error('Support ticket not found.');
    }
    writeSession(STORAGE_TICKETS_KEY, next);
    return updated;
  }

  if (ticketId.startsWith('preview-')) {
    throw new Error('Preview tickets cannot be modified in live mode.');
  }

  const { data, error } = await client
    .from('support_tickets')
    .update({
      status,
      moderator_notes: cleanNotes,
    })
    .eq('id', ticketId)
    .select('*')
    .single();

  if (error || !data) {
    throw error ?? new Error('Unable to update support ticket.');
  }

  return mapSupportTicket(data as Record<string, unknown>);
}

export async function createSupportTicket(
  userId: string | null | undefined,
  input: { topic: string; message: string },
): Promise<SupportTicketItem> {
  const parsed = supportTicketSchema.parse(input);
  const client = supabase;

  if (!isSupabaseConfigured || !client) {
    const nowIso = new Date().toISOString();
    const item: SupportTicketItem = {
      id: `preview-ticket-${Date.now()}`,
      userId: userId ?? 'preview-self',
      topic: parsed.topic,
      message: parsed.message,
      status: 'open',
      createdAt: nowIso,
      updatedAt: nowIso,
      moderatorNotes: '',
    };
    const existing = readSession<SupportTicketItem[]>(STORAGE_TICKETS_KEY, []);
    writeSession(STORAGE_TICKETS_KEY, [item, ...existing]);
    return item;
  }

  if (!userId) {
    throw new Error('Please sign in to submit a support request.');
  }

  const { data, error } = await client
    .from('support_tickets')
    .insert({
      user_id: userId,
      topic: parsed.topic,
      message: parsed.message,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw error ?? new Error('Unable to submit support ticket.');
  }

  return mapSupportTicket(data as Record<string, unknown>);
}

export async function fetchSafetyReports(
  userId: string | null | undefined,
): Promise<SafetyReportItem[]> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return readSession<SafetyReportItem[]>(STORAGE_REPORTS_KEY, []);
  }
  if (!userId) {
    return [];
  }

  const { data, error } = await client
    .from('reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    reporterId: String(row.reporter_id),
    targetType: (row.target_type as SafetyReportItem['targetType']) ?? 'general',
    targetId: String(row.target_id),
    reason: String(row.reason),
    details: String(row.details ?? ''),
    status: (row.status as SafetyReportItem['status']) ?? 'open',
    createdAt: String(row.created_at),
  }));
}

export async function submitSafetyReport(
  reporterId: string | null | undefined,
  input: z.input<typeof safetyReportSchema>,
): Promise<SafetyReportItem> {
  const parsed = safetyReportSchema.parse(input);
  const client = supabase;

  if (!isSupabaseConfigured || !client) {
    const item: SafetyReportItem = {
      id: `preview-report-${Date.now()}`,
      reporterId: reporterId ?? 'preview-self',
      targetType: parsed.targetType,
      targetId: parsed.targetId ?? DEFAULT_GENERAL_TARGET_ID,
      reason: parsed.reason,
      details: parsed.details,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    const existing = readSession<SafetyReportItem[]>(STORAGE_REPORTS_KEY, []);
    writeSession(STORAGE_REPORTS_KEY, [item, ...existing]);
    return item;
  }

  if (!reporterId) {
    throw new Error('Please sign in to submit a safety report.');
  }

  const targetId = parsed.targetId ?? DEFAULT_GENERAL_TARGET_ID;
  const { data, error } = await client
    .from('reports')
    .insert({
      reporter_id: reporterId,
      target_type: parsed.targetType,
      target_id: targetId,
      reason: parsed.reason,
      details: parsed.details,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw error ?? new Error('Unable to submit safety report.');
  }

  return {
    id: String(data.id),
    reporterId: String(data.reporter_id),
    targetType: (data.target_type as SafetyReportItem['targetType']) ?? parsed.targetType,
    targetId: String(data.target_id),
    reason: String(data.reason),
    details: String(data.details ?? ''),
    status: (data.status as SafetyReportItem['status']) ?? 'open',
    createdAt: String(data.created_at),
  };
}

export async function resolveSafetyReport(
  _moderatorId: string,
  report: SafetyReportItem,
  action: 'approve' | 'remove' | 'warn',
  notes: string,
): Promise<void> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    const current = readSession<SafetyReportItem[]>(STORAGE_REPORTS_KEY, []);
    writeSession(
      STORAGE_REPORTS_KEY,
      current.map((r) =>
        r.id === report.id
          ? { ...r, status: action === 'approve' ? 'dismissed' : 'resolved' }
          : r,
      ),
    );
    return;
  }

  if (report.id.startsWith('preview-')) {
    throw new Error('Preview reports cannot be resolved in live mode.');
  }

  const { error: modErr } = await client.rpc('resolve_safety_report', {
    p_report_id: report.id,
    p_action: action,
    p_notes: notes.trim(),
  });
  if (modErr) throw modErr;
}

export interface DeleteOwnAccountResult {
  authDeleted: boolean;
  mode: 'hard_deleted' | 'anonymized' | 'preview';
  requiresAdminAuthCleanup: boolean;
  reason: string | null;
}

export async function deleteOwnAccount(
  userId: string | null | undefined,
): Promise<DeleteOwnAccountResult> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    sessionStorage.clear();
    return {
      authDeleted: true,
      mode: 'preview',
      requiresAdminAuthCleanup: false,
      reason: null,
    };
  }

  if (!userId) {
    throw new Error('Please sign in to delete your account.');
  }

  const { data, error } = await client.rpc('delete_own_account');
  if (error) {
    throw error;
  }

  await signOutAccount().catch(() => {});

  const rec = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const mode = rec.mode === 'hard_deleted' ? 'hard_deleted' : 'anonymized';
  return {
    authDeleted: Boolean(rec.auth_deleted),
    mode,
    requiresAdminAuthCleanup:
      rec.requires_admin_auth_cleanup !== undefined
        ? Boolean(rec.requires_admin_auth_cleanup)
        : mode !== 'hard_deleted',
    reason: typeof rec.reason === 'string' ? rec.reason : null,
  };
}
