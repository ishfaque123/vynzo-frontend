'use client';

import { useEffect, useState } from 'react';
import { fetchMe, isAccountSuspendedResult } from '@/lib/api/authApi';
import { clearOfflineCache, getOfflineUser, saveOfflineUser } from '@/lib/offline/feedCache';
import { clearAllFeedSnapshots } from '@/lib/offline/feedSnapshot';

export function useAuth() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  // Suspended account (2026-12-01): fetchMe answered 403
  // ACCOUNT_SUSPENDED. This is a THIRD state, distinct from both
  // "logged in" and "logged out": the session is NOT cleared the way a
  // 401 clears it (no offline-cache or feed-snapshot purge — the user
  // is suspended, not a guest), and Shell renders the full-screen
  // SuspendedScreen instead of any feed or navigation.
  const [suspended, setSuspended] = useState(false);
  // "verified" only becomes true once the server check (fetchMe) has
  // given a definitive answer in this session: a 200 carrying the user,
  // or a 401 saying the session is over. It must NEVER be set from the
  // cached user, and never after a network failure, timeout or 5xx —
  // those say nothing about whether the login is still valid. The
  // cached user shown below is optimistic and may still belong to a
  // *different* account than the one actually logged in now (e.g. right
  // after switching to a brand-new Google account on this device), and
  // treating a timeout as "verified logged in" is what bounced users
  // between / and /login in the blank-blue-screen bug. Any decision
  // that depends on the confirmed profile (such as redirecting away
  // from profile setup, or /login sending the user back to /) must
  // wait for this, not just for `loading` to become false.
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getOfflineUser()
      .then((cachedUser) => {
        if (cancelled || !cachedUser) return;
        setUser(cachedUser);
        setLoading(false);
      })
      .catch(() => {});

    // Fallback for failures that say NOTHING about the session's
    // validity (network error, timeout, 5xx): keep painting the cached
    // user and leave `verified` false — a cached user is not a
    // confirmed login, and nothing is cleared or redirected from here.
    async function fallBackToCachedUser() {
      const cachedUser = await getOfflineUser();
      if (cancelled) return;
      if (cachedUser) {
        setUser(cachedUser);
        setOffline(true);
      } else {
        setUser(null);
        setOffline(false);
      }
    }

    // Definitive 401: the server has ended this session (signed out
    // elsewhere, revoked, or the session record is gone — e.g. the old
    // idle-session cleanup). Purge every local trace of the dead
    // session — the cached user and all feed snapshots — so no later
    // screen can resurrect it, then settle as logged out and settle
    // every other mounted useAuth instance the same way.
    async function settleSessionEnded() {
      await clearOfflineCache();
      clearAllFeedSnapshots();
      if (cancelled) return;
      setUser(null);
      setOffline(false);
      setVerified(true);
      try {
        window.dispatchEvent(new Event('frianzo-logout'));
      } catch {
        // Settling other instances is best-effort.
      }
    }

    // Definitive 403 ACCOUNT_SUSPENDED: the signed-in account has been
    // suspended. Unlike the 401 path, NOTHING local is purged — the
    // cached user and feed snapshots stay, because the user is
    // suspended, not logged out — and every other mounted useAuth
    // instance is settled the same way via 'frianzo-account-suspended'.
    // `user` is set to null so no logged-in UI renders; Shell renders
    // the SuspendedScreen from the `suspended` flag instead.
    async function settleSuspended() {
      if (cancelled) return;
      setUser(null);
      setOffline(false);
      setSuspended(true);
      setVerified(true);
      try {
        window.dispatchEvent(new Event('frianzo-account-suspended'));
      } catch {
        // Settling other instances is best-effort.
      }
    }

    fetchMe()
      .then(async (result) => {
        if (cancelled) return;
        if (result.success && result.data?.user) {
          setUser(result.data.user);
          setOffline(false);
          setVerified(true);
          saveOfflineUser(result.data.user).catch(() => {});
          return;
        }
        if (isAccountSuspendedResult(result)) {
          await settleSuspended();
          return;
        }
        if (result.status === 401) {
          await settleSessionEnded();
          return;
        }
        // Resolved but neither a user nor a definitive 401 (e.g. a 5xx
        // error body): transient — treat it exactly like a network
        // failure, never as a logout.
        await fallBackToCachedUser();
      })
      .catch(async () => {
        if (cancelled) return;
        await fallBackToCachedUser();
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          // Tell the Android app the auth check is done. The native
          // 6-dots overlay is held until this signal (or its 15s safety
          // timeout); without it the dots would hang until the timeout
          // on every cold launch. The cached-user path above deliberately
          // does NOT signal: it is optimistic, and signalling on it would
          // hide the overlay before the server-verified auth result,
          // reintroducing login->home flicker. Harmless on the web,
          // where window.FrianzoNative is absent.
          try {
            const bridge = (window as any).FrianzoNative;
            if (bridge?.notifyAuthReady) bridge.notifyAuthReady();
          } catch {
            // Bridge unavailable (web browser) — ignore.
          }
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // The app broadcasts 'frianzo-logout' right after a successful logout /
  // account deletion (see authApi). Every mounted instance must drop its
  // (now stale) user immediately, so a following client-side navigation
  // never renders logged-in UI for a logged-out session.
  useEffect(() => {
    function onLoggedOut() {
      setUser(null);
      setOffline(false);
      setSuspended(false);
      setVerified(true);
      setLoading(false);
    }
    window.addEventListener('frianzo-logout', onLoggedOut);
    return () => window.removeEventListener('frianzo-logout', onLoggedOut);
  }, []);

  // FEED PAGINATION FIX (2026-12-18): `offline` can be set by one slow
  // auth check timing out, and nothing cleared it afterwards, so feed
  // pagination stayed blocked for the whole session on slow networks.
  // When the device reports it is back online, drop the stale flag.
  // This only clears the offline marker; it does not mark the cached
  // user as verified.
  useEffect(() => {
    function onOnline() {
      setOffline(false);
    }
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  // A suspended session is settled the same way in every mounted
  // instance: the user is suspended everywhere at once, never logged
  // in on one screen and suspended on another.
  useEffect(() => {
    function onAccountSuspended() {
      setUser(null);
      setOffline(false);
      setSuspended(true);
      setVerified(true);
      setLoading(false);
    }
    window.addEventListener('frianzo-account-suspended', onAccountSuspended);
    return () => window.removeEventListener('frianzo-account-suspended', onAccountSuspended);
  }, []);

  // The app broadcasts 'frianzo-account-switched' right after a successful
  // account switch (see authApi). Every mounted instance must reload the
  // current user, so a following client-side navigation never renders the
  // previous account's UI.
  useEffect(() => {
    function onAccountSwitched() {
      setLoading(true);
      fetchMe()
        .then(async (result) => {
          if (result.success && result.data?.user) {
            setUser(result.data.user);
            setOffline(false);
            setVerified(true);
            saveOfflineUser(result.data.user).catch(() => {});
            return;
          }
          if (isAccountSuspendedResult(result)) {
            // Suspended after a switch: same rule as the initial check —
            // settle as suspended, never as logged out, and purge nothing.
            setUser(null);
            setOffline(false);
            setSuspended(true);
            setVerified(true);
            return;
          }
          if (result.status === 401) {
            // Same definitive-answer rule as the initial check: purge
            // the dead session's local traces and settle as logged out.
            await clearOfflineCache();
            clearAllFeedSnapshots();
            setUser(null);
            setOffline(false);
            setVerified(true);
          }
          // Any other failure says nothing about the session: leave the
          // current state untouched rather than guessing.
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
    window.addEventListener('frianzo-account-switched', onAccountSwitched);
    return () => window.removeEventListener('frianzo-account-switched', onAccountSwitched);
  }, []);

  // Profile setup can replace the auto-generated username while Shell
  // stays mounted. Reload the current user in place, without a loading
  // state, so the profile link immediately uses the new username.
  useEffect(() => {
    let cancelled = false;
    let updateSequence = 0;
    function onAuthUserUpdated(event: Event) {
      const update = (event as CustomEvent<{ username?: string }>).detail;
      if (update?.username) {
        setUser((current: any) => current ? { ...current, ...update } : current);
      }
      updateSequence += 1;
      const sequence = updateSequence;
      fetchMe()
        .then((result) => {
          if (cancelled || sequence !== updateSequence) return;
          if (result.success && result.data?.user) {
            setUser(result.data.user);
            setOffline(false);
            setSuspended(false);
            setVerified(true);
            saveOfflineUser(result.data.user).catch(() => {});
          }
          // A failed refresh leaves the optimistic username in place.
          // Session-ending states remain owned by the initial auth
          // check and the account-switch handler above.
        })
        .catch(() => {});
    }
    window.addEventListener('frianzo-auth-user-updated', onAuthUserUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener('frianzo-auth-user-updated', onAuthUserUpdated);
    };
  }, []);

  return { user, loading, isAuthenticated: !!user, offline, verified, suspended };
}
