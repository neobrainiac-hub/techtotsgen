import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Button, ErrorBanner, MaterialIcon, Modal } from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  createStory,
  storyMediaError,
  storyMediaTypeForFile,
  uploadStoryMedia,
  type StoryItem,
  type StoryMediaType,
} from '../../../services/storiesService';

interface CreateStoryModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (story: StoryItem) => void;
}

export function CreateStoryModal({ open, onClose, onCreated }: CreateStoryModalProps) {
  const { user, profile, isConfigured } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<StoryMediaType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearMedia = () => {
    setFile(null);
    setMediaType(null);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
  };

  useEffect(() => {
    if (open) return;
    setError(null);
    setSubmitting(false);
    clearMedia();
  }, [open]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (!selected) return;

    const validation = storyMediaError(selected);
    if (validation) {
      setError(validation);
      return;
    }

    setError(null);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(selected);
    });
    setFile(selected);
    setMediaType(storyMediaTypeForFile(selected));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file || !previewUrl || !mediaType) {
      setError('Choose a photo or a video for your story.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const author = {
        id: user?.id ?? 'preview-current-user',
        displayName: profile?.displayName || profile?.username || 'Jordan Cole',
        username: profile?.username || 'jordan_builds',
        avatarUrl: profile?.avatarUrl ?? null,
      };

      let mediaUrl = previewUrl;
      let finalMediaType = mediaType;
      if (isConfigured && user) {
        const uploaded = await uploadStoryMedia(user.id, file);
        mediaUrl = uploaded.mediaUrl;
        finalMediaType = uploaded.mediaType;
      }

      const story = await createStory({
        authorId: author.id,
        author,
        mediaUrl,
        mediaType: finalMediaType,
      });

      onCreated(story);
      clearMedia();
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add to your story">
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Share one photo or video. Your story disappears for everyone after 24 hours.
        </p>

        <label className="flex flex-col items-center justify-center gap-gutter-sm min-h-[180px] rounded-xl border border-dashed border-light-primary dark:border-dark-primary bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-primary dark:text-dark-primary cursor-pointer hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors">
          <MaterialIcon name="add_photo_alternate" size="xl" />
          <span className="font-label text-label-lg">
            {file ? 'Choose a different photo or video' : 'Choose photo or video'}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-md text-center">
            JPG, PNG, WebP or GIF up to 10 MB · MP4, WebM or MOV up to 50 MB
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Story photo or video"
          />
        </label>

        {previewUrl && mediaType && (
          <div className="relative rounded-lg overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-slate-950">
            {mediaType === 'video' ? (
              <video
                src={previewUrl}
                controls
                playsInline
                className="w-full max-h-[320px] object-contain bg-slate-950"
              />
            ) : (
              <img
                src={previewUrl}
                alt="Selected story preview"
                className="w-full max-h-[320px] object-contain bg-slate-950"
              />
            )}
            <button
              type="button"
              onClick={clearMedia}
              aria-label="Remove selected story media"
              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-dark-surface-container-lowest/80 text-dark-on-surface inline-flex items-center justify-center cursor-pointer"
            >
              <MaterialIcon name="close" size="sm" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <MaterialIcon name="schedule" size="sm" />
          <span>Only photos and videos · expires in 24 hours</span>
        </div>

        {error && <ErrorBanner title="Could not share your story" message={error} />}

        <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting || !file}>
            {submitting ? 'Sharing...' : 'Share story'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
