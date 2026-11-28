'use client';

import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

// Guest login redirect (2026-11-29, owner decision): a logged-out user who
// taps a login-required action (Like, Comment, Follow, Post, Reel upload,
// Save, Message, Report) is redirected to /login?next=<where they were>,
// NOT shown a modal. After an email-OTP sign-in, /login honours ?next=
// and sends them back to the same place. Google sign-in cannot carry the
// return URL yet (it leaves the site and the backend must echo it back
// after OAuth — a backend change, not built in this phase), so a Google
// sign-in lands on the home feed instead.

// Query params that must never survive into a return destination: they
// belong to the login flow itself, and carrying them back would loop the
// user into stale login state (or into /login again).
const STRIPPED_PARAMS = ['switch', 'error', 'next'];

/**
 * Clean a candidate return destination: keep pathname + search + hash,
 * drop any login-flow query params. Returns null when the value is not
 * usable as a return destination at all.
 */
export function sanitizeNext(value: string | null | undefined): string | null {
  if (!value) return null;
  let path = value;
  try {
    // Parse against a dummy origin so relative URLs parse reliably.
    const url = new URL(value, 'https://frianzo.online');
    for (const param of STRIPPED_PARAMS) url.searchParams.delete(param);
    path = url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
  return path;
}

/** Only same-origin relative paths are accepted as a return destination. */
export function isSafeNext(value: string | null | undefined): value is string {
  const clean = sanitizeNext(value);
  if (!clean) return false;
  // Same-origin relative path only: starts with "/" but never "//"
  // (a protocol-relative URL such as //evil.example.com would leave
  // the site), and never an absolute https:// URL.
  if (!clean.startsWith('/') || clean.startsWith('//')) return false;
  // Never return into the login flow itself, or into profile setup (the
  // login page already sends new users there on its own).
  if (clean === '/login' || clean.startsWith('/login?') || clean.startsWith('/login#')) return false;
  if (clean === '/profile-setup' || clean.startsWith('/profile-setup?')) return false;
  return true;
}

/** The /login URL that returns to `next` after an email-OTP sign-in. */
export function buildLoginUrl(next?: string | null): string {
  const clean = sanitizeNext(next);
  return isSafeNext(clean) ? `/login?next=${encodeURIComponent(clean)}` : '/login';
}

/**
 * The return destination for the current page (path + query + hash,
 * with login-flow params stripped). Used when a gated action has no
 * more specific destination.
 */
export function currentPageAsNext(): string {
  if (typeof window === 'undefined') return '/';
  const clean = sanitizeNext(
    window.location.pathname + window.location.search + window.location.hash,
  );
  return clean && isSafeNext(clean) ? clean : '/';
}

/**
 * Shared login gate. Returns a function that, given the current user
 * (null when logged out), returns true when the action may proceed and
 * redirects to /login?next=<current page> (returning false) when it may
 * not. Call it BEFORE any optimistic UI update, so a guest never sees
 * an action pretend to work and then silently revert. Uses router.push
 * (not replace) so Back from /login returns cleanly to the feed.
 */
export function useRequireLogin() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return useCallback(
    (currentUser: unknown, next?: string | null): boolean => {
      if (currentUser) return true;
      const params = new URLSearchParams(searchParams?.toString() ?? '');
      for (const param of STRIPPED_PARAMS) params.delete(param);
      const query = params.toString();
      const hash = typeof window !== 'undefined' ? window.location.hash : '';
      const fallback =
        next ??
        (pathname ? pathname + (query ? `?${query}` : '') + hash : currentPageAsNext());
      router.push(buildLoginUrl(fallback));
      return false;
    },
    [router, pathname, searchParams],
  );
}
