'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fetchImpersonationMe, stopImpersonation } from '@/lib/api/adminApi';

type Info = { active: boolean; needsExit?: boolean; username?: string | null; expiresAt?: string | null };
const HINT_KEY = 'frianzo-view-session-hint';

// Server state is authoritative. sessionStorage is only a fail-visible hint:
// if the status check fails after a view started, the banner and Exit stay
// on screen instead of silently disappearing. It can never grant access,
// and a confirmed server "inactive" response clears it.
export default function ImpersonationBanner() {
  const [info, setInfo] = useState<Info | null>(null);
  const [busy, setBusy] = useState(false);
  const [exitError, setExitError] = useState(false);
  const autoExitTried = useRef(false);
  const lastCheck = useRef(0);
  const activeRef = useRef(false);
  const router = useRouter();

  const check = useCallback(async (force = false) => {
    // Poll fast only during a view; idle signed-in users must not hit the
    // API every 5 seconds forever just to learn nothing is active.
    const now = Date.now();
    if (!force && !activeRef.current && !sessionStorage.getItem(HINT_KEY) && now - lastCheck.current < 60000) return;
    lastCheck.current = now;
    try {
      const result = await fetchImpersonationMe();
      if (!result?.success) throw new Error('status check failed');
      if (result.data?.active) sessionStorage.setItem(HINT_KEY, '1');
      else sessionStorage.removeItem(HINT_KEY);
      activeRef.current = !!result.data?.active;
      setInfo(result.data);
    } catch {
      if (sessionStorage.getItem(HINT_KEY)) activeRef.current = true;
      setInfo((prev) => prev?.active ? prev : (sessionStorage.getItem(HINT_KEY) ? { active: true, needsExit: true, username: null } : prev));
    }
  }, []);

  const exit = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setExitError(false);
    try {
      const result = await stopImpersonation();
      if (!result?.success) throw new Error('exit failed');
      sessionStorage.removeItem(HINT_KEY);
      activeRef.current = false;
      setInfo(null);
      window.dispatchEvent(new Event('frianzo-account-switched'));
      // loggedOut === false means another tab already exited and the
      // admin session is already restored: just drop the banner and
      // refresh in place, never bounce a signed-in admin to /login.
      if (result.data?.restored) router.push('/admin/users');
      else if (result.data?.loggedOut) router.push('/login');
      router.refresh();
    } catch {
      // Never hide the banner or route away on a failed Exit: the view
      // cookies may still be live, so keep Exit visible for retry.
      setExitError(true);
      setInfo((prev) => prev?.active ? { ...prev, needsExit: true } : { active: true, needsExit: true, username: null });
    } finally { setBusy(false); }
  }, [busy, router]);

  useEffect(() => {
    check(true);
    const timer = setInterval(() => check(), 5000);
    const onStarted = () => { sessionStorage.setItem(HINT_KEY, '1'); activeRef.current = true; autoExitTried.current = false; check(true); };
    const onFocus = () => check(true);
    window.addEventListener('focus', onFocus);
    window.addEventListener('frianzo-impersonation-changed', onStarted);
    const onSwitched = () => check(true);
    window.addEventListener('frianzo-account-switched', onSwitched);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('frianzo-impersonation-changed', onStarted);
      window.removeEventListener('frianzo-account-switched', onSwitched);
    };
  }, [check]);

  // At expiry, exit automatically once while the restore cookie is still
  // present; if that fails, the banner stays with a manual Exit retry.
  useEffect(() => {
    if (!info?.active) return;
    if (info.needsExit) {
      if (!autoExitTried.current) { autoExitTried.current = true; exit(); }
      return;
    }
    if (!info.expiresAt) return;
    const delay = new Date(info.expiresAt).getTime() - Date.now();
    const timer = setTimeout(() => {
      setInfo((prev) => prev?.active ? { ...prev, needsExit: true } : prev);
      check();
    }, Math.max(0, delay));
    return () => clearTimeout(timer);
  }, [info, check, exit]);

  if (!info?.active) return null;

  return (
    <div role="alert" className="sticky top-0 z-[100] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-500 px-4 py-2.5 text-center text-sm font-semibold text-white shadow-md">
      <span>{info.username ? `You are viewing as @${info.username} — Read-only.` : 'Admin view session — Read-only. Exit to return.'}{exitError ? ' Exit failed, try again.' : ''}</span>
      <button type="button" onClick={exit} disabled={busy} className="rounded-full bg-white px-3.5 py-1 text-xs font-bold text-amber-700 shadow-sm hover:bg-amber-50 disabled:opacity-60">
        {busy ? 'Exiting…' : 'Exit'}
      </button>
    </div>
  );
}
