import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, MaterialIcon } from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { AuthShell } from '../components/AuthShell';

/**
 * Where Supabase sends the browser back after Google hands the user over.
 * supabase-js has already turned the returned credentials into a session
 * (`detectSessionInUrl`), so this screen only decides what to show: the signed
 * in app, a spinner while the session loads, or the reason the round trip
 * failed. Supabase reports failures as `error` / `error_description` in the URL
 * hash, which would otherwise be lost when the guest guard bounced the visitor
 * back to sign-in with no explanation.
 */
function readOAuthError(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const search = new URLSearchParams(window.location.search);
  const code =
    hash.get('error') ||
    hash.get('error_code') ||
    search.get('error') ||
    search.get('error_code');
  const description = hash.get('error_description') || search.get('error_description');
  if (!code && !description) return null;

  const raw = (description || code || '').replace(/\+/g, ' ');
  const lower = raw.toLowerCase();
  if (lower.includes('redirect')) {
    return `Google sent you back to an address this app is not allowed to use yet. Add ${window.location.origin}/auth/callback to the Redirect URLs in Supabase → Authentication → URL Configuration, then try again.`;
  }
  return raw;
}

export function AuthCallbackPage() {
  const { isLoading, user, isConfigured } = useAuth();
  const navigate = useNavigate();
  const [oauthError] = useState(readOAuthError);

  useEffect(() => {
    if (oauthError || !user) return;
    // Drop the returned credentials from the address bar before moving on.
    window.history.replaceState(null, '', window.location.pathname);
    navigate('/home', { replace: true });
  }, [oauthError, user, navigate]);

  const message = oauthError
    ? oauthError
    : !isConfigured
      ? 'Supabase is not configured yet, so Google sign-in cannot finish.'
      : !isLoading && !user
        ? 'We could not complete Google sign-in. Please try again.'
        : null;

  return (
    <AuthShell showBack={false}>
      <div className="glass-panel w-full max-w-md rounded-[28px] p-6 sm:p-8 flex flex-col items-center text-center gap-4">
        <MaterialIcon name={message ? 'error' : 'progress_activity'} size="lg" />
        <h1 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
          {message ? 'Google sign-in did not finish' : 'Signing you in…'}
        </h1>
        {message ? (
          <>
            <p
              role="alert"
              className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              {message}
            </p>
            <Link to="/auth/signin" className="w-full">
              <Button variant="primary" className="w-full min-h-[48px] rounded-full">
                Back to sign in
              </Button>
            </Link>
          </>
        ) : (
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            One moment while we open your account.
          </p>
        )}
      </div>
    </AuthShell>
  );
}
