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
    <AuthShell backTo="/" backLabel="Back to welcome">
      <div className="w-full max-w-xl p-gutter-md sm:p-gutter-xl rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low shadow-md flex flex-col gap-gutter-lg">
        <div className="flex items-center gap-gutter-md">
          <img
            src="/assets/aistudio/screen_8b224fba.jpeg"
            alt="TechTots official logo"
            className="w-12 h-12 object-contain rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface p-0.5 shrink-0 shadow-xs"
          />
          <div className="flex flex-col">
            <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Create your account
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
              className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary text-base md:text-body-md"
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
              className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary text-base md:text-body-md"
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
                className="w-full min-w-0 min-h-[44px] md:min-h-[40px] pl-gutter-md pr-10 py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary text-base md:text-body-md"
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

          <Button type="submit" variant="primary" disabled={submitting} className="w-full">
            {submitting ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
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
