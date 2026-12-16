const API_URL = process.env.NEXT_PUBLIC_API_URL;

// Strike (7-day daily streak) + Coins (owner order 2026-12-04).
// The schedule and the Boost cost come from GET /api/strike/status
// and are NEVER hardcoded in the UI — the server re-derives them
// from src/config/strike.ts. Error responses keep their `error.code`
// so callers can map the known codes to clear user messages.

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

// A network-level failure (slow/dead connection, server restarting)
// makes fetch throw a TypeError like "Failed to fetch" — that raw
// browser text must never reach the user (owner screenshot
// 2026-12-15). Callers show this short message instead.
export const STRIKE_NETWORK_ERROR_MESSAGE = 'Internet is slow. Please try again.';

export function isStrikeNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /failed to fetch|network|load failed/i.test(message);
}

// Friendly message for a thrown error: network failures get the
// short internet message, anything else keeps its own message with
// a plain fallback. Never returns "Failed to fetch".
export function strikeThrownErrorMessage(error: unknown, fallback: string): string {
  if (isStrikeNetworkError(error)) return STRIKE_NETWORK_ERROR_MESSAGE;
  const message = error instanceof Error ? error.message : '';
  return message && !/failed to fetch/i.test(message) ? message : fallback;
}

// One automatic retry after a short wait, ONLY when the request
// never got a response (network throw). HTTP error responses are
// returned as-is and never retried. Safe for the claim POSTs: the
// server claim is idempotent per day/week, so if the first attempt
// actually landed but its response was lost, the retry comes back
// STRIKE_ALREADY_CLAIMED / TASK_ALREADY_CLAIMED instead of paying
// twice, and the page refreshes to the claimed state.
export async function retryOnceOnNetworkError<T>(
  attempt: () => Promise<T>,
  delayMs = 2000,
): Promise<T> {
  try {
    return await attempt();
  } catch (error) {
    if (!isStrikeNetworkError(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return attempt();
  }
}

export interface StrikeDay {
  day: number;
  coins: number;
  state: 'claimed' | 'today' | 'upcoming';
}

export interface StrikeStatus {
  coinBalance: number;
  streak: number;
  bestStreak: number;
  totalClaims: number;
  todayClaimed: boolean;
  canClaim: boolean;
  currentDay: number;
  coinsForToday: number;
  cycleComplete: boolean;
  willRestart: boolean;
  days: StrikeDay[];
  boostCost: number;
  // Duration of a Coins Boost, in HOURS (owner Dec 5 00:11, "200
  // Coins 1 Hour"). The Strike page shows it as "200 Coins = 1-hour
  // Boost".
  boostHours: number;
}

export async function fetchStrikeStatus(): Promise<any> {
  return retryOnceOnNetworkError(async () => {
    const res = await fetch(`${API_URL}/api/strike/status`, { credentials: 'include', cache: 'no-store' });
    return readJson(res);
  });
}

export async function fetchCoinBalance(): Promise<any> {
  const res = await fetch(`${API_URL}/api/strike/balance`, { credentials: 'include', cache: 'no-store' });
  return readJson(res);
}

export async function claimStrike(): Promise<any> {
  return retryOnceOnNetworkError(async () => {
    const res = await fetch(`${API_URL}/api/strike/claim`, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
    });
    return readJson(res);
  });
}

// Spend Coins on a Boost. The boost starts immediately (approved, no
// admin wait) for STRIKE_BOOST_HOURS — 1 hour (owner Dec 5 00:11,
// "200 Coins 1 Hour"). See createCoinsBoost in the backend. Only
// Followers Gain and Views Gain are offered for Coins (a Clicks boost
// needs a link; the Coins flow is link-free).
export async function createCoinsBoost(body: {
  contentType: 'post' | 'reel';
  postId?: string | null;
  reelId?: string | null;
  purpose: string;
}): Promise<any> {
  const res = await fetch(`${API_URL}/api/strike/boost`, {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return readJson(res);
}

// Refresh every Coins display on the page (header pill, profile
// name pill, strike page) after a claim or a Coins Boost, so the
// balance never looks stale.
export function notifyCoinsChanged() {
  try {
    window.dispatchEvent(new CustomEvent('frianzo:coins-changed'));
  } catch {
    // Non-browser (SSR) — nothing to refresh.
  }
}

export function strikeErrorMessage(result: any): string {
  const code = result?.error?.code;
  switch (code) {
    case 'STRIKE_ALREADY_CLAIMED':
      return 'You already claimed today. Come back tomorrow.';
    case 'TASK_NOT_COMPLETE':
      return 'Task is not complete yet.';
    case 'TASK_ALREADY_CLAIMED':
      return 'You already claimed this task this week.';
    case 'INSUFFICIENT_COINS':
      return 'Not enough Coins — claim your daily Strike to earn more.';
    case 'BOOST_ALREADY_ACTIVE_OR_PENDING':
      return 'This post already has a boost request pending or running.';
    case 'BOOST_LIMIT_REACHED':
      return 'You already have 3 boosts running. Wait for one to finish before starting another.';
    case 'BOOST_COUNTRY_NOT_ELIGIBLE':
      // Only the PAID Boost is Pakistan-only. A Coins Boost never
      // returns this error (Coins Boosts are for all countries).
      return 'Paid Boost is available for users in Pakistan only.';
    case 'FORBIDDEN':
      return 'You can only boost your own posts and reels.';
    case 'POST_NOT_PUBLIC':
      return 'Only public posts can be boosted.';
    case 'REPOST_NOT_BOOSTABLE':
      return 'Reposts cannot be boosted — boost the original post instead.';
    default: {
      const message = result?.error?.message;
      if (typeof message === 'string' && /failed to fetch/i.test(message)) {
        return STRIKE_NETWORK_ERROR_MESSAGE;
      }
      return message || 'Something went wrong. Please try again.';
    }
  }
}

// Weekly Challenge tasks (owner order 2026-12-14): progress resets
// every Monday; each completed task can be claimed on any day of the
// week, once per week. Targets and Coins come from the server and
// are never hardcoded in the UI.
export interface WeeklyTask {
  key: string;
  target: number;
  coins: number;
  progress: number;
  complete: boolean;
  claimed: boolean;
  canClaim: boolean;
}

export interface WeeklyTasksStatus {
  weekStart: string;
  weekEnd: string;
  coinBalance: number;
  tasks: WeeklyTask[];
}

export async function fetchWeeklyTasks(): Promise<any> {
  return retryOnceOnNetworkError(async () => {
    const res = await fetch(`${API_URL}/api/strike/tasks`, { credentials: 'include', cache: 'no-store' });
    return readJson(res);
  });
}

export async function claimWeeklyTask(key: string): Promise<any> {
  return retryOnceOnNetworkError(async () => {
    const res = await fetch(`${API_URL}/api/strike/tasks/${encodeURIComponent(key)}/claim`, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
    });
    return readJson(res);
  });
}

// Welcome Back 100 Coins (owner order 2026-12-16): one-time gift for
// users inactive 7+ days. Availability and amount come from the
// server; the claim is lifetime-once and atomic server-side, so the
// network retry below can never pay twice (a landed-but-lost claim
// returns WELCOME_BACK_NOT_AVAILABLE on the retry).
export async function fetchWelcomeBackStatus(): Promise<any> {
  const res = await fetch(`${API_URL}/api/strike/welcome-back`, { credentials: 'include', cache: 'no-store' });
  return readJson(res);
}

export async function claimWelcomeBack(): Promise<any> {
  return retryOnceOnNetworkError(async () => {
    const res = await fetch(`${API_URL}/api/strike/welcome-back/claim`, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
    });
    return readJson(res);
  });
}
