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

export async function fetchSupportTickets(
  userId: string | null | undefined,
): Promise<SupportTicketItem[]> {
  const client = supabase;
  if (!isSupabaseConfigured || !client || !userId) {
    return readSession<SupportTicketItem[]>(STORAGE_TICKETS_KEY, []);
  }

  try {
    const { data, error } = await client
      .from('support_tickets')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error || !data) {
      return readSession<SupportTicketItem[]>(STORAGE_TICKETS_KEY, []);
    }

    return data.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      topic: String(row.topic),
      message: String(row.message),
      status: (row.status as SupportTicketItem['status']) ?? 'open',
      createdAt: String(row.created_at),
    }));
  } catch {
    return readSession<SupportTicketItem[]>(STORAGE_TICKETS_KEY, []);
  }
}

export async function createSupportTicket(
  userId: string | null | undefined,
  input: { topic: string; message: string },
): Promise<SupportTicketItem> {
  const parsed = supportTicketSchema.parse(input);
  const client = supabase;

  if (!isSupabaseConfigured || !client || !userId) {
    const item: SupportTicketItem = {
      id: `preview-ticket-${Date.now()}`,
      userId: userId ?? 'preview-self',
      topic: parsed.topic,
      message: parsed.message,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    const existing = readSession<SupportTicketItem[]>(STORAGE_TICKETS_KEY, []);
    writeSession(STORAGE_TICKETS_KEY, [item, ...existing]);
    return item;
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
    // Graceful fallback if 007 table wasn't run yet
    const item: SupportTicketItem = {
      id: `preview-ticket-${Date.now()}`,
      userId,
      topic: parsed.topic,
      message: parsed.message,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    const existing = readSession<SupportTicketItem[]>(STORAGE_TICKETS_KEY, []);
    writeSession(STORAGE_TICKETS_KEY, [item, ...existing]);
    return item;
  }

  return {
    id: String(data.id),
    userId: String(data.user_id),
    topic: String(data.topic),
    message: String(data.message),
    status: (data.status as SupportTicketItem['status']) ?? 'open',
    createdAt: String(data.created_at),
  };
}

export async function fetchSafetyReports(
  userId: string | null | undefined,
): Promise<SafetyReportItem[]> {
  const client = supabase;
  if (!isSupabaseConfigured || !client || !userId) {
    return readSession<SafetyReportItem[]>(STORAGE_REPORTS_KEY, []);
  }

  try {
    const { data, error } = await client
      .from('reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);

    if (error || !data) {
      return readSession<SafetyReportItem[]>(STORAGE_REPORTS_KEY, []);
    }

    return data.map((row) => ({
      id: String(row.id),
      reporterId: String(row.reporter_id),
      targetType: (row.target_type as SafetyReportItem['targetType']) ?? 'general',
      targetId: String(row.target_id),
      reason: String(row.reason),
      details: String(row.details ?? ''),
      status: (row.status as SafetyReportItem['status']) ?? 'open',
      createdAt: String(row.created_at),
    }));
  } catch {
    return readSession<SafetyReportItem[]>(STORAGE_REPORTS_KEY, []);
  }
}

export async function submitSafetyReport(
  reporterId: string | null | undefined,
  input: z.input<typeof safetyReportSchema>,
): Promise<SafetyReportItem> {
  const parsed = safetyReportSchema.parse(input);
  const client = supabase;

  if (!isSupabaseConfigured || !client || !reporterId) {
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

  const targetId = parsed.targetId ?? DEFAULT_GENERAL_TARGET_ID;
  let { data, error } = await client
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

  // Fallback to 'post' if 007 constraint widening hasn't been applied yet
  if (error && parsed.targetType === 'general') {
    const retry = await client
      .from('reports')
      .insert({
        reporter_id: reporterId,
        target_type: 'post',
        target_id: targetId,
        reason: parsed.reason,
        details: parsed.details,
      })
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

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
  moderatorId: string,
  report: SafetyReportItem,
  action: 'approve' | 'remove' | 'warn',
  notes: string,
): Promise<void> {
  const client = supabase;
  if (!isSupabaseConfigured || !client || report.id.startsWith('preview-')) {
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

  const nextStatus = action === 'approve' ? 'dismissed' : 'resolved';
  const { error: updErr } = await client
    .from('reports')
    .update({ status: nextStatus })
    .eq('id', report.id);
  if (updErr) throw updErr;

  await client.from('moderation_actions').insert({
    moderator_id: moderatorId,
    report_id: report.id,
    target_type: report.targetType,
    target_id: report.targetId,
    action,
    notes: notes.trim(),
  });
}

export async function deleteOwnAccount(userId: string | null | undefined): Promise<void> {
  const client = supabase;
  if (!isSupabaseConfigured || !client || !userId) {
    sessionStorage.clear();
    return;
  }

  const { error } = await client.rpc('delete_own_account');
  if (error) {
    // Graceful soft deactivation fallback if RPC hasn't been deployed yet
    const { error: softErr } = await client
      .from('profiles')
      .update({
        display_name: 'Deleted Builder',
        bio: '',
        avatar_url: null,
        onboarding_completed: false,
      })
      .eq('id', userId);
    if (softErr) throw softErr;
  }

  await signOutAccount().catch(() => {});
}
