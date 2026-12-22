import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, ErrorBanner, Input, MaterialIcon } from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  emailOnlySchema,
  formatAuthError,
  resendVerificationEmail,
} from '../../../services/authService';
import { AuthShell } from '../components/AuthShell';

type VerifyStage = 'email' | 'success';

export function VerifyAccountPage() {
  const navigate = useNavigate();
  const { isConfigured, user, profile, pendingVerificationEmail, setPendingVerificationEmail } =
    useAuth();

  const [stage, setStage] = useState<VerifyStage>(user?.email_confirmed_at ? 'success' : 'email');
  const [email, setEmail] = useState(pendingVerificationEmail || user?.email || '');
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user?.email_confirmed_at) {
      setStage('success');
    }
  }, [user]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleResend = async () => {
    setError(null);
    setStatusMessage(null);
    const parsed = emailOnlySchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Enter your email address first.');
      return;
    }

    if (!isConfigured) {
      setPendingVerificationEmail(parsed.data.email);
      setStatusMessage(
        'Email format validated. Verification dispatch activates once Supabase credentials are configured.',
      );
      setCooldown(30);
      return;
    }

    setSending(true);
    try {
      await resendVerificationEmail(parsed.data.email);
      setStatusMessage('A fresh verification email has been sent.');
      setPendingVerificationEmail(parsed.data.email);
      setCooldown(60);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSending(false);
    }
  };

  const nextDestination = profile?.onboardingCompleted ? '/home' : '/onboarding/profile';

  return (
    <AuthShell backTo="/auth/signin" backLabel="Return to sign in">
      <div className="w-full max-w-md p-gutter-md sm:p-gutter-xl rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low shadow-md flex flex-col gap-gutter-lg">
        {stage === 'email' && (
          <section className="flex flex-col gap-gutter-md">
            <div className="w-12 h-12 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high flex items-center justify-center text-light-primary dark:text-dark-primary">
              <MaterialIcon name="mark_email_unread" size="xl" />
            </div>
            <h1 className="font-headline text-headline-md">Check your inbox</h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              We sent a verification link{' '}
              {email ? (
                <>
                  to <span className="text-light-on-surface dark:text-dark-on-surface font-medium">{email}</span>
                </>
              ) : (
                'to your registered email address'
              )}
              . Open it to activate your account.
            </p>

            {!pendingVerificationEmail && (
              <Input
                type="email"
                label="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jordan.cole@techtotsgen.org"
              />
            )}

            {error && <ErrorBanner message={error} />}
            {statusMessage && (
              <span role="status" className="font-body text-body-sm text-light-success dark:text-dark-success">
                {statusMessage}
              </span>
            )}

            <Button
              variant="secondary"
              className="w-full"
              disabled={sending || cooldown > 0}
              onClick={() => void handleResend()}
            >
              {cooldown > 0
                ? `Resend available in ${cooldown}s`
                : sending
                  ? 'Sending...'
                  : 'Resend verification email'}
            </Button>
          </section>
        )}

        {stage === 'success' && (
          <section className="flex flex-col gap-gutter-md items-start">
            <div className="w-12 h-12 rounded-lg bg-light-success-container dark:bg-dark-success-container flex items-center justify-center text-light-on-success-container dark:text-dark-on-success-container">
              <MaterialIcon name="verified" size="xl" />
            </div>
            <h1 className="font-headline text-headline-md">Account verified</h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {isConfigured && !user
                ? 'Verification status can be checked once you confirm your email.'
                : 'Welcome to TechTotsGen! Your email is confirmed and your profile is ready for onboarding.'}
            </p>
            {user ? (
              <Button
                variant="primary"
                className="w-full"
                onClick={() => navigate(nextDestination, { replace: true })}
              >
                {profile?.onboardingCompleted ? 'Enter TechTotsGen Home' : 'Continue to onboarding'}
              </Button>
            ) : (
              <Link to={isConfigured ? '/auth/signin' : '/onboarding/profile'} className="w-full">
                <Button variant="primary" className="w-full">
                  {isConfigured ? 'Sign in to continue' : 'Preview onboarding'}
                </Button>
              </Link>
            )}
          </section>
        )}
      </div>
    </AuthShell>
  );
}
