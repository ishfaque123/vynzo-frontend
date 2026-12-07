'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/useAuth';
import { useInFrianzoAppChecked } from '@/lib/useInFrianzoApp';
import { firePopunderOnTap } from '@/lib/popunderOnTap';
import { openSmartLinkOnTap } from '@/lib/smartLinkOnTap';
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
// - How it works (3 steps) + a "Boost with Coins" card (200 Coins =
//   1-hour Boost, starts right away; the Boost itself runs on /boost,
//   which is app-only per the existing Boost rule). DECIDED (owner
//   Dec 5 00:11, "200 Coins 1 Hour"): the 1-hour Boost replaces the
//   earlier 1-day Boost — there is NO day option.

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
    // OWNER ORDER Dec 7 11:06 ("Claim aur Boost dono par"): the
    // Adsterra SmartLink (Smartlink_1, placement 32628651) opens ONCE
    // on the Daily Claim tap — the Popunder itself does not serve
    // (Adsterra-side issue, ticket #162555770). Opened synchronously
    // inside the tap handler, BEFORE the API call, so the browser
    // still counts it as the user's gesture. openSmartLinkOnTap opens
    // at most once per tap event — in a browser via a new tab, in the
    // Frianzo app via the external browser (see smartLinkOnTap.ts);
    // if it does not open, the Claim still proceeds. It runs
    // FIRST, before the Popunder trigger below, so a Popunder failure
    // can never swallow the SmartLink open.
    openSmartLinkOnTap({ kind: 'claim' }, inApp);
    // OWNER ORDER Dec 5 00:18 ("Smart Popunder ka click"): the
    // Popunder ad (Popunder_1, placement 32631302) shows ONCE on the
    // Daily Claim tap — and ONLY on this tap. Fired synchronously
    // inside the tap handler, BEFORE the API call, so the browser
    // still counts it as the user's gesture. firePopunderOnTap is
    // website-only (never in the app) and fires at most once per tap
    // event; if it does not fire, the Claim still proceeds.
    firePopunderOnTap({ kind: 'claim' }, inApp);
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
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-slate-900">Your 7-day streak</h2>
              <span className="text-xs font-semibold text-slate-500">
                Day {status.currentDay} of 7
              </span>
            </div>

            <div className="mt-3 grid grid-cols-7 gap-1.5">
              {status.days.map((d) => {
                const claimed = d.state === 'claimed';
                const today = d.state === 'today';
                return (
                  <div
                    key={d.day}
                    className={`relative flex flex-col items-center rounded-xl border px-1 py-2.5 ${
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
                    <span className={`text-[10px] font-bold uppercase tracking-wide ${claimed ? 'text-emerald-600' : today ? 'text-amber-600' : 'text-slate-400'}`}>
                      Day {d.day}
                    </span>
                    <span className="mt-1 flex items-center gap-0.5">
                      <CoinIcon size={14} />
                      <b className={`text-[13px] ${claimed || today ? 'text-slate-900' : 'text-slate-400'}`}>{d.coins}</b>
                    </span>
                    {today && <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-600">Today</span>}
                  </div>
                );
              })}
            </div>

            {/* Progress bar */}
            <div className="mt-3.5">
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500"
                  style={{ width: `${(status.days.filter((d) => d.state === 'claimed').length / 7) * 100}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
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

          {/* How it works */}
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-[15px] font-bold text-slate-900">How it works</h2>
            <ol className="mt-3 flex flex-col gap-3">
              {[
                { n: '1', text: 'Come back every day and tap Claim — Day 1 pays 20 Coins, Day 7 pays 140.' },
                { n: '2', text: 'Miss a day and the streak restarts from Day 1 — so keep it going.' },
                { n: '3', text: `Spend Coins to Boost your post — ${status.boostCost} Coins = ${status.boostHours}-hour Boost, live right away.` },
              ].map((s) => (
                <li key={s.n} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">{s.n}</span>
                  <span className="text-sm leading-snug text-slate-700">{s.text}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Spend Coins */}
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-[15px] font-bold text-slate-900">Boost with Coins</h2>
            <p className="mt-1 text-sm text-slate-600">
              {status.boostCost} Coins = {status.boostHours}-hour Boost on your post or reel. No payment, no waiting — it starts right away.
            </p>
            <Link
              href="/boost"
              className="mt-3 flex h-12 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Boost a post with Coins
            </Link>
            <p className="mt-2 text-center text-xs text-slate-400">Boost opens in the Frianzo app.</p>
          </div>
        </>
      ) : null}
    </div>
  );
}
