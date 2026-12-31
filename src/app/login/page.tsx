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

// Inline 160px WebP copy of public/logo.png (7.3 KB, shown at 80px).
// The original file is 1024x1024 / 481 KB with max-age=0 cache headers,
// so on slow internet the login logo downloaded late, painted slowly,
// or stayed invisible. Inlining means no separate download at all:
// the logo renders with the page itself and can never go missing.
// Same artwork, just sized for its display slot (2x for retina).
const LOGO_DATA_URI =
  'data:image/webp;base64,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';

function FrianzoLogo() {
  return (
    <div className="flex flex-col items-center">
      {/* Temporary New Year 2027 celebration (owner approved 2027-01-01).
          Decorations are absolute and pointer-events-none, logo/title sizes
          are unchanged, so the login layout does not shift or break.
          Manual switch only: remove this block when the owner says so.
          No "Hi" text: the character only raises/waves a hand. */}
      <style>{`
        .login-ny-arm{transform-box:fill-box;transform-origin:bottom left;animation:login-ny-wave .8s ease-in-out 5}
        .login-ny-bob{animation:login-ny-bob 1s ease-in-out 4}
        .login-ny-dot{animation:login-ny-dot 1s ease-in-out 4}
        @keyframes login-ny-wave{0%,100%{transform:rotate(0deg)}50%{transform:rotate(-28deg)}}
        @keyframes login-ny-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
        @keyframes login-ny-dot{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(1.6)}}
        @media (prefers-reduced-motion:reduce){.login-ny-arm,.login-ny-bob,.login-ny-dot{animation:none}}
      `}</style>
      <div className="relative" role="img" aria-label="Frianzo Happy New Year 2027">
        {/* Fireworks */}
        <svg aria-hidden="true" viewBox="0 0 24 24" className="login-ny-dot pointer-events-none absolute -left-12 top-1 h-7 w-7 text-amber-400">
          <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" />
          </g>
          <circle cx="12" cy="12" r="1.6" fill="#ec4899" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="login-ny-dot pointer-events-none absolute -right-12 top-4 h-6 w-6 text-pink-500">
          <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" />
          </g>
          <circle cx="12" cy="12" r="1.6" fill="#10b981" />
        </svg>
        {/* Confetti */}
        <span aria-hidden="true" className="login-ny-dot pointer-events-none absolute -left-7 top-12 h-1.5 w-1.5 rounded-full bg-pink-500" />
        <span aria-hidden="true" className="login-ny-dot pointer-events-none absolute -right-8 top-14 h-1.5 w-1.5 rounded-full bg-amber-400" />
        <span aria-hidden="true" className="login-ny-dot pointer-events-none absolute -left-9 bottom-3 h-1.5 w-1.5 rounded-full bg-emerald-400" />
        <span aria-hidden="true" className="login-ny-dot pointer-events-none absolute -right-6 bottom-6 h-1.5 w-1.5 rounded-full bg-blue-500" />
        {/* Cute boy character, yellow party hat, blue shirt, sitting on the logo */}
        <span aria-hidden="true" className="login-ny-bob pointer-events-none absolute -top-7 left-1 block h-9 w-9">
          <svg aria-hidden="true" viewBox="0 0 24 24" width={36} height={36} className="block h-9 w-9">
            <path d="M12 1 L15 7 L9 7 Z" fill="#f59e0b" />
            <circle cx="12" cy="1.6" r="1.4" fill="#ec4899" />
            <circle cx="12" cy="11" r="5" fill="#fde68a" />
            <circle cx="10.2" cy="10.6" r="0.8" fill="#1e293b" />
            <circle cx="13.8" cy="10.6" r="0.8" fill="#1e293b" />
            <path d="M10 13.2 Q12 14.8 14 13.2" stroke="#1e293b" strokeWidth="0.9" fill="none" strokeLinecap="round" />
            <circle cx="8.6" cy="12.4" r="1" fill="#fda4af" opacity="0.8" />
            <circle cx="15.4" cy="12.4" r="1" fill="#fda4af" opacity="0.8" />
            <path d="M8 21 Q8 16 12 16 Q16 16 16 21 Z" fill="#2563eb" />
            <g className="login-ny-arm">
              <path d="M15.5 17.5 L20 13" stroke="#fde68a" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="20.4" cy="12.6" r="1.5" fill="#fde68a" />
            </g>
            <path d="M8.5 17.5 L5 20" stroke="#fde68a" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO_DATA_URI} alt="" width={80} height={80} className="h-20 w-20 object-contain" />
      </div>
      <h1 className="relative mt-4 text-3xl font-bold tracking-tight text-slate-900">
        Frianzo
        <span aria-hidden="true" className="absolute -right-9 top-0 text-xs font-extrabold tracking-tight">
          <span className="text-amber-500">2</span>
          <span className="text-blue-500">0</span>
          <span className="text-pink-500">2</span>
          <span className="text-emerald-500">7</span>
        </span>
      </h1>
      <p className="mt-1 text-base font-semibold text-slate-700">Your World Awaits</p>
      <p className="mt-1 text-center text-sm text-slate-500">Connect with friends and communities worldwide.</p>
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
    <div className="flex min-h-screen flex-col items-center justify-start bg-slate-50 px-6 pb-10 pt-16">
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
  // Keep the static shell (logo visible, never a blank page) when the
  // server has confirmed the login and the redirect above is taking
  // the user home. A merely cached user
  // (isAuthenticated before `verified`) falls through to the form
  // instead: returning null for it left this page blank for as long as
  // the server check was slow, and forever when the check failed.
  if (verified && isAuthenticated && !isSwitching) {
    return <LoginStatic />;
  }
  // Suspended sign-in (Google redirect or email-OTP answer): the whole
  // login form is replaced by the SuspendedScreen. Any other error
  // keeps the existing "Login failed. Please try again." banner below.
  if (isSuspended || suspendedLogin) {
    return <SuspendedScreen />;
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-start bg-slate-50 px-6 pb-10 pt-16">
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
