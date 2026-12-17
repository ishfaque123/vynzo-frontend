import { clearOfflineCache } from '@/lib/offline/feedCache';
import { clearAllFeedSnapshots } from '@/lib/offline/feedSnapshot';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

/**
 * Permanent fix for broken session after rapid account switching + logout.
 *
 * Root causes:
 * 1. Rapid account switches fire multiple /api/auth/switch requests; they can
 *    complete OUT OF ORDER, so the last-to-complete (not last-initiated) won.
 * 2. In-flight requests (fetchMe, feed, etc.) from the old account could finish
 *    AFTER logout/switch and repopulate stale account data.
 * 3. router.push('/login') is a client-side nav — React state, query caches and
 *    in-memory auth could survive it.
 *
 * Fix:
 * - Every auth-state-changing request carries a sequence number; out-of-order
 *   responses are ignored.
 * - All in-flight fetches are aborted on logout / account switch.
 * - Logout does a hard navigation (window.location.href) for a clean slate.
 */

// --- In-flight request tracking: abort everything on auth change ---
const inflightControllers = new Set<AbortController>();

/**
 * Wrap a fetch so it can be aborted when the auth state changes.
 * Use for any request whose response populates user/account-specific UI.
 */
export function trackableFetch(input: RequestInfo | URL, init: RequestInit = {}, timeoutMs?: number): Promise<Response> {
  const controller = new AbortController();
  inflightControllers.add(controller);
  // Optional timeout: without it a stalled request (e.g. fetchMe on a fresh
  // install with no cached user) leaves the UI stuck forever — the blank
  // screen half of the feed-stall bug. Aborting only rejects this request;
  // callers already handle failures (useAuth falls back to the cached user
  // or null). The timer is cleared on settle.
  const timer = timeoutMs ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
  const promise = fetch(input, { ...init, signal: controller.signal });
  // Always clean up the registry when the request settles.
  promise.finally(() => { inflightControllers.delete(controller); if (timer) clearTimeout(timer); }).catch(() => {});
  return promise;
}

/** Abort every tracked in-flight request. Called on logout / account switch. */
export function abortInflightRequests() {
  for (const controller of inflightControllers) {
    try { controller.abort(); } catch { /* already settled */ }
  }
  inflightControllers.clear();
}

// --- Sequence guard: ignore out-of-order account-switch responses ---
let switchSequence = 0;
/** Returns the sequence number for this switch attempt. */
function nextSwitchSequence(): number {
  switchSequence += 1;
  return switchSequence;
}
/** True if a newer switch has started since `seq` was issued. */
function isStaleSwitch(seq: number): boolean {
  return seq !== switchSequence;
}

/**
 * Broadcast that the session just ended. Every mounted useAuth instance
 * listens for 'frianzo-logout' and resets to logged-out immediately, so a
 * following client-side navigation never renders stale logged-in UI.
 */
function notifyLoggedOut() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('frianzo-logout'));
  }
}

/**
 * Broadcast that the active account just changed. Every mounted useAuth
 * instance listens for 'frianzo-account-switched' and reloads the current
 * user, so a following client-side navigation never renders the previous
 * account's UI.
 */
function notifyAccountSwitched() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('frianzo-account-switched'));
  }
}

/**
 * Broadcast that the current user's profile changed. Every mounted
 * useAuth instance reloads the current user without entering its
 * loading state, so navigation built from the username cannot keep
 * pointing at a username that profile setup just replaced.
 */
export function notifyAuthUserUpdated(update?: { username?: string }) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('frianzo-auth-user-updated', { detail: update }));
  }
}

async function readJson(res: Response) {
  if (res.status === 204 || res.status === 304) return { success: false, error: { message: `Empty server response (HTTP ${res.status}).` } };
  const text = await res.text();
  if (!text) return { success: false, error: { message: `Request failed (HTTP ${res.status}).` } };
  try {
    return JSON.parse(text);
  } catch {
    return { success: false, error: { message: `Invalid server response (HTTP ${res.status}).` } };
  }
}

export async function fetchMe() {
  const res = await trackableFetch(`${API_URL}/api/auth/me`, { credentials: 'include', cache: 'no-store' }, 30000);
  const result = await readJson(res);
  // Keep the HTTP status on the result: callers must be able to tell a
  // definitive 401 (the server has ended this session) apart from a
  // transient 5xx, whose error body looks identical in shape but says
  // nothing about whether the session is still valid.
  return { ...result, status: res.status };
}

// Suspended-session contract (2026-12-01): a suspended authenticated
// user gets 403 with error code ACCOUNT_SUSPENDED — NOT a 401. Callers
// (useAuth) must treat that as "suspended", never as "logged out": the
// session is not cleared and the user sees the SuspendedScreen, not the
// guest feed. A 403 with any other code is not a suspension.
export function isAccountSuspendedResult(result: { status?: number; error?: { code?: string } }): boolean {
  return result?.status === 403 && result?.error?.code === 'ACCOUNT_SUSPENDED';
}

