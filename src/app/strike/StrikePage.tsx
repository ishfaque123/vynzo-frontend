'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth/useAuth';
import LoginRequiredCard from '@/components/LoginRequiredCard';
import { CoinIcon } from '@/components/CoinBalance';
import { ADSTERRA_SNIPPETS } from '@/lib/adsterraSnippets';
import {
  fetchStrikeStatus,
  claimStrike,
  fetchWeeklyTasks,
  claimWeeklyTask,
  notifyCoinsChanged,
  strikeErrorMessage,
  strikeThrownErrorMessage,
  type StrikeStatus,
  type WeeklyTasksStatus,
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

// Daily Strike ads only (owner order 2027-01-01): Popunder 32631302
// on the Claim tap and Interstitial 32753911 after Claim success,
// each at most once per Pakistan day. The scripts are loaded only
// from this page — there is no layout mount — so Feed, Like,
// Profile, Reels and Blog never load them in a fresh session.
// Because an injected ad script cannot be unloaded, leaving this
// page after an ad load forces a full page load (see the click
// guard in StrikePage), which clears the script before any Like
// tap on another page can reach it.
const STRIKE_AD_DAY_KEY = 'frianzo_strike_ad_day:';

function strikeAdDayKey(): string {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return STRIKE_AD_DAY_KEY + day;
}

/** Claim today's slot for one format. Fail closed on storage errors. */
function claimStrikeAdSlot(format: 'popunder' | 'interstitial'): boolean {
  try {
    const key = strikeAdDayKey() + ':' + format;
    if (window.localStorage.getItem(key) === '1') return false;
    window.localStorage.setItem(key, '1');
    return true;
  } catch {
    return false;
  }
}

function injectStrikeAdScript(snippet: string): boolean {
  const match = snippet.match(/src="([^"]+)"/);
  if (!match) return false;
  const script = document.createElement('script');
  script.src = match[1];
  script.setAttribute('data-cfasync', 'false');
  script.setAttribute('data-strike-ad', '1');
  document.head.appendChild(script);
  return true;
}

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

function ClockIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

const TASK_TITLES: Record<string, string> = {
  follow: 'Follow users',
  like: 'Like posts and reels',
  comment: 'Comment on posts and reels',
  watch: 'Watch different reels',
  new_followers: 'Get new followers',
};

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

// Next-claim countdown — owner order Dec 9 00:13 ("Timmer nahi lgiya?").
//
// RESET MOMENT (verified from the backend, the source of truth):
// backend src/config/strike.ts sets STRIKE_TIMEZONE = 'Asia/Karachi'
// and src/services/strikeService.ts takes the calendar day in that
// timezone (pkDay) — the next claim opens at 00:00 Asia/Karachi.
// GET /api/strike/status returns NO next-claim timestamp, so the
// countdown target is computed client-side from the same rule.

