import { useState, type FormEvent } from 'react';
import { Button, ErrorBanner, Input, Modal, Textarea } from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  createCommunity,
  createCommunitySchema,
  slugifyCommunityName,
} from '../../../services/communitiesService';
import type { CommunitySummary } from '../../../types/domain';

interface CreateCommunityModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (community: CommunitySummary) => void;
}

export function CreateCommunityModal({ open, onClose, onCreated }: CreateCommunityModalProps) {
  const { user, isConfigured } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<'stem' | 'coding' | 'design' | 'faith' | 'general'>('stem');
  const [isPrivate, setIsPrivate] = useState(false);
  const [youthSafeOnly, setYouthSafeOnly] = useState(true);
  const [requirePostApproval, setRequirePostApproval] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = createCommunitySchema.safeParse({
      name,
      description,
      category,
      isPrivate,
      youthSafeOnly,
      requirePostApproval,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check the community details.');
      return;
    }

    if (!isConfigured || !user) {
      const previewCommunity: CommunitySummary = {
        id: `preview-comm-${Date.now()}`,
        slug: slugifyCommunityName(parsed.data.name),
        name: parsed.data.name,
        description: parsed.data.description,
        category: parsed.data.category,
        coverUrl:
          parsed.data.category === 'faith'
            ? '/src/assets/images/community_faith_scripture_1797091596804.jpg'
            : parsed.data.category === 'design'
              ? '/src/assets/images/community_creative_code_1797091596776.jpg'
              : '/src/assets/images/nigerian_makerspace_lab_1797094461772.jpg',
        isPrivate: parsed.data.isPrivate,
        youthSafeOnly: parsed.data.youthSafeOnly,
        requirePostApproval: parsed.data.requirePostApproval,
        createdBy: 'preview-current-user',
        createdAt: new Date().toISOString(),
        membersCount: 1,
        viewerMembershipStatus: 'active',
        viewerRole: 'owner',
      };
      onCreated(previewCommunity);
      setName('');
      setDescription('');
      onClose();
      return;
    }

    setSubmitting(true);
    try {
      const created = await createCommunity({
        name: parsed.data.name,
        description: parsed.data.description,
        category: parsed.data.category,
        isPrivate: parsed.data.isPrivate,
        youthSafeOnly: parsed.data.youthSafeOnly,
        requirePostApproval: parsed.data.requirePostApproval,
        createdBy: user.id,
      });
      onCreated(created);
      setName('');
      setDescription('');
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create a community">
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
        <Input
          label="Community name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Embedded Robotics Lab"
          maxLength={64}
          required
        />

        <Textarea
          label="Description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What do members learn, build, and discuss together?"
          required
        />

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
            Primary topic
          </span>
          <select
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as 'stem' | 'coding' | 'design' | 'faith' | 'general')
            }
            className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary text-base md:text-body-md"
          >
            <option value="stem">STEM &amp; Hardware</option>
            <option value="coding">Software &amp; Coding</option>
            <option value="design">UI/UX &amp; Creative Media</option>
            <option value="faith">Faith &amp; Scripture Study</option>
            <option value="general">General Learning</option>
          </select>
        </label>

        <div className="flex flex-col gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
          <label className="min-h-[44px] flex items-center justify-between gap-gutter-sm cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              Youth-safe link &amp; content filtering
            </span>
            <input
              type="checkbox"
              checked={youthSafeOnly}
              onChange={(e) => setYouthSafeOnly(e.target.checked)}
              className="w-4 h-4 shrink-0 rounded border-light-outline-variant dark:border-dark-outline-variant accent-light-primary dark:accent-dark-primary-container"
            />
          </label>

          <label className="min-h-[44px] flex items-center justify-between gap-gutter-sm cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              Require mentor approval before posts appear
            </span>
            <input
              type="checkbox"
              checked={requirePostApproval}
              onChange={(e) => setRequirePostApproval(e.target.checked)}
              className="w-4 h-4 shrink-0 rounded border-light-outline-variant dark:border-dark-outline-variant accent-light-primary dark:accent-dark-primary-container"
            />
          </label>

          <label className="min-h-[44px] flex items-center justify-between gap-gutter-sm cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              Private invite-only club
            </span>
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
              className="w-4 h-4 shrink-0 rounded border-light-outline-variant dark:border-dark-outline-variant accent-light-primary dark:accent-dark-primary-container"
            />
          </label>
        </div>

        {error && <ErrorBanner title="Could not create community" message={error} />}

        <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-xs">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create community'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
