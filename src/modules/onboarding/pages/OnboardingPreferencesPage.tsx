import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, ErrorBanner, MaterialIcon } from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  DEFAULT_INTEREST_CATALOG,
  fetchInterestsCatalog,
  fetchUserSelectedInterestSlugs,
  LEARNING_STYLE_DESCRIPTIONS,
  saveStep3Interests,
} from '../../../services/onboardingService';
import type { InterestItem } from '../../../types/domain';
import { OnboardingShell } from '../components/OnboardingShell';

export function OnboardingPreferencesPage() {
  const navigate = useNavigate();
  const { isConfigured, user } = useAuth();

  const [catalog, setCatalog] = useState<InterestItem[]>(DEFAULT_INTEREST_CATALOG);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([
    'software-coding',
    'robotics-hardware',
    'ui-ux-design',
    'hands-on-team-projects',
    'short-video-lessons',
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchInterestsCatalog().then((items) => {
      if (active) setCatalog(items);
    });
    if (isConfigured && user) {
      fetchUserSelectedInterestSlugs(user.id).then((saved) => {
        if (active && saved.length > 0) {
          setSelectedSlugs(saved);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [isConfigured, user]);

  const topics = catalog.filter((item) => item.category === 'topic');
  const learningStyles = catalog.filter((item) => item.category === 'learning_style');

  const toggleSlug = (slug: string) => {
    setError(null);
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  };

  const selectedTopicCount = topics.filter((t) => selectedSlugs.includes(t.slug)).length;

  const handleContinue = async () => {
    setError(null);
    if (selectedTopicCount < 3) {
      setError('Please select at least 3 topics so we can tailor your feed and communities.');
      return;
    }

    if (!isConfigured || !user) {
      navigate('/onboarding/connect');
      return;
    }

    setSaving(true);
    try {
      await saveStep3Interests(user.id, selectedSlugs);
      navigate('/onboarding/connect');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <OnboardingShell step={3}>
      <div className="w-full max-w-3xl p-gutter-md sm:p-gutter-xl rounded-2xl bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-gutter-lg sm:gap-gutter-xl">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-md">Personalize your curiosity</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Select your interests, preferred learning style, and favorite topics. You can update these anytime.
          </p>
        </div>

        {/* 1. Interest Selection */}
        <section className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-md">Interests &amp; topics (pick 3 or more)</h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {selectedTopicCount} selected
            </span>
          </div>
          <div className="flex flex-wrap gap-gutter-sm">
            {topics.map((topic) => {
              const selected = selectedSlugs.includes(topic.slug);
              return (
                <button
                  key={topic.slug}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleSlug(topic.slug)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg border font-label text-label-md cursor-pointer transition-all ${
                    selected
                      ? 'border-light-primary dark:border-dark-primary bg-light-secondary-container dark:bg-dark-primary-container text-light-on-secondary-container dark:text-dark-on-primary-container font-semibold'
                      : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                  }`}
                >
                  {topic.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Learning Preferences */}
        <section className="flex flex-col gap-gutter-sm">
          <h2 className="font-title text-title-md">How do you learn best?</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            {learningStyles.map((style) => {
              const selected = selectedSlugs.includes(style.slug);
              return (
                <label
                  key={style.slug}
                  className={`p-gutter-md rounded-lg border bg-light-surface dark:bg-dark-surface flex items-start gap-gutter-sm cursor-pointer transition-colors ${
                    selected
                      ? 'border-light-primary dark:border-dark-primary'
                      : 'border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleSlug(style.slug)}
                    className="mt-1 rounded border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary-container"
                  />
                  <div className="flex flex-col">
                    <span className="font-title text-title-md">{style.label}</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {LEARNING_STYLE_DESCRIPTIONS[style.slug] || 'Tailored learning tracks.'}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>
        </section>

        {error && <ErrorBanner message={error} />}

        <div className="flex items-center justify-between pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
          <Link
            to="/onboarding/identity"
            className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface inline-flex items-center gap-1"
          >
            <MaterialIcon name="arrow_back" size="md" />
            <span>Back</span>
          </Link>

          <Button variant="primary" disabled={saving} onClick={() => void handleContinue()}>
            <span>{saving ? 'Saving...' : 'Continue'}</span>
            <MaterialIcon name="arrow_forward" size="md" />
          </Button>
        </div>
      </div>
    </OnboardingShell>
  );
}
