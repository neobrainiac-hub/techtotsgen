import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Button, Card, ErrorBanner, LoadingScreen } from '../components/ui';
import { FocusedShell } from '../components/layout/FocusedShell';
import { useAuth } from '../contexts/AuthContext';
import { isProductionEnvironment } from '../lib/supabase';
import type { UserProfile } from '../types/domain';

export type RequireAuthDecision =
  | 'unavailable'
  | 'loading'
  | 'redirect-signin'
  | 'auth-error'
  | 'redirect-onboarding'
  | 'allow';

export function resolveRequireAuthDecision(params: {
  isConfigured: boolean;
  isProduction: boolean;
  isLoading: boolean;
  hasUser: boolean;
  authError: string | null;
  profile: Pick<UserProfile, 'onboardingCompleted'> | null;
  requireCompletedOnboarding: boolean;
}): RequireAuthDecision {
  if (!params.isConfigured && params.isProduction) {
    return 'unavailable';
  }
  if (params.isLoading) {
    return 'loading';
  }
  if (!params.hasUser) {
    return params.authError ? 'auth-error' : 'redirect-signin';
  }
  if (params.authError || !params.profile) {
    return 'auth-error';
  }
  if (params.requireCompletedOnboarding && !params.profile.onboardingCompleted) {
    return 'redirect-onboarding';
  }
  return 'allow';
}

export type GuestRouteDecision =
  | 'unavailable'
  | 'loading'
  | 'allow'
  | 'auth-error'
  | 'redirect-onboarding'
  | 'redirect-home';

export type EntryDecision =
  | 'loading'
  | 'redirect-signin'
  | 'redirect-onboarding'
  | 'redirect-home';

/**
 * Where the app opens. A member with a saved session goes straight to Home
 * after the loading screen; only a guest sees sign-in.
 */
export function resolveEntryDecision(params: {
  isLoading: boolean;
  hasUser: boolean;
  profile: Pick<UserProfile, 'onboardingCompleted'> | null;
}): EntryDecision {
  if (params.isLoading) {
    return 'loading';
  }
  if (!params.hasUser) {
    return 'redirect-signin';
  }
  if (params.profile && !params.profile.onboardingCompleted) {
    return 'redirect-onboarding';
  }
  return 'redirect-home';
}

export function resolveGuestRouteDecision(params: {
  isConfigured: boolean;
  isProduction: boolean;
  isLoading: boolean;
  isRecoverySession: boolean;
  hasUser: boolean;
  authError: string | null;
  profile: Pick<UserProfile, 'onboardingCompleted'> | null;
}): GuestRouteDecision {
  if (!params.isConfigured) {
    return params.isProduction ? 'unavailable' : 'allow';
  }
  if (params.isLoading) {
    return 'loading';
  }
  if (params.isRecoverySession) {
    return 'allow';
  }
  if (!params.hasUser) {
    return 'allow';
  }
  if (params.authError || !params.profile) {
    return 'auth-error';
  }
  if (!params.profile.onboardingCompleted) {
    return 'redirect-onboarding';
  }
  return 'redirect-home';
}

function AuthUnavailableFallback() {
  return (
    <FocusedShell backTo="/auth/signin" backLabel="Sign in">
      <div className="max-w-lg w-full mx-auto">
        <Card surface="low" className="flex flex-col gap-gutter-md">
          <ErrorBanner
            title="Authentication unavailable"
            message="Protected workspace routes cannot open because Supabase environment configuration is missing in this production deployment."
          />
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Link to="/">
              <Button variant="primary">Go to sign in</Button>
            </Link>
          </div>
        </Card>
      </div>
    </FocusedShell>
  );
}

function AuthRecoveryFallback({
  message,
  hasUser,
  onRetry,
  onSignOut,
}: {
  message: string;
  hasUser: boolean;
  onRetry: () => void;
  onSignOut: () => void;
}) {
  return (
    <FocusedShell backTo="/auth/signin" backLabel="Sign in">
      <div className="max-w-lg w-full mx-auto">
        <Card surface="low" className="flex flex-col gap-gutter-md">
          <ErrorBanner
            title="Account session error"
            message={message}
            onRetry={onRetry}
          />
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Button type="button" variant="primary" onClick={onRetry}>
              Retry loading profile
            </Button>
            {hasUser ? (
              <Button type="button" variant="secondary" onClick={onSignOut}>
                Sign out
              </Button>
            ) : (
              <Link to="/auth/signin">
                <Button variant="secondary">Go to sign in</Button>
              </Link>
            )}
          </div>
        </Card>
      </div>
    </FocusedShell>
  );
}

export function RequireAuth({
  children,
  requireCompletedOnboarding = false,
}: {
  children: ReactNode;
  requireCompletedOnboarding?: boolean;
}) {
  const {
    user,
    profile,
    isLoading,
    isConfigured,
    authError,
    refreshProfile,
    signOut,
  } = useAuth();
  const location = useLocation();
  const isProduction = isProductionEnvironment();

  const decision = resolveRequireAuthDecision({
    isConfigured,
    isProduction,
    isLoading,
    hasUser: Boolean(user),
    authError,
    profile,
    requireCompletedOnboarding,
  });

  if (decision === 'allow') {
    return <>{children}</>;
  }

  if (decision === 'unavailable') {
    return <AuthUnavailableFallback />;
  }

  if (decision === 'loading') {
    return <LoadingScreen />;
  }

  if (decision === 'redirect-signin') {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/auth/signin?next=${encodeURIComponent(next)}`} replace />;
  }

  if (decision === 'auth-error') {
    return (
      <AuthRecoveryFallback
        message={
          authError ||
          'We signed you in, but your profile record could not be loaded. Please retry or sign out.'
        }
        hasUser={Boolean(user)}
        onRetry={() => {
          void refreshProfile();
        }}
        onSignOut={() => {
          void signOut();
        }}
      />
    );
  }

  return <Navigate to="/onboarding/profile" replace />;
}

export function GuestOnlyRoute({ children }: { children: ReactNode }) {
  const {
    user,
    profile,
    isLoading,
    isConfigured,
    isRecoverySession,
    authError,
    refreshProfile,
    signOut,
  } = useAuth();
  const isProduction = isProductionEnvironment();

  const decision = resolveGuestRouteDecision({
    isConfigured,
    isProduction,
    isLoading,
    isRecoverySession,
    hasUser: Boolean(user),
    authError,
    profile,
  });

  if (decision === 'loading') {
    return <LoadingScreen />;
  }

  if (decision === 'unavailable') {
    return <AuthUnavailableFallback />;
  }

  if (decision === 'auth-error') {
    return (
      <AuthRecoveryFallback
        message={
          authError ||
          'Your session is active, but we could not load your profile details.'
        }
        hasUser={Boolean(user)}
        onRetry={() => {
          void refreshProfile();
        }}
        onSignOut={() => {
          void signOut();
        }}
      />
    );
  }

  if (decision === 'redirect-onboarding') {
    return <Navigate to="/onboarding/profile" replace />;
  }

  if (decision === 'redirect-home') {
    return <Navigate to="/home" replace />;
  }

  return <>{children}</>;
}
