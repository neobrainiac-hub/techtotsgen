import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { LoadingSkeleton } from '../components/ui';
import { FocusedShell } from '../components/layout/FocusedShell';
import { useAuth } from '../contexts/AuthContext';

export function RequireAuth({
  children,
  requireCompletedOnboarding = false,
}: {
  children: ReactNode;
  requireCompletedOnboarding?: boolean;
}) {
  const { user, profile, isLoading, isConfigured } = useAuth();
  const location = useLocation();

  if (!isConfigured) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <FocusedShell backTo="/" backLabel="Public landing">
        <div className="max-w-lg w-full mx-auto">
          <LoadingSkeleton rows={3} />
        </div>
      </FocusedShell>
    );
  }

  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/auth/signin?next=${encodeURIComponent(next)}`} replace />;
  }

  if (requireCompletedOnboarding && profile && !profile.onboardingCompleted) {
    return <Navigate to="/onboarding/profile" replace />;
  }

  return <>{children}</>;
}

export function GuestOnlyRoute({ children }: { children: ReactNode }) {
  const { user, profile, isLoading, isConfigured, isRecoverySession } = useAuth();

  if (!isConfigured || isLoading || isRecoverySession) {
    return <>{children}</>;
  }

  if (user) {
    if (profile && !profile.onboardingCompleted) {
      return <Navigate to="/onboarding/profile" replace />;
    }
    return <Navigate to="/home" replace />;
  }

  return <>{children}</>;
}
