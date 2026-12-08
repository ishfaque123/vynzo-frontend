'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/useAuth';
import { useInFrianzoAppChecked } from '@/lib/useInFrianzoApp';
import LoginRequiredCard from '@/components/LoginRequiredCard';
import { CoinIcon } from '@/components/CoinBalance';
import {
  fetchStrikeStatus,
  claimStrike,
  notifyCoinsChanged,
  strikeErrorMessage,
  type StrikeStatus,
} from '@/lib/api/strikeApi';

// Daily Strike page (/strike) — owner order 2026-12-04, separate page
// (NOT inside Profile or Dashboard). Clean, professional design in the
// app's own style: white cards, slate text, blue primary buttons —
// Facebook/Instagram-clean, no clutter.
//
// What the page shows:
// - A warm header card with the total Coins balance + current streak.
// - The 7-day streak as 7 cards: claimed days ticked, today
//   highlighted, future days muted; every card shows its Coins.
// - One big Claim button ("Claim 40 Coins") — disabled once claimed.
// NOTE (owner Dec 5 00:11, "200 Coins 1 Hour"): the 1-hour Boost
// replaces the earlier 1-day Boost — there is NO day option.
// (Owner order Dec 8 23:39: the "How it works" card and the
// "Boost with Coins" card below were removed from this page.)

function FlameIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  );
}

function CheckIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

