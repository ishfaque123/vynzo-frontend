'use client';

import { useEffect, useRef, useState } from 'react';
import {
  fetchWelcomeBackStatus,
  claimWelcomeBack,
  notifyCoinsChanged,
  strikeThrownErrorMessage,
} from '@/lib/api/strikeApi';

// Welcome Back 100 Coins (owner order 2026-12-16, design v3 approved:
// white card, gold coin, blue Claim button, NO Frianzo logo on top).
// Shown once per browser session to a signed-in user whose one-time
// gift is waiting (inactive 7+ days, never claimed). "Maybe later"
// or the close button hides it for this session only — it returns
// next session until claimed. The server is the source of truth for
// availability and the Coins amount; nothing here can pay twice.
export default function WelcomeBackCard({ userId }: { userId: string }) {
  const [coins, setCoins] = useState<number | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [error, setError] = useState('');
  const checkedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!userId || checkedFor.current === userId) return;
    checkedFor.current = userId;
    let cancelled = false;
    (async () => {
      try {
        if (sessionStorage.getItem(`frianzo:welcome-back-dismissed:${userId}`)) return;
      } catch {
        // Storage unavailable — still show the card once.
      }
      try {
        const result = await fetchWelcomeBackStatus();
        if (!cancelled && result?.success && result.data?.available) {
          setCoins(typeof result.data.coins === 'number' ? result.data.coins : 100);
        }
      } catch {
        // Silent: a gift card must never break the feed on a slow net.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (coins === null) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(`frianzo:welcome-back-dismissed:${userId}`, '1');
    } catch {
      // Ignore — hiding for this mount is enough.
    }
    setCoins(null);
  };

  const claim = async () => {
    if (claiming || claimed) return;
    setClaiming(true);
    setError('');
    try {
      const result = await claimWelcomeBack();
      if (result?.success) {
        setClaimed(true);
        notifyCoinsChanged();
        setTimeout(() => setCoins(null), 1600);
      } else if (result?.error?.code === 'WELCOME_BACK_NOT_AVAILABLE') {
        // Already claimed (e.g. on another phone) — just close.
        setCoins(null);
      } else {
        setError(result?.error?.message || 'Something went wrong. Please try again.');
      }
    } catch (err) {
      setError(strikeThrownErrorMessage(err, 'Something went wrong. Please try again.'));
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-5" role="dialog" aria-modal="true" aria-label="Welcome back gift">
      <div className="relative w-full max-w-sm rounded-3xl bg-white px-6 pb-6 pt-8 text-center shadow-2xl">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        {/* Gold coin with the gift amount (design v3). */}
        <div className="relative mx-auto mb-5 h-28 w-28">
          <div className="absolute inset-0 rounded-full bg-amber-100" aria-hidden="true" />
          <div
            className="absolute inset-3 flex items-center justify-center rounded-full shadow-inner"
            style={{ background: 'radial-gradient(circle at 35% 30%, #FDE68A 0%, #F59E0B 55%, #D97706 100%)' }}
            aria-hidden="true"
          >
            <div className="flex h-[74%] w-[74%] items-center justify-center rounded-full border-2 border-amber-200/80">
              <span className="text-2xl font-extrabold text-white drop-shadow">{coins}</span>
            </div>
          </div>
          <span className="absolute -left-1 top-3 text-amber-400" aria-hidden="true">✦</span>
          <span className="absolute -right-1 top-8 text-amber-300" aria-hidden="true">✦</span>
          <span className="absolute bottom-2 left-2 text-amber-300" aria-hidden="true">✦</span>
        </div>

        <h2 className="text-2xl font-bold text-slate-900">{claimed ? 'Coins added!' : 'Welcome back!'}</h2>
        <p className="mt-2 text-sm text-slate-500">
          {claimed ? `${coins} Coins are in your wallet.` : 'We missed you. Your gift is ready.'}
        </p>

        {error ? <p className="mt-3 text-sm font-medium text-red-600">{error}</p> : null}

        {!claimed && (
          <>
            <button
              type="button"
              onClick={claim}
              disabled={claiming}
              className="mt-6 w-full rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 py-3.5 text-base font-bold text-white shadow-lg shadow-blue-500/25 transition-transform duration-150 active:scale-[0.98] disabled:opacity-60"
            >
              {claiming ? 'Claiming…' : `Claim ${coins} Coins`}
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="mt-3 w-full py-1 text-sm font-medium text-slate-400 transition-colors hover:text-slate-600"
            >
              Maybe later
            </button>
          </>
        )}
      </div>
    </div>
  );
}
