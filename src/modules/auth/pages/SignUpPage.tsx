import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, ErrorBanner, MaterialIcon, Modal } from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  formatAuthError,
  signUpSchema,
  signUpWithEmail,
} from '../../../services/authService';
import { AuthShell } from '../components/AuthShell';

export function SignUpPage() {
  const navigate = useNavigate();
  const { isConfigured, setPendingVerificationEmail, refreshProfile } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [policyModal, setPolicyModal] = useState<'terms' | 'privacy' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const parsed = signUpSchema.safeParse({
      fullName,
      email,
      password,
      acceptedTerms,
    });

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ||
          'Please complete all fields, use a valid password (8+ chars), and accept the Terms & Privacy Policy.',
      );
      return;
    }

    if (!isConfigured) {
      setPendingVerificationEmail(parsed.data.email);
      setInfoMessage(
        'Registration details validated locally. Live Supabase account creation activates once VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUpWithEmail(
        parsed.data.fullName,
        parsed.data.email,
        parsed.data.password,
      );
      setPendingVerificationEmail(parsed.data.email);

      if (result.session) {
        await refreshProfile();
        navigate('/onboarding/profile', { replace: true });
      } else {
        navigate('/auth/verify');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell backTo="/auth/signin" backLabel="Back to sign in">
      <div className="glass-panel w-full max-w-xl p-6 sm:p-8 rounded-[28px] flex flex-col gap-5">
        <div className="flex flex-col items-center text-center gap-3">
          <div className="rounded-[24px] border border-white/75 bg-white/55 p-1.5 shadow-[0_20px_48px_-20px_rgba(15,23,42,0.35),inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-xl dark:border-white/18 dark:bg-white/10">
            <div className="h-20 w-20 overflow-hidden rounded-[18px] bg-white shadow-sm sm:h-24 sm:w-24">
              <img
                src="/assets/aistudio/ChatGPT_Image_Dec_24__2026__09_24_57_PM_79878e55.webp"
                alt="TechTots official logo"
                className="h-full w-full object-contain p-1"
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-[clamp(1.75rem,1.2rem+2.5vw,2.35rem)] font-extrabold leading-tight tracking-[-0.035em] text-balance">
              Create your account
            </h1>
            <p className="font-headline text-title-sm font-semibold text-light-primary dark:text-dark-primary">
              Sparking Curiosity, Building the Future.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Full name
            </span>
            <input
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Jordan Cole"
              className="w-full min-w-0 min-h-[48px] px-4 py-2.5 rounded-2xl bg-white/70 dark:bg-white/5 text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 border border-white/70 dark:border-white/10 backdrop-blur-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary text-base md:text-body-md transition-colors"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Email address
            </span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jordan.cole@techtotsgen.org"
              className="w-full min-w-0 min-h-[48px] px-4 py-2.5 rounded-2xl bg-white/70 dark:bg-white/5 text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 border border-white/70 dark:border-white/10 backdrop-blur-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary text-base md:text-body-md transition-colors"
            />
          </label>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="signup-password"
              className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
            >
              Password
            </label>
            <div className="relative flex items-center">
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full min-w-0 min-h-[48px] pl-4 pr-10 py-2.5 rounded-2xl bg-white/70 dark:bg-white/5 text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 border border-white/70 dark:border-white/10 backdrop-blur-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary text-base md:text-body-md transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Toggle password visibility"
                className="absolute right-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
              >
                <MaterialIcon name={showPassword ? 'visibility_off' : 'visibility'} size="md" />
              </button>
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Use 8+ characters with a mix of letters and numbers.
            </span>
          </div>

          <label className="flex items-start gap-gutter-sm pt-gutter-xs cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 rounded border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary-container focus:ring-light-primary dark:focus:ring-dark-primary"
            />
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              I agree to the{' '}
              <button
                type="button"
                onClick={() => setPolicyModal('terms')}
                className="text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                Terms &amp; Conditions
              </button>{' '}
              and{' '}
              <button
                type="button"
                onClick={() => setPolicyModal('privacy')}
                className="text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                Privacy Policy
              </button>
              .
            </span>
          </label>

          {error && <ErrorBanner title="Check your details" message={error} />}
          {infoMessage && (
            <div
              role="status"
              className="p-gutter-sm px-gutter-md rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
            >
              <span>{infoMessage}</span>
              <Link
                to="/auth/verify"
                className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline inline-flex items-center gap-1"
              >
                <span>Preview verification step</span>
                <MaterialIcon name="arrow_forward" size="sm" />
              </Link>
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-full shadow-[0_14px_34px_-16px_rgba(37,99,235,0.85)]"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <div className="pt-4 border-t border-white/60 dark:border-white/10 flex items-center justify-center gap-2">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Already registered?
          </span>
          <Link
            to="/auth/signin"
            className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline"
          >
            Sign in
          </Link>
        </div>
      </div>

      <Modal
        open={policyModal !== null}
        onClose={() => setPolicyModal(null)}
        title={policyModal === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
      >
        <div className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-h-64 overflow-y-auto flex flex-col gap-gutter-sm">
          {policyModal === 'privacy' ? (
            <>
              <p>
                TechTotsGen collects only the information needed to personalize your learning experience and keep
                communities safe. We never sell personal data, and youth accounts under 18 receive strict default
                privacy protections.
              </p>
              <p>
                Your date of birth remains private and is used exclusively to apply Youth Safeguard Mode and age-matched
                learning spaces.
              </p>
            </>
          ) : (
            <>
              <p>
                TechTotsGen provides a safe, moderated digital ecosystem for learning, community collaboration, and
                creative exploration. Users agree to treat others respectfully, protect personal information, and
                follow age-appropriate community guidelines.
              </p>
              <p>
                Content reported for safety or conduct violations is reviewed by community moderators and platform
                administrators.
              </p>
            </>
          )}
        </div>
        <div className="flex justify-end">
          <Button variant="primary" onClick={() => setPolicyModal(null)}>
            I understand
          </Button>
        </div>
      </Modal>
    </AuthShell>
  );
}
