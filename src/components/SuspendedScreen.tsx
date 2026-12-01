'use client';

import { useState } from 'react';
import AppReadySignal from '@/components/AppReadySignal';
import { logoutRequest } from '@/lib/api/authApi';

// Full-screen "Account Suspended" screen (2026-12-01): the account the
// user is signed in with — or just tried to sign in with — has been
// suspended. There is no feed, no post button and no navigation behind
// this screen: a suspended account cannot use Frianzo until support
// reviews it.
//
// The reason line is generic on purpose: the backend stores no
// per-user suspension reason yet, so there is nothing specific to show.
// Contact Support uses the support address the app already uses
// everywhere else (About, Contact, Privacy, Terms):
// support@frianzo.online. No appeal form, no countdown and no
// temporary-suspension UI — those do not exist yet.
export default function SuspendedScreen() {
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError('');
    try {
      const result = await logoutRequest();
      if (result?.success) {
        // Same landing as the drawer logout: the guest feed, never
        // /login. Hard navigation for a clean slate.
        (window as any).FrianzoNative?.flushCookies?.();
        window.location.href = '/';
        return;
      }
      setLogoutError('Could not log out. Please try again.');
    } catch {
      setLogoutError('Could not log out. Please try again.');
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 py-16">
      <AppReadySignal />
      <div className="w-full max-w-sm text-center">
        <h1 className="text-xl font-bold text-slate-900">Account Suspended</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Your account was suspended for violating Frianzo Community Guidelines.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          If you think this is a mistake, contact our support team and we will review your account.
        </p>
        <a
          href="mailto:support@frianzo.online"
          className="mt-6 block w-full rounded-full bg-blue-600 px-6 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700"
        >
          Contact Support
        </a>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="mt-3 block w-full rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        >
          {loggingOut ? 'Logging out…' : 'Log Out'}
        </button>
        {logoutError && (
          <p className="mt-3 rounded-lg bg-red-50 px-4 py-2.5 text-center text-sm text-red-600">
            {logoutError}
          </p>
        )}
      </div>
    </div>
  );
}
