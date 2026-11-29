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
// (2026-11-29, owner order: no logo image and no "browse the feed
// without an account" link on this card — it starts with the title.)
//
// Card spec (owner, 2026-11-29 14:39): NO icon anywhere in the card (no
// logo, no lock/user icon, no image), the "Login Required" message, a
// professional look, and EXACTLY ONE button at the bottom labelled
// "Login". The same design is used everywhere the card appears — the
// Like/Comment/Share overlay, /profile, other profiles, and the
// followers/following lists. The X / backdrop / Escape dismissal lives in
// LoginGateOverlay (the overlay wrapper), not in this card, and is kept.
export default function LoginRequiredCard({
  next,
  title = 'Login Required',
  message = 'Log in to see this profile. Profiles on Frianzo are only visible to signed-in members.',
  variant = 'page',
}: {
  next: string;
  title?: string;
  message?: string;
  // 'page': full-page use (profile routes) — vertically centred on the page.
  // 'dialog': inside the LoginGateOverlay modal — compact, no min-height.
  variant?: 'page' | 'dialog';
}) {
  const loginHref = buildLoginUrl(next);

  return (
    <div
      className={
        variant === 'dialog'
          ? 'mx-auto flex w-full max-w-md flex-col items-center px-6 pb-7 pt-8 text-center'
          : 'mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center px-6 py-16 text-center'
      }
    >
      <AppReadySignal />
      <h1 className="text-xl font-bold text-slate-900 dark:text-white">{title}</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">{message}</p>
      <Link
        href={loginHref}
        className="mt-6 block w-full rounded-full bg-blue-600 px-6 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700"
      >
        Login
      </Link>
    </div>
  );
}
