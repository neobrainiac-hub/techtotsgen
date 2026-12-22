import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button,
  ErrorBanner,
  Input,
  MaterialIcon,
  SuccessBanner,
  Tabs,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  emailOnlySchema,
  formatAuthError,
  otpSchema,
  resendVerificationEmail,
  sendEmailOtp,
  verifyEmailOtp,
} from '../../../services/authService';
import { AuthShell } from '../components/AuthShell';

type VerifyStage = 'email' | 'otp' | 'success';

export function VerifyAccountPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    isConfigured,
    user,
    profile,
    pendingVerificationEmail,
    setPendingVerificationEmail,
    refreshProfile,
  } = useAuth();

  const isLoginOtpMode = searchParams.get('mode') === 'otp';
  const [stage, setStage] = useState<VerifyStage>(isLoginOtpMode ? 'otp' : 'email');
  const [email, setEmail] = useState(pendingVerificationEmail || user?.email || '');
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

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

  const handleDigitChange = (index: number, value: string) => {
    const cleaned = value.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    if (cleaned && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setDigits(next);
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  const resetCodeEntry = () => {
    setDigits(['', '', '', '', '', '']);
    inputRefs.current[0]?.focus();
  };

  const handleSendOrResend = async () => {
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
      resetCodeEntry();
      setCooldown(30);
      return;
    }

    setSending(true);
    try {
      if (isLoginOtpMode) {
        await sendEmailOtp(parsed.data.email);
        setStatusMessage(`A 6-digit login code was sent to ${parsed.data.email}.`);
      } else {
        await resendVerificationEmail(parsed.data.email);
        setStatusMessage('A fresh verification email has been sent.');
      }
      setPendingVerificationEmail(parsed.data.email);
      resetCodeEntry();
      setCooldown(60);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSending(false);
    }
  };

  const handleVerifyCode = async () => {
    setError(null);
    setStatusMessage(null);
    const code = digits.join('');
    const parsed = otpSchema.safeParse({ email, code });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Enter all 6 digits.');
      return;
    }

    if (!isConfigured) {
      setStatusMessage(
        '6-digit code format validated locally. Live OTP verification requires Supabase environment credentials.',
      );
      return;
    }

    setVerifying(true);
    try {
      await verifyEmailOtp(parsed.data.email, parsed.data.code, isLoginOtpMode ? 'email' : 'signup');
      await refreshProfile();
      setStage('success');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setVerifying(false);
    }
  };

  const nextDestination = profile?.onboardingCompleted ? '/home' : '/onboarding/profile';

  return (
    <AuthShell backTo="/auth/signin" backLabel="Return to sign in">
      <div className="w-full max-w-md p-gutter-md sm:p-gutter-xl rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low shadow-md flex flex-col gap-gutter-lg">
        <Tabs
          variant="segmented"
          activeId={stage}
          onChange={(id) => {
            setError(null);
            setStatusMessage(null);
            setStage(id as VerifyStage);
          }}
          className="w-full grid grid-cols-3"
          items={[
            { id: 'email', label: 'Email link' },
            { id: 'otp', label: '6-digit OTP' },
            { id: 'success', label: 'Verified' },
          ]}
        />

        {stage === 'email' && (
          <section className="flex flex-col gap-gutter-md">
            <div className="w-12 h-12 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high flex items-center justify-center text-light-primary dark:text-dark-primary">
              <MaterialIcon name="mark_email_unread" size="xl" />
            </div>
            <h1 className="font-headline text-headline-md">Check your inbox</h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              We sent a verification link and 6-digit code{' '}
              {email ? (
                <>
                  to <span className="text-light-on-surface dark:text-dark-on-surface font-medium">{email}</span>
                </>
              ) : (
                'to your registered email address'
              )}
              .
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

            <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
              <Button variant="primary" className="w-full" onClick={() => setStage('otp')}>
                Enter 6-digit code instead
              </Button>
              <Button
                variant="secondary"
                className="w-full"
                disabled={sending || cooldown > 0}
                onClick={() => void handleSendOrResend()}
              >
                {cooldown > 0
                  ? `Resend available in ${cooldown}s`
                  : sending
                    ? 'Sending...'
                    : 'Resend verification email'}
              </Button>
            </div>
          </section>
        )}

        {stage === 'otp' && (
          <section className="flex flex-col gap-gutter-md">
            <div className="w-12 h-12 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high flex items-center justify-center text-light-primary dark:text-dark-primary">
              <MaterialIcon name="pin" size="xl" />
            </div>
            <h1 className="font-headline text-headline-md">
              {isLoginOtpMode ? 'Sign in with a 6-digit code' : 'Enter verification code'}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {isLoginOtpMode
                ? 'Request a one-time code to your email, then enter all 6 digits below.'
                : 'Enter the 6-digit code sent to your email to activate your account.'}
            </p>

            <div className="flex flex-col gap-gutter-xs">
              <Input
                type="email"
                label="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jordan.cole@techtotsgen.org"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={sending || cooldown > 0}
                  onClick={() => void handleSendOrResend()}
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline disabled:opacity-50 cursor-pointer"
                >
                  {cooldown > 0
                    ? `Resend in ${cooldown}s`
                    : sending
                      ? 'Sending...'
                      : isLoginOtpMode
                        ? 'Send 6-digit code'
                        : 'Resend code'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-1.5 sm:gap-gutter-sm">
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    inputRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(index, e)}
                  onPaste={handlePaste}
                  aria-label={`Digit ${index + 1}`}
                  className="w-full min-w-0 h-11 sm:h-12 text-center font-mono text-title-md sm:text-title-lg rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant focus:border-light-primary dark:focus:border-dark-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary tabular-nums"
                />
              ))}
            </div>

            {error && <ErrorBanner message={error} />}
            {statusMessage && (
              <span role="status" className="font-body text-body-sm text-light-success dark:text-dark-success">
                {statusMessage}
              </span>
            )}

            <Button
              variant="primary"
              className="w-full"
              disabled={verifying}
              onClick={() => void handleVerifyCode()}
            >
              {verifying ? 'Verifying...' : 'Verify code'}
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
                ? 'Verification status can be checked once you confirm your email or enter your 6-digit code.'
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
