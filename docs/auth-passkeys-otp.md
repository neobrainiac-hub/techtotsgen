# Passkeys and one-time codes

Both sign-in methods run entirely on Supabase Auth. The app code is wired to the
Supabase JS client (`src/services/authService.ts`); the switches below live in the
Supabase project and in the environment that runs the app.

## What the app calls

| UI | Service function | Supabase call |
| --- | --- | --- |
| Sign in → Passkey | `signInWithPasskey` | `auth.signInWithPasskey()` (WebAuthn `navigator.credentials.get`) |
| Settings → Security → Add passkey | `registerPasskey` | `auth.registerPasskey()` (WebAuthn `navigator.credentials.create`) |
| Settings → Security → passkey list | `listAccountPasskeys` | `auth.passkey.list()` |
| Settings → Security → Remove | `deleteAccountPasskey` | `auth.passkey.delete({ passkeyId })` |
| Sign in → One-time code → Send | `sendEmailOtp` | `auth.signInWithOtp({ shouldCreateUser: false })` |
| One-time code → Verify (sign-in mode) | `verifyEmailOtp(..., 'email')` | `auth.verifyOtp({ type: 'email' })` |
| Verify account → 6-digit OTP | `verifyEmailOtp(..., 'signup')` | `auth.verifyOtp({ type: 'signup' })` |
| Verify account → Resend | `resendVerificationEmail` | `auth.resend({ type: 'signup' })` |

## 1. Environment

The app reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` at dev-server start
(`src/lib/supabase.ts`). Without them every auth screen shows a "not configured"
notice instead of calling Supabase. Vite only exposes `VITE_`-prefixed variables
that exist when the dev server boots, so the values must be present in the
service's environment (not added to a running server).

`VITE_APP_URL` is the fallback origin used for email redirect links when
`window.location.origin` is unavailable.

## 2. Email templates must contain the 6-digit code

Supabase's default **Confirm signup** and **Magic Link** templates only include
`{{ .ConfirmationURL }}`. The one-time-code screens read a 6-digit token, so add
the token to both templates (Authentication → Emails):

```html
<h2>Your TechTotsGen code</h2>
<p>Enter this code in the app: <strong>{{ .Token }}</strong></p>
<p>Or follow this link: <a href="{{ .ConfirmationURL }}">Continue</a></p>
```

Without `{{ .Token }}` the email arrives with a link only, and entering a code
fails with "Token has expired or is invalid".

## 3. Redirect URLs

Add the app origin to Authentication → URL Configuration → Redirect URLs:

- `<app-origin>/auth/verify` — signup confirmation and code sign-in links
- `<app-origin>/auth/recovery` — password recovery links

In the Base44 sandbox the origin is the public preview host, which changes when
the sandbox is recreated; add the wildcard for the preview domain rather than a
single host.

## 4. Passkeys

Passkeys are opt-in per Supabase project:

1. Enable passkeys for the project (Authentication → Passkeys / Providers, marked
   experimental in current Supabase versions). The client surfaces the server's
   "Passkeys are not enabled" response as a readable message when this is off.
2. Passkeys are bound to the site's domain. Registering on one origin and signing
   in from another fails the WebAuthn check, so use a stable origin for real
   enrolment, and keep the sandbox preview origin in the project's allowed
   origins while developing.
3. WebAuthn needs a secure context. The UI reports passkeys as unsupported on
   plain `http://` origins other than `localhost` (`isPasskeySupported`), because
   the browser would reject the ceremony.

## 5. What cannot be automated in the sandbox

The preview browser has no authenticator, so the passkey ceremony itself must be
confirmed by hand on a device with a platform authenticator (Touch ID, Windows
Hello, a security key). Everything up to the browser prompt — support detection,
the Supabase challenge request, error mapping and the passkey list — is covered by
`tests/phase11-auth-passkey-otp.test.ts`.
