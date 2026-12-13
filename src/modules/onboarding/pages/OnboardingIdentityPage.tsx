import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar, Button, ErrorBanner, MaterialIcon } from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  checkUsernameAvailability,
  identitySchema,
  PRESET_AVATARS,
  saveStep2Identity,
  uploadProfileAvatar,
  USERNAME_REGEX,
} from '../../../services/onboardingService';
import { OnboardingShell } from '../components/OnboardingShell';

type AvailabilityState = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

export function OnboardingIdentityPage() {
  const navigate = useNavigate();
  const { isConfigured, user, profile, refreshProfile } = useAuth();

  const [username, setUsername] = useState(profile?.username || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    profile?.avatarUrl || PRESET_AVATARS[0].url,
  );
  const [availability, setAvailability] = useState<AvailabilityState>('idle');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    if (profile.username) setUsername((prev) => prev || profile.username);
    if (profile.bio) setBio((prev) => prev || profile.bio);
    if (profile.avatarUrl) setAvatarUrl(profile.avatarUrl);
  }, [profile]);

  useEffect(() => {
    const cleaned = username.trim();
    if (!cleaned) {
      setAvailability('idle');
      return;
    }
    if (!USERNAME_REGEX.test(cleaned)) {
      setAvailability('invalid');
      return;
    }

    setAvailability('checking');
    const timer = window.setTimeout(async () => {
      const res = await checkUsernameAvailability(cleaned, user?.id);
      if (res.error === 'Invalid format') {
        setAvailability('invalid');
      } else {
        setAvailability(res.available ? 'available' : 'taken');
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [username, user?.id]);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!isConfigured || !user) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAvatarUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    setUploading(true);
    try {
      const uploadedUrl = await uploadProfileAvatar(user.id, file);
      setAvatarUrl(uploadedUrl);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = identitySchema.safeParse({ username, bio });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please enter a valid username.');
      return;
    }

    if (availability === 'taken') {
      setError('That handle is already taken. Please choose another username.');
      return;
    }

    if (!isConfigured || !user) {
      navigate('/onboarding/preferences');
      return;
    }

    setSaving(true);
    try {
      await saveStep2Identity(user.id, {
        username: parsed.data.username,
        bio: parsed.data.bio,
        avatarUrl,
      });
      await refreshProfile();
      navigate('/onboarding/preferences');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSaving(false);
    }
  };

  const displayNameForAvatar =
    profile?.displayName || profile?.firstName || username || 'TechTotsGen Member';

  return (
    <OnboardingShell step={2}>
      <div className="w-full max-w-2xl p-gutter-md sm:p-gutter-xl rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-md">Choose your handle &amp; photo</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Your username identifies you across communities, collaborative projects, and arcade leaderboards.
          </p>
        </div>

        {/* Profile Photo Upload & Preset Picker */}
        <div className="p-gutter-md sm:p-gutter-lg rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex flex-col sm:flex-row items-center gap-gutter-md sm:gap-gutter-lg">
          <Avatar
            src={avatarUrl}
            name={displayNameForAvatar}
            size="xl"
            className="w-24 h-24 border-2 border-light-primary dark:border-dark-primary"
          />

          <div className="flex flex-col gap-gutter-sm flex-1">
            <span className="font-title text-title-md">Profile photo</span>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Upload a square image (JPG or PNG) or pick one of the studio portraits below.
            </p>
            <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
              <label className="inline-flex items-center gap-gutter-xs min-h-[36px] px-gutter-md py-1.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg cursor-pointer hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-bright transition-colors">
                <MaterialIcon name="upload" size="md" />
                <span>{uploading ? 'Uploading...' : 'Upload photo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => void handlePhotoUpload(e)}
                />
              </label>

              {PRESET_AVATARS.map((preset) => {
                const active = avatarUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setAvatarUrl(preset.url)}
                    aria-label={preset.label}
                    className={`w-9 h-9 rounded-full overflow-hidden border-2 cursor-pointer transition-colors ${
                      active
                        ? 'border-light-primary dark:border-dark-primary'
                        : 'border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  >
                    <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Username Selection */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Username</span>
            <div className="relative flex items-center">
              <span className="absolute left-3 font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                @
              </span>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="jordan_builds"
                className="w-full min-w-0 min-h-[44px] md:min-h-[40px] pl-8 pr-24 sm:pr-28 py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-base md:text-mono-md focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary"
              />
              {availability !== 'idle' && (
                <span
                  className={`absolute right-3 font-label text-label-md ${
                    availability === 'available'
                      ? 'text-light-success dark:text-dark-success'
                      : availability === 'checking'
                        ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        : 'text-light-error dark:text-dark-error'
                  }`}
                >
                  {availability === 'available'
                    ? 'Available'
                    : availability === 'checking'
                      ? 'Checking...'
                      : availability === 'taken'
                        ? 'Taken'
                        : 'Invalid format'}
                </span>
              )}
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              3–20 characters. Letters, numbers, and underscores only.
            </span>
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Short bio (optional)</span>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Curious about robotics, UI systems, and creative coding."
              className="w-full min-w-0 px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-base md:text-body-md focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary"
            />
          </label>

          {error && <ErrorBanner message={error} />}

          <div className="flex items-center justify-between pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
            <Link
              to="/onboarding/profile"
              className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface inline-flex items-center gap-1"
            >
              <MaterialIcon name="arrow_back" size="md" />
              <span>Back</span>
            </Link>

            <Button type="submit" variant="primary" disabled={saving || uploading}>
              <span>{saving ? 'Saving...' : 'Continue'}</span>
              <MaterialIcon name="arrow_forward" size="md" />
            </Button>
          </div>
        </form>
      </div>
    </OnboardingShell>
  );
}