export default function StrikePage() {
  const { user, loading: authLoading } = useAuth();
  // Website-only check for the Claim popunder (owner order Dec 5
  // 00:18): the Popunder never fires inside the Frianzo app.
  const { inApp } = useInFrianzoAppChecked();
  const [status, setStatus] = useState<StrikeStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [justEarned, setJustEarned] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const r = await fetchStrikeStatus();
      if (r.success && r.data) {
        setStatus(r.data);
      } else {
        setError(strikeErrorMessage(r));
      }
    } catch (e: any) {
      setError(e?.message || 'Could not load your Strike. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!authLoading && user) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  async function handleClaim() {
    if (!status?.canClaim || claiming) return;
    // SmartLink REMOVED 2026-12-08 (owner order ~23:03 PKT): the
    // Daily Claim tap no longer opens the Adsterra SmartLink. The
    // Popunder now covers this page instead — it injects inside the
    // first pointerdown (layout trigger, once per user per day) and
    // never blocks this tap: the claim API call below always runs.
    setClaiming(true);
    setError(null);
    setJustEarned(null);
    try {
      const r = await claimStrike();
      if (r.success && r.data) {
        setStatus(r.data);
        setJustEarned(typeof r.data.coinsEarned === 'number' ? r.data.coinsEarned : status.coinsForToday);
        notifyCoinsChanged();
      } else {
        setError(strikeErrorMessage(r));
      }
    } catch (e: any) {
      setError(e?.message || 'Could not claim. Please try again.');
    } finally {
      setClaiming(false);
    }
  }

  if (authLoading) {
    return (
      <div className="flex justify-center py-16" role="status" aria-label="Loading">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <LoginRequiredCard
        next="/strike"
        title="Daily Strike"
        message="Log in to claim your daily Coins and Boost your posts."
      />
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 pb-6">
      {/* Header card — balance + streak at a glance */}
      <div className="mt-3 overflow-hidden rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 p-5 text-white shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20">
            <FlameIcon size={26} />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-bold leading-tight">Daily Strike</h1>
            <p className="text-sm text-white/90">Claim Coins every day, then Boost your posts.</p>
          </div>
        </div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-white/80">Your Coins</p>
            <p className="mt-0.5 flex items-center gap-2 text-3xl font-extrabold leading-none">
              <CoinIcon size={28} />
              {status ? fmt(status.coinBalance) : '…'}
            </p>
          </div>
          <div className="text-right">
            <p className="flex items-center justify-end gap-1 text-sm font-bold">
              <FlameIcon size={16} />
              {status ? `${status.streak} day streak` : '…'}
            </p>
            <p className="mt-0.5 text-xs text-white/80">
              {status ? `Best: ${status.bestStreak} day${status.bestStreak === 1 ? '' : 's'} · ${status.totalClaims} claims` : ''}
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16" role="status" aria-label="Loading your Strike">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
        </div>
      ) : error && !status ? (
        <div className="flex flex-col items-center px-6 py-16 text-center">
          <p className="text-sm text-red-600">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 flex h-12 items-center rounded-full bg-blue-600 px-6 text-sm font-semibold text-white"
          >
            Retry
          </button>
        </div>
      ) : status ? (
        <>
          {/* 7-day streak cards */}
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm max-[430px]:p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-slate-900 max-[430px]:text-base">Your 7-day streak</h2>
              <span className="text-xs font-semibold text-slate-500 max-[430px]:text-[13px]">
                Day {status.currentDay} of 7
              </span>
            </div>

            <div className="mt-3 grid grid-cols-7 gap-1.5 max-[430px]:mt-4 max-[430px]:flex max-[430px]:flex-wrap max-[430px]:justify-center max-[430px]:gap-2">
              {status.days.map((d) => {
                const claimed = d.state === 'claimed';
                const today = d.state === 'today';
                return (
                  <div
                    key={d.day}
                    className={`relative flex flex-col items-center rounded-xl border px-1 py-2.5 max-[430px]:w-[calc(25%-7px)] max-[430px]:py-3 ${
                      claimed
                        ? 'border-emerald-200 bg-emerald-50'
                        : today
                          ? 'border-amber-400 bg-amber-50 ring-2 ring-amber-300'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    {claimed && (
                      <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white">
                        <CheckIcon size={10} />
                      </span>
                    )}
                    <span className={`text-[10px] max-[430px]:text-[11px] font-bold uppercase tracking-wide ${claimed ? 'text-emerald-600' : today ? 'text-amber-600' : 'text-slate-400'}`}>
                      Day {d.day}
                    </span>
                    <span className="mt-1 flex items-center gap-0.5">
                      <CoinIcon size={14} className="max-[430px]:h-4 max-[430px]:w-4" />
                      <b className={`text-[13px] max-[430px]:text-[15px] ${claimed || today ? 'text-slate-900' : 'text-slate-400'}`}>{d.coins}</b>
                    </span>
                    {today && <span className="mt-0.5 text-[10px] max-[430px]:text-[11px] font-bold uppercase tracking-wide text-amber-600">Today</span>}
                  </div>
                );
              })}
            </div>

            {/* Progress bar */}
            <div className="mt-3.5 max-[430px]:mt-4">
              <div className="h-2 overflow-hidden rounded-full bg-slate-100 max-[430px]:h-2.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500"
                  style={{ width: `${(status.days.filter((d) => d.state === 'claimed').length / 7) * 100}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500 max-[430px]:mt-2 max-[430px]:text-[13px]">
                {status.todayClaimed
                  ? 'Claimed today — come back tomorrow for Day ' + (status.currentDay === 7 ? '1 of a new streak' : status.currentDay + 1) + '.'
                  : `Claim Day ${status.currentDay} to earn ${status.coinsForToday} Coins.`}
              </p>
            </div>

            {/* Claim button */}
            <button
              type="button"
              onClick={() => void handleClaim()}
              disabled={!status.canClaim || claiming}
              className={`mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-base font-semibold text-white ${
                status.todayClaimed
                  ? 'bg-emerald-600'
                  : 'bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300'
              }`}
            >
              {claiming ? (
                'Claiming…'
              ) : status.todayClaimed ? (
                <>
                  <CheckIcon size={18} />
                  Claimed — come back tomorrow
                </>
              ) : (
                <>
                  <CoinIcon size={20} />
                  Claim {status.coinsForToday} Coins
                </>
              )}
            </button>

            {justEarned !== null && (
              <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-center text-sm font-semibold text-emerald-700">
                +{justEarned} Coins! Your balance is now {fmt(status.coinBalance)} Coins.
              </p>
            )}
            {error && (
              <p className="mt-3 text-center text-[13px] text-red-600">{error}</p>
            )}
            {status.willRestart && !status.todayClaimed && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-center text-[13px] text-amber-800">
                You missed a day — your streak restarts from Day 1. Claim today to start again.
              </p>
            )}
            {status.cycleComplete && status.todayClaimed && (
              <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-center text-[13px] font-semibold text-emerald-700">
                7-day streak complete! You earned 560 Coins this week.
              </p>
            )}
          </div>

        </>
      ) : null}
    </div>
  );
}
