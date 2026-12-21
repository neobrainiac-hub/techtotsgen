import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button,
  ErrorBanner,
  MaterialIcon,
  SuccessBanner,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  formatAuthError,
  isPasskeySupported,
  signInSchema,
  signInWithPasskey,
  signInWithPassword,
} from '../../../services/authService';
import { AuthShell } from '../components/AuthShell';

export function SignInPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isConfigured, refreshProfile } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [passkeyBusy, setPasskeyBusy] = useState(false);

  const rawNext = searchParams.get('next');
  const safeNext = rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/home';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setSuccessMessage(null);

    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please enter a valid email and password.');
      return;
    }

    if (!isConfigured) {
      setInfoMessage(
        'Credentials validated locally. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to sign in against Supabase Auth.',
      );
      return;
    }

    setSubmitting(true);
    try {
      await signInWithPassword(parsed.data.email, parsed.data.password);
      await refreshProfile();
      setSuccessMessage('Signed in. Redirecting to your TechTotsGen workspace...');
      navigate(safeNext, { replace: true });
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasskeySignIn = async () => {
    setError(null);
    setInfoMessage(null);
    setSuccessMessage(null);

    if (!isConfigured) {
      setInfoMessage(
        'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to sign in with a passkey.',
      );
      return;
    }

    if (!isPasskeySupported()) {
      setError('This browser does not support passkeys. Use email and password instead.');
      return;
    }

    setPasskeyBusy(true);
    try {
      await signInWithPasskey();
      await refreshProfile();
      setSuccessMessage('Signed in with your passkey. Redirecting to your workspace...');
      navigate(safeNext, { replace: true });
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setPasskeyBusy(false);
    }
  };

  return (
    <AuthShell backTo="/" backLabel="Back to welcome">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low shadow-md">
        {/* Left Welcome Brand Panel */}
        <div className="lg:col-span-5 p-gutter-md sm:p-gutter-xl bg-light-surface-container-low dark:bg-dark-surface-container border-b lg:border-b-0 lg:border-r border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-gutter-lg sm:gap-gutter-xl">
          <div className="flex flex-col gap-gutter-md">
            <img
              src="/assets/aistudio/screen_8b224fba.jpeg"
              alt="TechTots official logo"
              className="w-14 h-14 object-contain rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface p-1 shadow-xs"
            />
            <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Welcome back
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Sparking Curiosity, Building the Future. Sign in to resume your courses, community chats, live classrooms,
              and projects.
            </p>
          </div>

          <div className="flex flex-col gap-gutter-xs pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              New to TechTotsGen?
            </span>
            <Link
              to="/auth/signup"
              className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline inline-flex items-center gap-1"
            >
              <span>Create a free account</span>
              <MaterialIcon name="arrow_forward" size="md" />
            </Link>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-7 p-gutter-md sm:p-gutter-xl flex flex-col gap-gutter-lg bg-light-surface dark:bg-dark-surface">
          <div className="flex flex-col gap-1">
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Sign in to your account
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Enter your email and password below.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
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
                placeholder="maya.lin@techtotsgen.org"
                className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 border border-light-outline-variant dark:border-dark-outline-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary text-base md:text-body-md"
              />
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="signin-password"
                  className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                >
                  Password
                </label>
                <Link
                  to="/auth/recovery"
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative flex items-center">
                <input
                  id="signin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full min-w-0 min-h-[44px] md:min-h-[40px] pl-gutter-md pr-10 py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 border border-light-outline-variant dark:border-dark-outline-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary text-base md:text-body-md"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle password visibility"
                  className="absolute right-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                >
                  <MaterialIcon name={showPassword ? 'visibility_off' : 'visibility'} size="md" />
                </button>
              </div>
            </div>

            {error && <ErrorBanner title="Sign in failed" message={error} />}
            {successMessage && <SuccessBanner title="Welcome back" message={successMessage} />}
            {infoMessage && (
              <div
                role="status"
                className="p-gutter-sm px-gutter-md rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                {infoMessage}
              </div>
            )}

            <Button type="submit" variant="primary" disabled={submitting} className="w-full">
              {submitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <div className="flex items-center gap-gutter-md">
            <div className="h-px flex-1 bg-light-outline-variant dark:bg-dark-outline-variant" />
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              or continue with
            </span>
            <div className="h-px flex-1 bg-light-outline-variant dark:bg-dark-outline-variant" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <Button
              type="button"
              variant="secondary"
              disabled={passkeyBusy || submitting}
              onClick={() => void handlePasskeySignIn()}
              className="w-full bg-light-surface-container-high dark:bg-dark-surface-container-high"
            >
              <MaterialIcon name="passkey" size="md" />
              <span>{passkeyBusy ? 'Waiting for passkey...' : 'Passkey'}</span>
            </Button>

            <Link
              to="/auth/verify?mode=otp"
              className="inline-flex items-center justify-center gap-gutter-sm min-h-[40px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-bright transition-colors whitespace-nowrap"
            >
              <MaterialIcon name="pin" size="md" />
              <span>One-time code</span>
            </Link>
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
