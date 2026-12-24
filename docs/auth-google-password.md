# Sign-in: Google and email + password

TechTotsGen offers two ways in, and nothing else:

| Where | Service function | Supabase Auth call |
| --- | --- | --- |
| Sign in → Continue with Google | `signInWithGoogle` | `auth.signInWithOAuth({ provider: 'google' })` |
| Sign in → email + password | `signInWithPassword` | `auth.signInWithPassword` |
| Sign up → email + password | `signUpWithEmail` | `auth.signUp` with an email redirect |
| Verify account → Resend verification email | `resendVerificationEmail` | `auth.resend({ type: 'signup' })` |

Passkeys and 6-digit one-time codes were removed from the app: no screen, service
function, route or test references them any more.

## 1. Enable the Google provider in Supabase

1. Google Cloud console → **APIs & Services → Credentials** → create an **OAuth client ID**
   of type *Web application*.
2. Add the authorised redirect URI
   `https://<project-ref>.supabase.co/auth/v1/callback`.
3. Supabase dashboard → **Authentication → Providers → Google**: paste the client ID and
   client secret, then enable the provider.
4. Supabase dashboard → **Authentication → URL Configuration**: set the **Site URL** to the
   real app address (never `http://localhost:3000` for a hosted build) and add the app's
   callback address to **Redirect URLs** — `https://your-app.example.com/auth/callback`,
   `http://localhost:3000/auth/callback` for local work, and
   `https://3000-*.imported.base44-preview.app/auth/callback` for the Base44 preview
   (wildcards are allowed). Supabase falls back to the **Site URL** whenever `redirectTo`
   is not on this list, which is why a missing entry lands the browser on `localhost`.

`signInWithGoogle` sends Supabase a `redirectTo` of `<app origin>/auth/callback`, where the
origin comes from `window.location.origin` (falling back to `VITE_APP_URL`), so the browser
always returns to the address the user actually started from. `/auth/callback`
(`AuthCallbackPage`) shows a spinner while supabase-js finishes the session, sends the user
on to `/home`, and otherwise explains what went wrong — including the case where Supabase
rejected the redirect address — instead of bouncing silently back to sign-in.

If the provider is switched off, Supabase answers `provider is not enabled` and
`formatAuthError` turns that into "Google sign-in is not enabled for this project yet…".

## 2. Email + password

`signUpWithEmail` sends a confirmation link back to `/auth/verify`. That screen explains
which address the link went to, and can resend it (with a cooldown) through
`resendVerificationEmail`. There is no code entry: the user opens the link.

Supabase dashboard → **Authentication → Email**: keep *Confirm email* on, and leave the
confirmation template as the default link. `VITE_APP_URL` (or the request origin) must be
allowed in **Redirect URLs** for the link to land on `/auth/verify`.

## 3. Local checks

`tests/phase11-auth-google-password.test.ts` stubs the Supabase client and asserts:

- `signInWithGoogle` calls `signInWithOAuth` with `provider: 'google'` and the
  `/auth/callback` redirect, and fails clearly when Supabase is not configured.
- Provider and rate-limit errors become plain-language messages.
- No source file still mentions passkeys, one-time codes, `signInWithOtp` or `verifyOtp`,
  and the sign-in screen offers "Continue with Google" with no 6-digit code entry.

The Google consent screen itself cannot be exercised in this sandbox, because the preview
has no Supabase project. Enable the provider as above and sign in once to confirm the round
trip.
