import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Button,
  ErrorBanner,
  Input,
  MaterialIcon,
  Modal,
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  createPost,
  createPostSchema,
  parseHashtags,
  uploadPostMedia,
} from '../../../services/socialService';
import type { CommunitySummary, FeedPost, PostVisibility } from '../../../types/domain';

interface CreatePostModalProps {
  open: boolean;
  onClose: () => void;
  communities: CommunitySummary[];
  defaultCommunityId?: string | null;
  onCreated: (post: FeedPost) => void;
}

export function CreatePostModal({
  open,
  onClose,
  communities,
  defaultCommunityId = null,
  onCreated,
}: CreatePostModalProps) {
  const { user, profile, isConfigured } = useAuth();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [communityId, setCommunityId] = useState<string>(defaultCommunityId ?? '');
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectableCommunities = isConfigured
    ? communities.filter((c) => c.viewerMembershipStatus === 'active')
    : communities;
  const selectedCommunity = communities.find((c) => c.id === communityId) ?? null;

  const canAnnounce =
    profile?.primaryRole === 'mentor' ||
    profile?.platformRole === 'moderator' ||
    profile?.platformRole === 'admin' ||
    selectedCommunity?.viewerRole === 'owner' ||
    selectedCommunity?.viewerRole === 'moderator';

  const requiresModApproval =
    isConfigured && Boolean(selectedCommunity?.requirePostApproval) && !canAnnounce;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    setSelectedFile(file);
    setPreviewObjectUrl(URL.createObjectURL(file));
  };

  const clearMedia = () => {
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    setSelectedFile(null);
    setPreviewObjectUrl(null);
  };

  const resetForm = () => {
    setTitle('');
    setBody('');
    setCommunityId(defaultCommunityId ?? '');
    setVisibility('public');
    setIsAnnouncement(false);
    clearMedia();
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = createPostSchema.safeParse({
      title,
      body,
      communityId: communityId || null,
      visibility: communityId ? visibility : visibility === 'community' ? 'public' : visibility,
      topicTags: parseHashtags(body),
      isAnnouncement: canAnnounce ? isAnnouncement : false,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check your post content.');
      return;
    }

    const authorSummary = {
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'learner',
    };

    if (!isConfigured || !user) {
      const matchedCommunity = communities.find((c) => c.id === parsed.data.communityId);
      const localPreviewPost: FeedPost = {
        id: `preview-local-${Date.now()}`,
        authorId: authorSummary.id,
        author: authorSummary,
        communityId: matchedCommunity?.id ?? null,
        communitySlug: matchedCommunity?.slug ?? null,
        communityName: matchedCommunity?.name ?? null,
        title: parsed.data.title || null,
        body: parsed.data.body,
        mediaUrls: previewObjectUrl ? [previewObjectUrl] : [],
        topicTags: parsed.data.topicTags,
        isAnnouncement: parsed.data.isAnnouncement,
        visibility: parsed.data.visibility,
        moderationStatus: 'approved',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        likesCount: 0,
        commentsCount: 0,
        savesCount: 0,
        viewerHasLiked: false,
        viewerHasSaved: false,
        postTypeLabel: parsed.data.isAnnouncement ? 'Announcement' : 'Preview post',
      };
      onCreated(localPreviewPost);
      resetForm();
      onClose();
      return;
    }

    setSubmitting(true);
    try {
      const mediaUrls: string[] = [];
      if (selectedFile) {
        const uploadedUrl = await uploadPostMedia(user.id, selectedFile);
        mediaUrls.push(uploadedUrl);
      }

      const created = await createPost({
        authorId: user.id,
        authorSummary,
        title: parsed.data.title,
        body: parsed.data.body,
        communityId: parsed.data.communityId,
        visibility: parsed.data.visibility,
        topicTags: parsed.data.topicTags,
        mediaUrls,
        isAnnouncement: parsed.data.isAnnouncement,
      });

      onCreated(created);
      resetForm();
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create post">
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
        <Input
          label="Headline (optional)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g., Two-axis servo arm calibration"
          maxLength={140}
        />

        <Textarea
          label="Share a build update, question, or study note"
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write your update... Use #hashtags like #RoboticsChallenge or #PythonLab."
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Posting to
            </span>
            <select
              value={communityId}
              onChange={(e) => setCommunityId(e.target.value)}
              className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary text-base md:text-body-md"
            >
              <option value="">General Home Feed</option>
              {selectableCommunities.map((comm) => (
                <option key={comm.id} value={comm.id}>
                  {comm.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Visibility
            </span>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as PostVisibility)}
              className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary text-base md:text-body-md"
            >
              <option value="public">Public ecosystem</option>
              <option value="followers">Followers only</option>
              {communityId && <option value="community">Community members only</option>}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <label className="inline-flex items-center gap-1.5 px-gutter-sm py-1.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md cursor-pointer hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors">
            <MaterialIcon name="add_photo_alternate" size="md" />
            <span>{selectedFile ? 'Change photo' : 'Add photo'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          {canAnnounce && (
            <label className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface dark:text-dark-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={isAnnouncement}
                onChange={(e) => setIsAnnouncement(e.target.checked)}
                className="rounded border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary-container"
              />
              <span>Publish as announcement</span>
            </label>
          )}
        </div>

        {requiresModApproval && (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Posts in this community require moderator approval before appearing in the feed.
          </p>
        )}

        {previewObjectUrl && (
          <div className="relative rounded-lg overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant">
            <img
              src={previewObjectUrl}
              alt="Selected post attachment preview"
              className="w-full max-h-52 object-cover"
            />
            <button
              type="button"
              onClick={clearMedia}
              aria-label="Remove attached photo"
              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-dark-surface-container-lowest/80 text-dark-on-surface inline-flex items-center justify-center cursor-pointer"
            >
              <MaterialIcon name="close" size="sm" />
            </button>
          </div>
        )}

        {!isConfigured && (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Preview mode: posts appear in this session only until Supabase credentials are configured.
          </p>
        )}

        {error && <ErrorBanner title="Could not publish post" message={error} />}

        <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Publishing...' : 'Publish post'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
