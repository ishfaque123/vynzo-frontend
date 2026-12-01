'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import SuspendedScreen from '@/components/SuspendedScreen';
import { requestEmailCode, verifyEmailCode } from '@/lib/api/authApi';
import { isSafeNext } from '@/lib/auth/requireLogin';
import { clearGuestFeedCache } from '@/lib/guestCache';

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.1 8 3l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.5 15.1 18.9 12 24 12c3.1 0 5.9 1.1 8 3l5.7-5.7C34.6 6.1 29.6 4 24 4c-7.7 0-14.4 4.4-17.7 10.7z" />
      <path fill="#4CAF50" d="M24 44c5.5 0 10.4-1.9 14.3-5.1l-6.6-5.6c-2 1.5-4.7 2.4-7.7 2.4-5.2 0-9.6-3.3-11.2-8l-6.6 5.1C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.2 4.2-11.3 4.2-5.2 0-9.6-3.3-11.2-8l6.6-5.6C41.5 36.1 44 30.5 44 24c0-1.3-.1-2.7-.4-3.5z" />
    </svg>
  );
}

function FrianzoLogo() {
  return (
    <div className="flex flex-col items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Frianzo" className="h-20 w-20 object-contain" />
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">Frianzo</h1>
      <p className="mt-1 text-sm text-slate-500">Share your moments with friends</p>
    </div>
  );
}

// Static (non-interactive) login shell. It is rendered server-side — as the
// <Suspense> fallback and while the auth check runs — so a logged-out
// visitor or a crawler that never runs JavaScript still sees the login
// form text (logo, "Continue with Google", "OR", email field, "Continue
// with Email", Terms/Privacy) instead of a blank page. The real,
// interactive form replaces it as soon as the client hydrates; in the
// Android app the native loading overlay covers this stage, exactly as
// the blank render was covered before. It has no buttons or links of its
// own (except Terms/Privacy/About), so nothing here can be tapped dead.
function LoginStatic() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6">
      <div className="w-full max-w-sm">
        <FrianzoLogo />
        <p className="mt-8 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm">
          <GoogleIcon />
          Continue with Google
        </p>
        <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          <span>OR</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>
        <div className="space-y-3">
          <p className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-400">
            Enter your email
          </p>
          <p className="w-full rounded-xl bg-slate-900 px-6 py-3 text-center text-sm font-semibold text-white">
            Continue with Email
          </p>
        </div>
        <p className="mt-6 text-center text-xs leading-relaxed text-slate-400">
          By continuing, you agree to Frianzo&apos;s{' '}
          <a href="/terms" className="font-medium text-blue-600 hover:underline">Terms of Service</a>{' '}
          and acknowledge that you have read our{' '}
          <a href="/privacy" className="font-medium text-blue-600 hover:underline">Privacy Policy</a>.
        </p>
        <div className="mt-8 flex justify-center gap-4 text-xs text-slate-400">
          <a href="/about" className="hover:underline">About</a>
          <span>·</span>
          <a href="/privacy" className="hover:underline">Privacy</a>
          <span>·</span>
          <a href="/terms" className="hover:underline">Terms</a>
        </div>
      </div>
    </div>
  );
}

// No web loading screen here, on purpose: during the auth check the web
// page renders nothing of its own. In the app the native 6-dots overlay
// covers this stage until useAuth signals auth is done, so the user sees
// only the original 6-dots loading and never a second Loading... screen.
// (In a plain browser there is no native overlay, so this stage is blank
// until the auth check finishes — see the report for that caveat.)

function LoginForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isAuthenticated, loading, verified } = useAuth();
  const isSwitching = searchParams.get('switch') === '1';
  const hasError = searchParams.get('error') === 'google_auth_failed';
  // Suspended Google login (2026-12-01): the backend redirects a
  // suspended Google sign-in here with ?error=account_suspended. That
  // is a full-screen state, not a red banner — the user sees the
  // SuspendedScreen instead of "Login failed. Please try again."
  const isSuspended = searchParams.get('error') === 'account_suspended';
  // Return-to (2026-11-29): a guest redirected here from a gated action
  // arrives with ?next=<the page they were on>. Only same-site paths
  // are honoured; anything else (including /login itself) falls back
  // to the home feed. This covers the email-OTP flow only: Google
  // sign-in leaves the site for /api/auth/google/start and the backend
  // does not echo a return URL back after OAuth yet, so a Google
  // sign-in still lands on the home feed (backend change needed).
  const nextParam = searchParams.get('next');
  const returnTo = isSafeNext(nextParam) ? nextParam : '/';
  const API_URL = process.env.NEXT_PUBLIC_API_URL;

  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeStep, setCodeStep] = useState(false);
  const [busy, setBusy] = useState(false);
  // Google double-click fix (2026-11-01): the Google button had no busy
  // state at all, unlike the email buttons above. First click locks it;
  // the lock auto-releases after 8s because the Android app gives the web
  // page no cancel signal (a cancelled native picker leaves this page
  // mounted). The app-side single-flight guard is the authoritative lock
  // for the whole native flow; this is belt-and-braces for the web button.
  const [googleBusy, setGoogleBusy] = useState(false);
  const googleBusyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [emailMessage, setEmailMessage] = useState('');
  // Suspended email-OTP login (2026-12-01): the verify-code call can
  // also answer ACCOUNT_SUSPENDED for a suspended account. Same
  // full-screen state as the ?error=account_suspended redirect.
  const [suspendedLogin, setSuspendedLogin] = useState(false);
  const [country, setCountry] = useState('your country');

  useEffect(() => {
    let cancelled = false;

    fetch('/api/location/country', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        // The API returns a 2-letter ISO code (or null). Validate before use:
        // display names or placeholder text used to reach Intl.DisplayNames
        // here and throw, leaving "your country" stuck on the page.
        const raw = data?.country;
        const code = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
        if (!/^[A-Z]{2}$/.test(code)) return;
        const specialNames: Record<string, string> = {
          US: 'the United States',
          GB: 'the United Kingdom',
        };
        try {
          const displayName = specialNames[code] ?? new Intl.DisplayNames(['en'], { type: 'region' }).of(code);
          if (displayName) setCountry(displayName);
        } catch {
          // Keep the generic fallback if the code can't be resolved.
        }
      })
      .catch(() => {
        // Keep the generic fallback if country detection is unavailable.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const loginUrl = API_URL + '/api/auth/google/start' + (isSwitching ? '?switch=1' : '');

  useEffect(() => {
    return () => {
      if (googleBusyTimer.current) clearTimeout(googleBusyTimer.current);
    };
  }, []);

  function handleGoogleClick(e: React.MouseEvent) {
    if (googleBusy) {
      e.preventDefault();
      return;
    }
    setGoogleBusy(true);
    if (googleBusyTimer.current) clearTimeout(googleBusyTimer.current);
    // Auto-release: on the web the click navigates away immediately, so
    // this only matters in the app, where a cancelled picker leaves this
    // page mounted with no cancel signal. The app guard covers the flow
    // itself; this timer only guarantees the button never stays dead.
    googleBusyTimer.current = setTimeout(() => setGoogleBusy(false), 8000);
  }

  useEffect(() => {
    // `verified` is only ever set after /api/auth/me has answered in
    // this session (see useAuth), so this redirect fires solely for a
    // server-confirmed login — never for a merely cached user, which
    // is what used to bounce users back to / into the feed <-> login
    // loop behind the blank-blue-screen bug. refresh() first clears the
    // client router cache: a ?next= destination visited as a guest
    // within the last 5 minutes (next.config staleTimes.dynamic) would
    // otherwise be served from its cached guest payload — a flash of
    // Login Required on a profile the user just signed in to see.
    if (!loading && verified && isAuthenticated && !isSwitching) {
      router.refresh();
      router.push(returnTo);
    }
  }, [loading, verified, isAuthenticated, isSwitching, router, returnTo]);

  async function handleSendCode() {
    const value = email.trim().toLowerCase();
    if (!value || !value.includes('@')) {
      setEmailMessage('Enter a valid email address.');
      return;
    }

    setBusy(true);
    setEmailMessage('');
    try {
      const result = await requestEmailCode(value);
      if (result.success) {
        setCodeStep(true);
        setEmailMessage('Verification code sent to your email.');
      } else {
        setEmailMessage(result.error?.message || 'Could not send the verification code.');
      }
    } catch {
      setEmailMessage('Could not send the verification code. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyCode() {
    const value = email.trim().toLowerCase();
    const enteredCode = code.trim();
    if (!/^\d{6}$/.test(enteredCode)) {
      setEmailMessage('Enter the 6-digit verification code.');
      return;
    }

    setBusy(true);
    setEmailMessage('');
    try {
      const result = await verifyEmailCode(value, enteredCode);
      if (result.success) {
        // The guest's stored feed must not survive into the signed-in
        // session: evict it before navigating back (HomeClient's
        // identity-change reset is the second line of defence).
        await clearGuestFeedCache();
        // refresh() clears the client router cache BEFORE the push, so a
        // ?next= destination visited as a guest (e.g. /u/alex, cached
        // as its Login Required payload) is re-fetched from the server
        // with the fresh session cookie instead of flashing the card.
        // verifyEmailCode already broadcast 'frianzo-account-switched',
        // so Shell and every other mounted useAuth instance are
        // reloading the confirmed user in parallel.
        router.refresh();
        router.push(result.data?.isNewUser ? '/profile-setup' : returnTo);
        return;
      }
      if (result.error?.code === 'ACCOUNT_SUSPENDED') {
        setSuspendedLogin(true);
        return;
      }
      setEmailMessage(result.error?.message || 'Invalid verification code.');
    } catch {
      setEmailMessage('Verification failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <LoginStatic />;
  }
  // Render nothing only when the server has confirmed the login and
  // the redirect above is taking the user home. A merely cached user
  // (isAuthenticated before `verified`) falls through to the form
  // instead: returning null for it left this page blank for as long as
  // the server check was slow, and forever when the check failed.
  if (verified && isAuthenticated && !isSwitching) {
    return null;
  }
  // Suspended sign-in (Google redirect or email-OTP answer): the whole
  // login form is replaced by the SuspendedScreen. Any other error
  // keeps the existing "Login failed. Please try again." banner below.
  if (isSuspended || suspendedLogin) {
    return <SuspendedScreen />;
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6">
      <div className="w-full max-w-sm">
        <FrianzoLogo />

        {hasError && (
          <p className="mt-6 rounded-lg bg-red-50 px-4 py-2.5 text-center text-sm text-red-600">
            Login failed. Please try again.
          </p>
        )}
        {isSwitching && (
          <p className="mt-6 rounded-lg bg-slate-100 px-4 py-2.5 text-center text-sm text-slate-600">
            Choose a different Google account to continue.
          </p>
        )}

        <a
          href={loginUrl}
          onClick={handleGoogleClick}
          aria-disabled={googleBusy}
          className={`mt-8 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:shadow ${googleBusy ? 'pointer-events-none opacity-60' : ''}`}
        >
          <GoogleIcon />
          {googleBusy ? 'Signing in…' : 'Continue with Google'}
        </a>

        <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          <span>OR</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <div className="space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            autoComplete="email"
            disabled={busy || codeStep}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-slate-400 disabled:bg-slate-100"
          />

          {!codeStep ? (
            <button
              type="button"
              onClick={handleSendCode}
              disabled={busy}
              className="w-full rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? 'Sending...' : 'Continue with Email'}
            </button>
          ) : (
            <>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit verification code"
                autoComplete="one-time-code"
                disabled={busy}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-lg tracking-[0.35em] text-slate-700 outline-none focus:border-slate-400 disabled:bg-slate-100"
              />
              <button
                type="button"
                onClick={handleVerifyCode}
                disabled={busy || code.length !== 6}
                className="w-full rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy ? 'Verifying...' : 'Verify & Continue'}
              </button>
              <button
                type="button"
                onClick={() => { setCodeStep(false); setCode(''); setEmailMessage(''); }}
                disabled={busy}
                className="w-full text-sm text-slate-500 hover:underline disabled:opacity-50"
              >
                Change email
              </button>
            </>
          )}

          {emailMessage && (
            <p className="rounded-lg bg-slate-100 px-4 py-2.5 text-center text-sm text-slate-600">
              {emailMessage}
            </p>
          )}
        </div>

        <p className="mt-6 text-center text-xs leading-relaxed text-slate-400">
          By continuing with an account located in <span className="font-medium text-blue-600">{country}</span>, you agree to Frianzo&apos;s{' '}
          <a href="/terms" className="font-medium text-blue-600 hover:underline">Terms of Service</a>{' '}
          and acknowledge that you have read our{' '}
          <a href="/privacy" className="font-medium text-blue-600 hover:underline">Privacy Policy</a>.
        </p>

        <div className="mt-8 flex justify-center gap-4 text-xs text-slate-400">
          <a href="/about" className="hover:underline">About</a>
          <span>·</span>
          <a href="/privacy" className="hover:underline">Privacy</a>
          <span>·</span>
          <a href="/terms" className="hover:underline">Terms</a>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginStatic />}>
      <LoginForm />
    </Suspense>
  );
}
