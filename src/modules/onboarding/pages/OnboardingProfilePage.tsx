import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, ErrorBanner, MaterialIcon } from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  calculateAgeFromDob,
  personalInfoSchema,
  saveStep1PersonalInfo,
} from '../../../services/onboardingService';
import type { PrimaryRole } from '../../../types/domain';
import { OnboardingShell } from '../components/OnboardingShell';

const ROLES: Array<{ value: PrimaryRole; label: string }> = [
  { value: 'learner', label: 'Learner' },
  { value: 'creator', label: 'Creator' },
  { value: 'mentor', label: 'Mentor' },
];

export function OnboardingProfilePage() {
  const navigate = useNavigate();
  const { isConfigured, user, profile, refreshProfile } = useAuth();

  const [firstName, setFirstName] = useState(profile?.firstName || '');
  const [lastName, setLastName] = useState(profile?.lastName || '');
  const [dateOfBirth, setDateOfBirth] = useState(profile?.dateOfBirth || '2009-05-14');
  const [primaryRole, setPrimaryRole] = useState<PrimaryRole>(profile?.primaryRole || 'learner');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    if (profile.firstName) setFirstName((prev) => prev || profile.firstName);
    if (profile.lastName) setLastName((prev) => prev || profile.lastName);
    if (profile.dateOfBirth) setDateOfBirth(profile.dateOfBirth);
    if (profile.primaryRole) setPrimaryRole(profile.primaryRole);
  }, [profile]);

  const computedAge = calculateAgeFromDob(dateOfBirth);
  const isMinorPreview = computedAge === null ? true : computedAge < 18;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = personalInfoSchema.safeParse({
      firstName,
      lastName,
      dateOfBirth,
      primaryRole,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please complete your personal information.');
      return;
    }

    if (!isConfigured || !user) {
      navigate('/onboarding/identity');
      return;
    }

    setSaving(true);
    try {
      await saveStep1PersonalInfo(user.id, parsed.data);
      await refreshProfile();
      navigate('/onboarding/identity');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <OnboardingShell step={1}>
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Introduction & Safeguard Promise */}
        <section className="lg:col-span-5 flex flex-col gap-gutter-lg p-gutter-md sm:p-gutter-lg rounded-2xl bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-sm">
          <div className="flex flex-col gap-gutter-sm">
            <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
              Welcome aboard
            </span>
            <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Let&apos;s tailor your TechTotsGen space
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Sparking Curiosity, Building the Future. A few quick details help us keep your communities
              age-appropriate and your feed relevant.
            </p>
          </div>

          <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-start gap-gutter-sm">
              <MaterialIcon
                name="shield_person"
                size="md"
                className="text-light-success dark:text-dark-success mt-0.5 shrink-0"
              />
              <div className="flex flex-col">
                <span className="font-label text-label-lg">Age-appropriate safeguards</span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Accounts under 18 automatically receive moderated chat filters and private-by-default discovery.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-gutter-sm">
              <MaterialIcon
                name="lock"
                size="md"
                className="text-light-primary dark:text-dark-primary mt-0.5 shrink-0"
              />
              <div className="flex flex-col">
                <span className="font-label text-label-lg">Your date of birth stays private</span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Only used for safety rules and age-matched learning groups.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Right Personal Info & DOB Form */}
        <section className="lg:col-span-7 p-gutter-md sm:p-gutter-xl rounded-2xl bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-title text-title-lg">Personal information</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Tell us your preferred display name, date of birth, and role.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">First name</span>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Jordan"
                  className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-base md:text-body-md focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">Last name</span>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Cole"
                  className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-base md:text-body-md focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary"
                />
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Date of birth</span>
              <input
                type="date"
                required
                disabled={Boolean(isConfigured && profile?.dateOfBirth)}
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-base md:text-body-md tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary disabled:opacity-60 disabled:cursor-not-allowed"
              />
              {isConfigured && profile?.dateOfBirth && (
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Your date of birth is locked once recorded for Youth Safeguard protection.
                </span>
              )}
            </label>

            {/* Live Safeguard Mode Indicator */}
            <div
              className={`p-gutter-md rounded-lg flex items-start gap-gutter-sm ${
                isMinorPreview
                  ? 'bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container'
                  : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              <MaterialIcon
                name={isMinorPreview ? 'verified_user' : 'public'}
                size="md"
                className="mt-0.5 shrink-0"
              />
              <div className="flex flex-col">
                <span className="font-label text-label-lg tabular-nums">
                  {isMinorPreview
                    ? `Youth Safeguard Mode enabled${computedAge !== null ? ` (Age ${computedAge})` : ''}`
                    : `Standard Community Mode${computedAge !== null ? ` (Age ${computedAge})` : ''}`}
                </span>
                <span className="font-body text-body-sm opacity-90">
                  {isMinorPreview
                    ? 'Direct message requests from strangers are disabled and all live classrooms are mentor-moderated.'
                    : 'Full access to creator tools, public communities, and configurable privacy controls.'}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Primary role</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                {ROLES.map((role) => {
                  const selected = primaryRole === role.value;
                  return (
                    <label
                      key={role.value}
                      className={`min-h-[44px] p-gutter-sm rounded border flex items-center gap-gutter-xs cursor-pointer transition-colors ${
                        selected
                          ? 'border-light-primary dark:border-dark-primary bg-light-surface-container dark:bg-dark-surface-container'
                          : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest'
                      }`}
                    >
                      <input
                        type="radio"
                        name="primaryRole"
                        value={role.value}
                        checked={selected}
                        onChange={() => setPrimaryRole(role.value)}
                        className="text-light-primary dark:text-dark-primary-container"
                      />
                      <span className="font-label text-label-md">{role.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {error && <ErrorBanner message={error} />}

            <div className="flex items-center justify-between pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
              <Link
                to="/onboarding/identity"
                className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
              >
                Skip for now
              </Link>
              <Button type="submit" variant="primary" disabled={saving}>
                <span>{saving ? 'Saving...' : 'Continue'}</span>
                <MaterialIcon name="arrow_forward" size="md" />
              </Button>
            </div>
          </form>
        </section>
      </div>
    </OnboardingShell>
  );
}
