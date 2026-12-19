import { useState, type FormEvent } from 'react';
import { Button, ErrorBanner, Modal, SuccessBanner, Textarea } from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import { reportContentSchema, submitContentReport } from '../../../services/socialService';

const REPORT_REASONS = [
  'Unsuitable for youth learners',
  'Unsafe or misleading external link',
  'Harassment or unkind behavior',
  'Spam or off-topic promotion',
];

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  targetType: 'post' | 'comment' | 'video' | 'user' | 'community' | 'message';
  targetId: string;
}

export function ReportModal({ open, onClose, targetType, targetId }: ReportModalProps) {
  const { user, isConfigured } = useAuth();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = reportContentSchema.safeParse({ reason, details });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please review your report.');
      return;
    }

    if (!isConfigured || !user) {
      setSubmitted(true);
      return;
    }

    setSubmitting(true);
    try {
      await submitContentReport({
        reporterId: user.id,
        targetType,
        targetId,
        reason: parsed.data.reason,
        details: parsed.data.details,
      });
      setSubmitted(true);
      setDetails('');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setError(null);
    setSubmitted(false);
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Report content for safety review">
      {submitted ? (
        <div className="flex flex-col gap-gutter-md">
          <SuccessBanner
            title="Report recorded"
            message={
              isConfigured && user
                ? 'Thank you. Our moderation team will review this report shortly.'
                : 'Report validated locally. Connect Supabase environment credentials and sign in to persist reports to the moderation queue.'
            }
          />
          <div className="flex justify-end">
            <Button variant="primary" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Reason
            </span>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary text-base md:text-body-md"
            >
              {REPORT_REASONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <Textarea
            label="Additional context (optional)"
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Share any details that will help a moderator review this safely..."
          />

          {error && <ErrorBanner title="Could not submit report" message={error} />}

          <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-xs">
            <Button type="button" variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit report'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
