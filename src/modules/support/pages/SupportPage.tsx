import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  MaterialIcon,
  Modal,
  SuccessBanner,
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  createSupportTicket,
  deleteOwnAccount,
  fetchModerationSupportTickets,
  fetchSafetyReports,
  fetchSupportTickets,
  resolveSafetyReport,
  safetyReportSchema,
  submitSafetyReport,
  supportTicketSchema,
  updateSupportTicketStatus,
} from '../../../services/supportService';
import type { SafetyReportItem, SupportTicketItem } from '../../../types/domain';

const SUPPORT_TOPICS = [
  'Account & Sign-In',
  'Accessibility & Reader',
  'Communities & Events',
  'Bug Report',
  'General Question',
];

const REPORT_REASONS = [
  'Harassment or unkind behavior',
  'Inappropriate or unsafe content',
  'Youth Safeguard concern',
  'Spam or suspicious links',
  'Copyright or academic integrity',
];

const TARGET_TYPES: Array<{ value: SafetyReportItem['targetType']; label: string }> = [
  { value: 'general', label: 'General safety concern' },
  { value: 'post', label: 'Community post' },
  { value: 'comment', label: 'Comment or reply' },
  { value: 'video', label: 'Watch video' },
  { value: 'user', label: 'User profile' },
  { value: 'community', label: 'Community room' },
  { value: 'message', label: 'Direct or group message' },
];

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function SupportPage() {
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();

  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [reports, setReports] = useState<SafetyReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Support ticket form
  const [ticketTopic, setTicketTopic] = useState(SUPPORT_TOPICS[0]);
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketErrors, setTicketErrors] = useState<Record<string, string>>({});
  const [submittingTicket, setSubmittingTicket] = useState(false);

  // Safety report form
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportTargetType, setReportTargetType] =
    useState<SafetyReportItem['targetType']>('general');
  const [reportDetails, setReportDetails] = useState('');
  const [reportErrors, setReportErrors] = useState<Record<string, string>>({});
  const [submittingReport, setSubmittingReport] = useState(false);

  // Moderation notes & triage
  const [modTickets, setModTickets] = useState<SupportTicketItem[]>([]);
  const [ticketTriageNotes, setTicketTriageNotes] = useState<Record<string, string>>({});
  const [updatingTicketId, setUpdatingTicketId] = useState<string | null>(null);
  const [modNotes, setModNotes] = useState<Record<string, string>>({});
  const [resolvingReportId, setResolvingReportId] = useState<string | null>(null);

  // Account actions
  const [signingOut, setSigningOut] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const isModerator =
    profile?.platformRole === 'moderator' || profile?.platformRole === 'admin';

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [ticketList, reportList, modTicketList] = await Promise.all([
        fetchSupportTickets(user?.id),
        fetchSafetyReports(user?.id),
        isModerator ? fetchModerationSupportTickets(user?.id) : Promise.resolve([]),
      ]);
      setTickets(ticketList);
      setReports(reportList);
      setModTickets(modTicketList);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [isModerator, user?.id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmitTicket = async (e: FormEvent) => {
    e.preventDefault();
    setTicketErrors({});
    setErrorMsg('');
    setStatusMsg('');

    const parsed = supportTicketSchema.safeParse({
      topic: ticketTopic,
      message: ticketMessage,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0] ?? 'message')] = issue.message;
      }
      setTicketErrors(errs);
      return;
    }

    setSubmittingTicket(true);
    try {
      const created = await createSupportTicket(user?.id, parsed.data);
      setTickets((prev) => [created, ...prev]);
      setTicketMessage('');
      setStatusMsg('Your support request has been logged. Our team reviews requests daily.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    setReportErrors({});
    setErrorMsg('');
    setStatusMsg('');

    const parsed = safetyReportSchema.safeParse({
      reason: reportReason,
      targetType: reportTargetType,
      details: reportDetails,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0] ?? 'details')] = issue.message;
      }
      setReportErrors(errs);
      return;
    }

    setSubmittingReport(true);
    try {
      const created = await submitSafetyReport(user?.id, parsed.data);
      setReports((prev) => [created, ...prev]);
      setReportDetails('');
      setStatusMsg('Safety report submitted for moderator review.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleResolveReport = async (
    report: SafetyReportItem,
    action: 'approve' | 'remove' | 'warn',
  ) => {
    if (!user?.id && !isModerator) return;
    setResolvingReportId(report.id);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await resolveSafetyReport(user?.id ?? 'preview-mod', report, action, modNotes[report.id] ?? '');
      setReports((prev) =>
        prev.map((r) =>
          r.id === report.id
            ? { ...r, status: action === 'approve' ? 'dismissed' : 'resolved' }
            : r,
        ),
      );
      setStatusMsg(`Moderation action (${action}) recorded.`);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setResolvingReportId(null);
    }
  };

  const handleUpdateTicketStatus = async (
    ticket: SupportTicketItem,
    nextStatus: SupportTicketItem['status'],
  ) => {
    if (!isModerator) return;
    setUpdatingTicketId(ticket.id);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const updated = await updateSupportTicketStatus(
        ticket.id,
        nextStatus,
        ticketTriageNotes[ticket.id] ?? ticket.moderatorNotes ?? '',
      );
      setModTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setStatusMsg(`Support ticket updated to ${nextStatus.replace('_', ' ')}.`);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setUpdatingTicketId(null);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    setErrorMsg('');
    try {
      await signOut();
      navigate('/auth/signin');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
      setSigningOut(false);
    }
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim() !== 'DELETE') return;
    setDeletingAccount(true);
    setErrorMsg('');
    try {
      const result = await deleteOwnAccount(user?.id);
      setDeleteModalOpen(false);
      if (result.mode === 'anonymized') {
        setStatusMsg('Profile anonymized and personal records removed.');
      }
      navigate('/');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
      setDeletingAccount(false);
    }
  };

  return (
    <AppShell
      title="Help & support"
      primaryAction={
        <Link to="/profile/settings">
          <Button variant="secondary" size="sm">
            <MaterialIcon name="settings" size="sm" />
            <span className="hidden sm:inline">Privacy Settings</span>
            <span className="sm:hidden">Privacy</span>
          </Button>
        </Link>
      }
      rightRail={
        <Card surface="low" className="flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs">
            <MaterialIcon
              name="support_agent"
              size="md"
              className="text-light-primary dark:text-dark-primary"
            />
            <h2 className="font-title text-title-sm">Community Guidelines</h2>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            TechTotsGen is built for learners, families, educators, and communities. We keep discussions respectful, youth-safe, and free from spam.
          </p>
          <ul className="flex flex-col gap-1.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
            <li>• Treat builders of all ages with encouragement.</li>
            <li>• Never ask minors for personal contact details.</li>
            <li>• Report harmful posts or suspicious links immediately.</li>
          </ul>
        </Card>
      }
    >
      <div className="flex flex-col gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg">Support, Safety & Account</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            Contact support, submit a safety report, or manage your active session and account lifecycle.
          </p>
        </div>

        {errorMsg && <ErrorBanner message={errorMsg} onRetry={loadData} />}
        {statusMsg && <SuccessBanner title="Submitted" message={statusMsg} />}

        {/* Top 2-Column Grid: Help & Support + Report Content */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-start">
          {/* Help & Support Ticket Card */}
          <Card surface="low" className="flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <div className="w-10 h-10 shrink-0 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-primary dark:text-dark-primary">
                <MaterialIcon name="help" size="md" />
              </div>
              <div className="min-w-0">
                <h2 className="font-title text-title-md">Help & Support</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Ask a question or report an app issue.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitTicket} className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">Topic</span>
                <select
                  value={ticketTopic}
                  onChange={(e) => setTicketTopic(e.target.value)}
                  className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                >
                  {SUPPORT_TOPICS.map((topic) => (
                    <option key={topic} value={topic}>
                      {topic}
                    </option>
                  ))}
                </select>
              </label>

              <Textarea
                label="Message"
                rows={4}
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                error={ticketErrors.message}
                placeholder="Describe what happened or how our team can help..."
                required
              />

              <Button type="submit" variant="primary" disabled={submittingTicket}>
                <MaterialIcon name="send" size="sm" />
                <span>{submittingTicket ? 'Sending...' : 'Send support request'}</span>
              </Button>
            </form>

            {/* Recent Tickets */}
            <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md">Your recent requests</span>
              {loading ? (
                <LoadingSkeleton rows={1} />
              ) : tickets.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No open support requests yet.
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-xs">
                  {tickets.slice(0, 4).map((t) => (
                    <div
                      key={t.id}
                      className="p-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-title text-title-sm">{t.topic}</span>
                        <Badge
                          variant={
                            t.status === 'resolved'
                              ? 'success'
                              : t.status === 'in_progress'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {t.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                        {t.message}
                      </p>
                      {t.moderatorNotes && t.moderatorNotes.trim() !== '' && (
                        <p className="font-body text-body-sm text-light-primary dark:text-dark-primary">
                          Moderator note: {t.moderatorNotes}
                        </p>
                      )}
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {formatTimestamp(t.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* Report Content / Safety Card */}
          <Card surface="low" className="flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <div className="w-10 h-10 shrink-0 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-warning dark:text-dark-warning">
                <MaterialIcon name="flag" size="md" />
              </div>
              <div className="min-w-0">
                <h2 className="font-title text-title-md">Report Content or User</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Flag unsafe behavior, spam, or Youth Safeguard issues.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitReport} className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">Reason</span>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                >
                  {REPORT_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">Area affected</span>
                <select
                  value={reportTargetType}
                  onChange={(e) =>
                    setReportTargetType(e.target.value as SafetyReportItem['targetType'])
                  }
                  className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                >
                  {TARGET_TYPES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <Textarea
                label="Details & reference"
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                error={reportErrors.details}
                placeholder="Include the username, post title, or what you observed..."
                required
              />

              <Button type="submit" variant="secondary" disabled={submittingReport}>
                <MaterialIcon name="report" size="sm" />
                <span>{submittingReport ? 'Submitting...' : 'Submit safety report'}</span>
              </Button>
            </form>

            {/* Recent Safety Reports */}
            <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md">Submitted reports</span>
              {loading ? (
                <LoadingSkeleton rows={1} />
              ) : reports.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No safety reports submitted from your account.
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-xs">
                  {reports.slice(0, 4).map((rep) => (
                    <div
                      key={rep.id}
                      className="p-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-title text-title-sm">{rep.reason}</span>
                        <Badge
                          variant={
                            rep.status === 'resolved'
                              ? 'success'
                              : rep.status === 'dismissed'
                                ? 'neutral'
                                : 'warning'
                          }
                        >
                          {rep.status}
                        </Badge>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                        {rep.details}
                      </p>
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {rep.targetType} · {formatTimestamp(rep.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Moderator Safety Queue */}
        {isModerator && (
          <Card surface="low" className="flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <MaterialIcon
                  name="gavel"
                  size="md"
                  className="text-light-primary dark:text-dark-primary shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="font-title text-title-md">Platform Moderator Queue</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Review open community reports and log moderation outcomes.
                  </p>
                </div>
              </div>
              <Badge variant="warning">
                {reports.filter((r) => r.status === 'open').length} open
              </Badge>
            </div>

            {reports.filter((r) => r.status === 'open').length === 0 ? (
              <EmptyState
                icon="verified"
                title="Queue is clear"
                description="All submitted safety reports have been reviewed."
              />
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {reports
                  .filter((r) => r.status === 'open')
                  .map((rep) => (
                    <div
                      key={rep.id}
                      className="p-gutter-md rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-gutter-xs min-w-0">
                          <Badge variant="warning">{rep.targetType}</Badge>
                          <span className="font-title text-title-sm">{rep.reason}</span>
                        </div>
                        <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {formatTimestamp(rep.createdAt)}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                        {rep.details}
                      </p>
                      <Input
                        placeholder="Moderator resolution notes (optional)..."
                        value={modNotes[rep.id] ?? ''}
                        onChange={(e) =>
                          setModNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                        }
                      />
                      <div className="flex flex-wrap items-center gap-gutter-xs">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={resolvingReportId === rep.id}
                          onClick={() => void handleResolveReport(rep, 'approve')}
                        >
                          Dismiss report
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={resolvingReportId === rep.id}
                          onClick={() => void handleResolveReport(rep, 'warn')}
                        >
                          Issue warning
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={resolvingReportId === rep.id}
                          onClick={() => void handleResolveReport(rep, 'remove')}
                        >
                          Remove content
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </Card>
        )}

        {/* Moderator Support Ticket Triage */}
        {isModerator && (
          <Card surface="low" className="flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <MaterialIcon
                  name="support_agent"
                  size="md"
                  className="text-light-primary dark:text-dark-primary shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="font-title text-title-md">Support Ticket Triage</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Update status and share resolution notes on member support requests.
                  </p>
                </div>
              </div>
              <Badge variant="warning">
                {modTickets.filter((t) => t.status !== 'resolved').length} active
              </Badge>
            </div>

            {modTickets.length === 0 ? (
              <EmptyState
                icon="inbox"
                title="No support tickets"
                description="Member help requests will appear here for moderator triage."
              />
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {modTickets.slice(0, 10).map((t) => (
                  <div
                    key={t.id}
                    className="p-gutter-md rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-gutter-xs min-w-0">
                        <Badge
                          variant={
                            t.status === 'resolved'
                              ? 'success'
                              : t.status === 'in_progress'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {t.status.replace('_', ' ')}
                        </Badge>
                        <span className="font-title text-title-sm">{t.topic}</span>
                      </div>
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {formatTimestamp(t.createdAt)}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      {t.message}
                    </p>
                    <Input
                      placeholder="Moderator note for requester (optional)..."
                      value={ticketTriageNotes[t.id] ?? t.moderatorNotes ?? ''}
                      onChange={(e) =>
                        setTicketTriageNotes((prev) => ({
                          ...prev,
                          [t.id]: e.target.value,
                        }))
                      }
                    />
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      {t.status !== 'in_progress' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={updatingTicketId === t.id}
                          onClick={() => void handleUpdateTicketStatus(t, 'in_progress')}
                        >
                          Mark in progress
                        </Button>
                      )}
                      {t.status !== 'resolved' && (
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={updatingTicketId === t.id}
                          onClick={() => void handleUpdateTicketStatus(t, 'resolved')}
                        >
                          Mark resolved
                        </Button>
                      )}
                      {t.status === 'resolved' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={updatingTicketId === t.id}
                          onClick={() => void handleUpdateTicketStatus(t, 'open')}
                        >
                          Reopen
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {/* Isolated Session & Account Danger Card */}
        <Card
          surface="low"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md border-light-error/40 dark:border-dark-error/40"
        >
          <div className="flex flex-col gap-1">
            <h2 className="font-title text-title-md">Session & Account Actions</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Sign out on this device or permanently remove your TechTotsGen account and personal records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
            <Button variant="secondary" disabled={signingOut} onClick={() => void handleSignOut()}>
              <MaterialIcon name="logout" size="sm" />
              <span>{signingOut ? 'Signing out...' : 'Log out'}</span>
            </Button>
            <Button variant="danger" onClick={() => setDeleteModalOpen(true)}>
              <MaterialIcon name="delete_forever" size="sm" />
              <span>Delete account</span>
            </Button>
          </div>
        </Card>
      </div>

      {/* Delete Account Confirmation Modal */}
      <Modal
        open={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setDeleteConfirmText('');
        }}
        title="Permanently delete account?"
      >
        <form onSubmit={handleDeleteAccount} className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            This action removes your profile, preferences, bookmarks, and workspace data from TechTotsGen. Type{' '}
            <span className="font-mono text-light-error dark:text-dark-error font-semibold">
              DELETE
            </span>{' '}
            below to confirm.
          </p>

          <Input
            label="Type DELETE to confirm"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="DELETE"
            required
          />

          <div className="flex flex-wrap items-center justify-end gap-gutter-sm">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setDeleteModalOpen(false);
                setDeleteConfirmText('');
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              disabled={deleteConfirmText.trim() !== 'DELETE' || deletingAccount}
            >
              {deletingAccount ? 'Deleting...' : 'Confirm account deletion'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
