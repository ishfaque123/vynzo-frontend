'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { fetchMyVerificationRequest } from '@/lib/api/userApi';
import { shouldShowBlueTickExpiredPopup } from '@/lib/blueTickPopup';

// Expired Blue Tick popup (owner-approved example 2026-12-21).
// Center popup over a dimmed feed, exact wording from the example.
// Only a user whose tick expired and whose free claim is still open
// sees it. Later / X hides it for this session only; it returns next
// session until renewed. Renew Free opens the verification page.
export default function BlueTickExpiredPopup({ userId }: { userId: string }) {
  const pathname = usePathname() ?? '';
  const [show, setShow] = useState(false);
  const [dismissKey, setDismissKey] = useState('');
  const checkedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!userId || checkedFor.current === userId) return;
    checkedFor.current = userId;
    let cancelled = false;
    (async () => {
      try {
        const result = await fetchMyVerificationRequest();
        if (cancelled || !result?.success) return;
        const eligibility = result.data?.eligibility;
        if (!shouldShowBlueTickExpiredPopup(eligibility, result.data?.request?.status)) return;
        const key = `frianzo:blue-tick-expired-dismissed:${userId}:${eligibility.verifiedUntil}`;
        try {
          if (sessionStorage.getItem(key)) return;
        } catch {
          // Storage unavailable — still show the popup once.
        }
        if (!cancelled) {
          setDismissKey(key);
          setShow(true);
        }
      } catch {
        // Silent: a popup must never break the feed on a slow net.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Never cover the claim page itself.
  if (!show || pathname.startsWith('/settings-menu/verification')) return null;

  const dismiss = () => {
    try {
      if (dismissKey) sessionStorage.setItem(dismissKey, '1');
    } catch {
      // Ignore — hiding for this mount is enough.
    }
    setShow(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-5"
      role="dialog"
      aria-modal="true"
      aria-label="Your last month Blue Tick is expired"
    >
      <div className="relative w-full max-w-[380px] rounded-[26px] border border-white/10 bg-[#232b36] px-6 pb-7 pt-10 text-center shadow-2xl">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        {/* Scalloped blue badge, matching the approved example. */}
        <svg viewBox="0 0 100 100" className="mx-auto h-28 w-28" aria-hidden="true">
          <path
            fill="#1d9bf0"
            d="M50 2l7 6 9-3 5 8 9 0 2 9 8 4-2 9 6 7-6 7 2 9-8 4-2 9-9 0-5 8-9-3-7 6-7-6-9 3-5-8-9 0-2-9-8-4 2-9-6-7 6-7-2-9 8-4 2-9 9 0 5-8 9 3z"
          />
          <path
            d="M33 51l12 12 23-27"
            fill="none"
            stroke="#fff"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <h2 className="mt-5 text-[30px] font-extrabold leading-[1.15] text-white">
          Your last month Blue Tick is expired
        </h2>
        <p className="mx-auto mt-3 max-w-[300px] text-[17px] leading-snug text-[#b8c4d4]">
          Renew your Blue Tick free for 1 more month
        </p>

        <Link
          href="/settings-menu/verification"
          onClick={dismiss}
          className="mt-6 block w-full rounded-2xl bg-[#1d9bf0] py-4 text-[19px] font-bold text-white transition-transform duration-150 active:scale-[0.98]"
        >
          Renew Free
        </Link>
        <button
          type="button"
          onClick={dismiss}
          className="mt-4 w-full py-1 text-[17px] font-semibold text-[#b8c4d4] transition-colors hover:text-white"
        >
          Later
        </button>
      </div>
    </div>
  );
}