export async function getSavedAccounts() {
  const res = await fetch(`${API_URL}/api/auth/accounts`, { credentials: 'include', cache: 'no-store' });
  return readJson(res);
}

export async function switchAccountRequest(accountId: string) {
  const seq = nextSwitchSequence();
  // Kill any in-flight requests from the previous account immediately.
  abortInflightRequests();
  const res = await fetch(`${API_URL}/api/auth/switch`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId }),
  });
  const result = await readJson(res);
  // Ignore this response if the user already started another switch after it.
  if (isStaleSwitch(seq)) {
    return { success: false, error: { message: 'Superseded by a newer account switch.' } };
  }
  if (result.success) {
    await clearOfflineCache();
    notifyAccountSwitched();
  }
  return result;
}

export async function logoutRequest() {
  // Stop every in-flight request first: nothing from the old session may
  // complete after logout and resurrect stale account UI.
  abortInflightRequests();
  const res = await fetch(`${API_URL}/api/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  });
  const result = await readJson(res);
  if (result.success) {
    await clearOfflineCache();
    // Logout must clear the feed snapshots itself — including the guest
    // key (frianzo:feed-snapshot:guest) — not only via the 401 path in
    // useAuth. A clean logout never produces a 401, so without this the
    // snapshots survived logout and could paint the old account's (or
    // the guest's) first page under the next login on this device.
    // clearAllFeedSnapshots removes every frianzo:feed-snapshot:* key,
    // whichever account it belongs to.
    clearAllFeedSnapshots();
    // Unregister the service worker and clear its caches, with the same
    // technique as the boot-heal script in layout.tsx: a logged-out user
    // must never be served cached logged-in shell/data. Best-effort and
    // never blocking: logout succeeds even if the SW APIs are missing.
    await clearServiceWorkerAndCaches();
    notifyLoggedOut();
  }
  return result;
}

// Best-effort service-worker + cache clear on logout (same technique as
// the boot-heal script in layout.tsx). Runs only in the browser; safe to
// call during server rendering (no-ops when navigator/caches are absent).
async function clearServiceWorkerAndCaches(): Promise<void> {
  try {
    if (typeof window === 'undefined') return;
    const tasks: Promise<unknown>[] = [];
    if ('serviceWorker' in navigator) {
      tasks.push(
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {}),
      );
    }
    if (typeof caches !== 'undefined' && caches.keys) {
      tasks.push(
        caches
          .keys()
          .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
          .catch(() => {}),
      );
    }
    if (tasks.length) {
      await Promise.race([
        Promise.all(tasks),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
    }
  } catch {
    // Logout must never fail because cleanup failed.
  }
}

export async function deleteAccountRequest() {
  const res = await fetch(`${API_URL}/api/users/me`, {
    method: 'DELETE',
    credentials: 'include',
  });
  const result = await readJson(res);
  if (result.success) {
    await clearOfflineCache();
    notifyLoggedOut();
  }
  return result;
}

export async function submitProfileSetup(data: {
  username: string; displayName: string; dateOfBirth: string; bio?: string;
  country?: string;
}) {
  const res = await fetch(`${API_URL}/api/users/me/profile-setup`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const result = await readJson(res);
  if (result.success) {
    notifyAuthUserUpdated({ username: data.username });
  }
  return result;
}

export async function checkUsernameAvailability(username: string): Promise<boolean> {
  const res = await fetch(`${API_URL}/api/users/${encodeURIComponent(username)}`, {
    credentials: 'include',
  });
  // 404 = not found = available; 200 = taken; other errors = throw
  if (res.status === 404) return true;
  if (res.ok) return false;
  throw new Error('Check failed');
}

export async function savePublicKeyRequest(publicKey: string) {
  const res = await fetch(`${API_URL}/api/auth/public-key`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ publicKey }),
  });
  return readJson(res);
}


export async function requestEmailCode(email: string) {
  const res = await fetch(API_URL + '/api/auth/email/request-code', {
    method: 'POST', credentials: 'include', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  return readJson(res);
}

export async function verifyEmailCode(email: string, code: string) {
  const res = await fetch(API_URL + '/api/auth/email/verify-code', {
    method: 'POST', credentials: 'include', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code }),
  });
  const result = await readJson(res);
  if (result.success) {
    // Profile gating (2026-11-29): an email-OTP sign-in must hydrate auth
    // everywhere BEFORE the ?next= return navigation lands. Without this
    // broadcast, mounted useAuth instances (Shell, the feed) kept their
    // stale logged-out state after login, so the destination page rendered
    // under guest chrome — and a cached guest payload could flash Login
    // Required. Every mounted instance now reloads /api/auth/me at once,
    // exactly as an account switch does.
    notifyAccountSwitched();
  }
  return result;
}