// Milliseconds to add to a UTC instant to get the Asia/Karachi wall
// clock at that instant. Computed with Intl (mirrors the backend's
// pkDay) so the countdown never depends on the device's own
// timezone. Asia/Karachi has no DST, but this stays correct even if
// that ever changes.
function pkOffsetMs(at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'));
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

// Next 00:00 Asia/Karachi after `from`, as a UTC timestamp (ms).
function nextPkMidnight(from: Date): number {
  const offset = pkOffsetMs(from);
  const pkNow = from.getTime() + offset;
  const nextMidnightPkWall = Math.floor(pkNow / 86400000) * 86400000 + 86400000;
  let target = nextMidnightPkWall - offset;
  // Re-check the offset at the target (a DST change between now and
  // midnight would shift it); one pass converges.
  const offsetAtTarget = pkOffsetMs(new Date(target));
  if (offsetAtTarget !== offset) {
    target = nextMidnightPkWall - offsetAtTarget;
  }
  return target;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

// Live countdown to the next daily claim. Shown only after today's
// claim, inside its own card below the streak card (owner order Dec 9
// 00:26: "Timer ka ek card banao"). Ticks
// every second from the wall clock (so background-tab throttling
// self-corrects) and calls onExpire once at zero so the page can
// re-fetch and offer the new day's Claim.
export function ClaimCountdown({ onExpire }: { onExpire: () => void }) {
  const targetRef = useRef<number | null>(null);
  if (targetRef.current === null) {
    targetRef.current = nextPkMidnight(new Date());
  }
  const [remainingMs, setRemainingMs] = useState(() => Math.max(0, targetRef.current! - Date.now()));
  const [expired, setExpired] = useState(false);
  const onExpireRef = useRef(onExpire);
  useEffect(() => {
    onExpireRef.current = onExpire;
  });

  useEffect(() => {
    if (expired) return;
    const id = window.setInterval(() => {
      const ms = targetRef.current! - Date.now();
      if (ms <= 0) {
        window.clearInterval(id);
        setRemainingMs(0);
        setExpired(true);
        onExpireRef.current();
      } else {
        setRemainingMs(ms);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [expired]);

  if (expired) {
    return (
      <p className="mt-1 text-center text-[13px] font-medium text-slate-500">
        Your next claim is ready — updating…
      </p>
    );
  }

  return (
    <p className="mt-1.5 text-center text-[28px] font-extrabold leading-none tabular-nums text-slate-900">
      {formatCountdown(remainingMs)}
    </p>
  );
}

export default function StrikePage() {
  const { user, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<StrikeStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [justEarned, setJustEarned] = useState<number | null>(null);
  const [weekly, setWeekly] = useState<WeeklyTasksStatus | null>(null);
  const [claimingTask, setClaimingTask] = useState<string | null>(null);
  const [taskError, setTaskError] = useState<string | null>(null);
  const strikeAdLoadedRef = useRef(false);

  // After a Strike ad script has loaded, the first navigation away
  // from /strike is a full page load, so the ad script is cleared
  // and can never fire on a Like (or any other) tap elsewhere.
  useEffect(() => {
    const onClickCapture = (event: MouseEvent) => {
      if (!strikeAdLoadedRef.current) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      try {
        const url = new URL(anchor.href, window.location.href);
        if (url.origin !== window.location.origin) return;
        if (url.pathname === '/strike' || url.pathname.startsWith('/strike/')) return;
        event.preventDefault();
        event.stopPropagation();
        window.location.assign(url.href);
      } catch {
        // Bad URL: let the normal navigation happen.
      }
    };
    document.addEventListener('click', onClickCapture, true);
    return () => document.removeEventListener('click', onClickCapture, true);
  }, []);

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
      setError(strikeThrownErrorMessage(e, 'Could not load your Strike. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  async function loadWeekly() {
    try {
      const r = await fetchWeeklyTasks();
      if (r.success && r.data) setWeekly(r.data);
    } catch {
      // Tasks card simply stays hidden; the streak still works.
    }
  }

  useEffect(() => {
    if (!authLoading && user) {
      void load();
      void loadWeekly();
      const refreshWeekly = () => { if (!document.hidden) void loadWeekly(); };
      window.addEventListener('focus', refreshWeekly);
      document.addEventListener('visibilitychange', refreshWeekly);
      return () => {
        window.removeEventListener('focus', refreshWeekly);
        document.removeEventListener('visibilitychange', refreshWeekly);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  async function handleClaim() {
    if (!status?.canClaim || claiming) return;
    // Popunder on the Claim tap only, once per Pakistan day. The
    // claim API call below always runs; the ad never blocks it.
    if (claimStrikeAdSlot('popunder') && injectStrikeAdScript(ADSTERRA_SNIPPETS.popunder)) {
      strikeAdLoadedRef.current = true;
    }
    setClaiming(true);
    setError(null);
    setJustEarned(null);
    try {
      const r = await claimStrike();
      if (r.success && r.data) {
        setStatus(r.data);
        setJustEarned(typeof r.data.coinsEarned === 'number' ? r.data.coinsEarned : status.coinsForToday);
        notifyCoinsChanged();
        // Interstitial at the natural break, 3s after Claim success,
        // once per Pakistan day, Daily Strike only.
        window.setTimeout(() => {
          if (window.location.pathname !== '/strike') return;
          if (claimStrikeAdSlot('interstitial') && injectStrikeAdScript(ADSTERRA_SNIPPETS.interstitial)) {
            strikeAdLoadedRef.current = true;
          }
        }, 3000);
      } else if (r?.error?.code === 'STRIKE_ALREADY_CLAIMED') {
        // The claim already landed (for example the first attempt
        // succeeded but its response was lost on a slow connection
        // and the automatic retry met the idempotent server claim).
        // Refresh to the claimed state instead of showing an error.
        try {
          const fresh = await fetchStrikeStatus();
          if (fresh.success && fresh.data) {
            setStatus(fresh.data);
            notifyCoinsChanged();
          } else {
            setError(strikeErrorMessage(r));
          }
        } catch {
          setError(strikeErrorMessage(r));
        }
      } else {
        setError(strikeErrorMessage(r));
      }
    } catch (e: any) {
      setError(strikeThrownErrorMessage(e, 'Could not claim. Please try again.'));
    } finally {
      setClaiming(false);
    }
  }

  // Light refresh when the countdown hits zero (midnight PK):
  // re-fetch the status WITHOUT the loading spinner, so the Claim
  // button simply flips back to claimable. If the fetch fails
  // (offline at midnight) the page keeps showing "Claimed" until
  // the next load.
  async function handleClaimTask(key: string) {
    if (claimingTask) return;
    setClaimingTask(key);
    setTaskError(null);
    try {
      const r = await claimWeeklyTask(key);
      if (r.success && r.data) {
        setWeekly(r.data);
        setStatus((prev) => (prev ? { ...prev, coinBalance: r.data.coinBalance } : prev));
        notifyCoinsChanged();
      } else if (r?.error?.code === 'TASK_ALREADY_CLAIMED') {
        // Same lost-response case as the daily claim: the task claim
        // already landed, so refresh instead of showing an error.
        void loadWeekly();
        notifyCoinsChanged();
      } else {
        setTaskError(strikeErrorMessage(r));
        void loadWeekly();
      }
    } catch (e: any) {
      setTaskError(strikeThrownErrorMessage(e, 'Could not claim. Please try again.'));
    } finally {
      setClaimingTask(null);
    }
  }

  async function refreshAfterMidnight() {
    void loadWeekly();
    try {
      const r = await fetchStrikeStatus();
      if (r.success && r.data) setStatus(r.data);
    } catch {
      // Keep the old state; the next page load re-checks.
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
            <p className="text-sm text-white/90">Claim Coins every day.</p>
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
                  ? 'Claimed today — Day ' + (status.currentDay === 7 ? '1 of a new streak' : status.currentDay + 1) + ' tomorrow.'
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
                  Claimed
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

          {/* Next-claim countdown in its own card — only after today is
              claimed. Owner order Dec 9 00:26 ("Timer ka ek card banao"). */}
          {status.todayClaimed && (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-4 py-5 shadow-sm">
              <p className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <ClockIcon size={14} />
                Next claim in
              </p>
              <ClaimCountdown onExpire={() => void refreshAfterMidnight()} />
            </div>
          )}

          {/* Weekly Challenge — owner order Dec 14: weekly tasks,
              reset every Monday, claim any day once per week. */}
          {weekly && (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold text-slate-900">Weekly Challenge</h2>
                <span className="text-xs font-semibold text-slate-500">Resets Monday</span>
              </div>
              <div className="mt-3 space-y-3">
                {weekly.tasks.map((t) => (
                  <div key={t.key}>
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 text-sm font-semibold text-slate-900">
                        {TASK_TITLES[t.key] ?? t.key}
                      </p>
                      {t.claimed ? (
                        <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                          <CheckIcon size={12} /> Claimed
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleClaimTask(t.key)}
                          disabled={!t.canClaim || claimingTask !== null}
                          className="flex shrink-0 items-center gap-1 rounded-full bg-blue-600 px-3 py-1.5 text-xs font-bold text-white disabled:bg-slate-200 disabled:text-slate-400"
                        >
                          <CoinIcon size={13} />
                          {claimingTask === t.key ? 'Claiming…' : `Claim ${t.coins}`}
                        </button>
                      )}
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${t.complete ? 'bg-emerald-500' : 'bg-gradient-to-r from-amber-400 to-orange-500'}`}
                          style={{ width: `${Math.min(100, (t.progress / t.target) * 100)}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-500">
                        {fmt(t.progress)}/{fmt(t.target)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              {taskError && (
                <p className="mt-3 text-center text-[13px] text-red-600">{taskError}</p>
              )}
            </div>
          )}

        </>
      ) : null}
    </div>
  );
}
