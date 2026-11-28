'use client';

import Link from 'next/link';
import AppReadySignal from '@/components/AppReadySignal';
import { buildLoginUrl } from '@/lib/auth/requireLogin';

// Profile gating (2026-11-29, owner rule): a logged-out guest who opens
// ANY profile page — /u/[username], /profile, followers/following lists —
// sees this screen, NOT the profile content. No bio, no counts, no avatar
// header and no user details are rendered for guests anywhere on the
// route; the server page for /u/[username] checks the session cookie
// BEFORE fetching any profile data, and this card is the only thing a
// guest ever receives. The button carries ?next=<this page> (validated by
// buildLoginUrl / isSafeNext) so an email-OTP sign-in returns here.
//
// The card mounts its own AppReadySignal as well as the one in the root
// layout: on a full load (WebView deep link) the layout signal fires on
// mount, and on a client-side navigation (feed tap, long-press "open in
// new tab" is a full load) the layout does NOT remount, so this instance
// re-asserts data-frianzo-ready="1" when the card itself mounts and the
// native splash clears in under a second either way.
export default function LoginRequiredCard({
  next,
  title = 'Login Required',
  message = 'Log in to see this profile. Profiles on Frianzo are only visible to signed-in members.',
}: {
  next: string;
  title?: string;
  message?: string;
}) {
  const loginHref = buildLoginUrl(next);

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <AppReadySignal />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Frianzo" className="h-16 w-16 object-contain" />
      <h1 className="text-xl font-bold text-slate-900">{title}</h1>
      <p className="max-w-sm text-sm text-slate-500">{message}</p>
      <Link
        href={loginHref}
        className="mt-2 rounded-full bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
      >
        Log in / Sign up
      </Link>
      <Link href="/" className="text-sm font-medium text-blue-600 hover:underline">
        Browse the feed without an account
      </Link>
    </div>
  );
}
