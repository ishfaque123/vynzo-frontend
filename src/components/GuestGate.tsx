'use client';
import WholeImage from '@/components/WholeImage';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { buildLoginUrl } from '@/lib/auth/requireLogin';

// One shared "Log in to continue" empty state for every login-required
// page (messages, notifications, compose, settings, edit-profile, reel
// upload/camera, and the reels feed in phase 1). The Log in button
// carries ?next=<this page> so an email-OTP sign-in returns here.
export default function GuestGate({
  title = 'Log in to continue',
  message = 'Sign in to your Frianzo account to use this.',
  dark = false,
  showBrowseFeed = true,
}: {
  title?: string;
  message?: string;
  dark?: boolean;
  showBrowseFeed?: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const next = pathname
    ? pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : '')
    : '/';
  const loginHref = buildLoginUrl(next);

  return (
    <div
      className={`flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 py-16 text-center ${
        dark ? 'bg-black text-white' : 'text-slate-900'
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <WholeImage src="/logo.png" alt="Frianzo" className="h-16 w-16 object-contain" />
      <h1 className="text-xl font-bold">{title}</h1>
      <p className={`max-w-sm text-sm ${dark ? 'text-white/70' : 'text-slate-500'}`}>{message}</p>
      <Link
        href={loginHref}
        className="mt-2 rounded-full bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
      >
        Log in
      </Link>
      {showBrowseFeed && pathname !== '/' && (
        <Link
          href="/"
          className={`text-sm font-medium ${dark ? 'text-white/70 hover:text-white' : 'text-blue-600 hover:underline'}`}
        >
          Browse the feed without an account
        </Link>
      )}
    </div>
  );
}
