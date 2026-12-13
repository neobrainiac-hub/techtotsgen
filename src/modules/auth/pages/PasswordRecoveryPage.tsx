import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Button,
  ErrorBanner,
  MaterialIcon,
  SuccessBanner,
  Tabs,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  emailOnlySchema,
  formatAuthError,
  resetPasswordSchema,
  sendPasswordResetEmail,
  updateAccountPassword,
} from '../../../services/authService';
import { AuthShell } from '../components/AuthShell';

type RecoveryStep = 'forgot' | 'sent' | 'reset';

export function PasswordRecoveryPage() {
  const navigate = useNavigate();
  const { isConfigured, isRecoverySession, session, clearRecoverySession } = useAuth();

  const [step, setStep] = useState<RecoveryStep>(isRecoverySession ? 'reset' : 'forgot');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass1, setShowPass1] = useState(false);
  const [showPass2, setShowPass2] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isRecoverySession) {
      setStep('reset');
    }
  }, [isRecoverySession]);

  const handleRequestReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const parsed = emailOnlySchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please enter a valid email address.');
      return;
    }

    if (!isConfigured) {
      setStep('sent');
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(parsed.data.email);
      setStep('sent');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ||
          'Passwords must match and be at least 8 characters long.',
      );
      return;
    }

    if (!isConfigured) {
      setSuccessMessage(
        'Password format validated locally. Live password updates activate once Supabase is configured and a recovery link is opened.',
      );
      return;
    }

    if (!session) {
      setError('Open the password reset link sent to your email before setting a new password.');
      return;
    }

    setLoading(true);
    try {
      await updateAccountPassword(parsed.data.password);
      clearRecoverySession();
      setSuccessMessage('Password updated. You can now sign in with your new password.');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell backTo="/auth/signin" backLabel="Return to sign in">
      <div className="w-full max-w-md p-gutter-md sm:p-gutter-xl rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-gutter-lg">
        <Tabs
          variant="segmented"
          activeId={step}
          onChange={(id) => {
            setError(null);
            setSuccessMessage(null);
            setStep(id as RecoveryStep);
          }}
          className="w-full grid grid-cols-3"
          items={[
            { id: 'forgot', label: 'Forgot' },
            { id: 'sent', label: 'Link sent' },
            { id: 'reset', label: 'New password' },
          ]}
        />

        {step === 'forgot' && (
          <section className="flex flex-col gap-gutter-md">
            <h1 className="font-headline text-headline-md">Forgot password</h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Enter the email linked to your TechTotsGen account and we will send a secure reset link.
            </p>

            <form onSubmit={handleRequestReset} className="flex flex-col gap-gutter-md" noValidate>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">Email address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="maya.lin@techtotsgen.org"
                  className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-base md:text-body-md focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary"
                />
              </label>

              {error && <ErrorBanner message={error} />}

              <Button type="submit" variant="primary" disabled={loading} className="w-full">
                {loading ? 'Sending link...' : 'Send reset link'}
              </Button>
            </form>
          </section>
        )}

        {step === 'sent' && (
          <section className="flex flex-col gap-gutter-md">
            <div className="w-12 h-12 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high flex items-center justify-center text-light-primary dark:text-dark-primary">
              <MaterialIcon name="forward_to_inbox" size="xl" />
            </div>
            <h1 className="font-headline text-headline-md">Reset link sent</h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              If an account exists for {email || 'that email'}, a password reset link will arrive shortly. Links expire
              after 30 minutes.
            </p>
            <div className="flex flex-col gap-gutter-sm">
              <Button variant="primary" className="w-full" onClick={() => setStep('reset')}>
                Enter new password
              </Button>
              <Button variant="secondary" className="w-full" onClick={() => setStep('forgot')}>
                Try another email
              </Button>
            </div>
          </section>
        )}

        {step === 'reset' && (
          <section className="flex flex-col gap-gutter-md">
            <h1 className="font-headline text-headline-md">Create new password</h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Choose a strong password you have not used on TechTotsGen before.
            </p>

            <form onSubmit={handleUpdatePassword} className="flex flex-col gap-gutter-md" noValidate>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">New password</span>
                <div className="relative flex items-center">
                  <input
                    type={showPass1 ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full min-w-0 min-h-[44px] md:min-h-[40px] pl-gutter-md pr-10 py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-base md:text-body-md focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass1((p) => !p)}
                    aria-label="Toggle new password visibility"
                    className="absolute right-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                  >
                    <MaterialIcon name={showPass1 ? 'visibility_off' : 'visibility'} size="md" />
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">Confirm new password</span>
                <div className="relative flex items-center">
                  <input
                    type={showPass2 ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full min-w-0 min-h-[44px] md:min-h-[40px] pl-gutter-md pr-10 py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-base md:text-body-md focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass2((p) => !p)}
                    aria-label="Toggle confirm password visibility"
                    className="absolute right-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                  >
                    <MaterialIcon name={showPass2 ? 'visibility_off' : 'visibility'} size="md" />
                  </button>
                </div>
              </label>

              {error && <ErrorBanner message={error} />}
              {successMessage && <SuccessBanner title="Password updated" message={successMessage} />}

              {successMessage && isConfigured ? (
                <Button variant="primary" className="w-full" onClick={() => navigate('/home')}>
                  Continue to TechTotsGen
                </Button>
              ) : (
                <Button type="submit" variant="primary" disabled={loading} className="w-full">
                  {loading ? 'Updating password...' : 'Update password'}
                </Button>
              )}

              <Link
                to="/auth/signin"
                className="text-center font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
              >
                Back to sign in
              </Link>
            </form>
          </section>
        )}
      </div>
    </AuthShell>
  );
}
