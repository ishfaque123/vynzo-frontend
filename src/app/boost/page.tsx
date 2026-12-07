'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import { buildLoginUrl, currentPageAsNext } from '@/lib/auth/requireLogin';
import { useInFrianzoAppChecked } from '@/lib/useInFrianzoApp';
import {
  fetchBoostConfig,
  fetchBoostPostPreview,
  fetchBoostReelPreview,
  boostPurposeLabel,
  boostErrorMessage,
  type BoostConfig,
} from '@/lib/api/boostApi';
import { fetchCoinBalance, createCoinsBoost, notifyCoinsChanged } from '@/lib/api/strikeApi';
import { firePopunderOnTap } from '@/lib/popunderOnTap';
import { openSmartLinkOnTap } from '@/lib/smartLinkOnTap';
import { CoinIcon } from '@/components/CoinBalance';
import { fetchUserPosts } from '@/lib/api/postApi';
import { fetchUserReels } from '@/lib/api/reelApi';
import Avatar from '@/components/Avatar';
import VerifiedBadge from '@/components/VerifiedBadge';
import { GlobeIcon } from '@/components/BoostBits';

// Boost page (web) — Coins-only Boost (owner order 2026-12-05):
// the old paid PKR Booster (EasyPaisa/JazzCash + screenshot +
// Transaction ID) was REMOVED entirely (Dec 5, 2026). Boost is now
// Coins-only for all countries: 200 Coins = a 1-hour Boost (owner
// Dec 5 00:11, "200 Coins 1 Hour"). Earn Coins on Daily Strike
// (/strike), then boost a post or reel from here. The boost starts
// right away — no payment, no waiting, no admin approval.
// The Coins cost/hours come from GET /api/boosts/config
// (coinsBoost); the fallback below mirrors the server config exactly
// and is used only if the payload field ever arrives empty.
//
// APP GATE (owner rule): this page exists ONLY inside the old Android
// app (frianzo-app WebView). Until the FrianzoNative bridge check has
// resolved it renders nothing; in a normal browser it redirects home.
//
// The old paid Booster is recoverable from git history if ever
// needed (commit 632a6a7a, "Boost: disable paid PKR …") — the paid
// code was deleted here, not lost.

const FALLBACK_PURPOSES = [
  { id: 'followers_gain', label: 'Followers Gain', description: 'Grow your profile followers.' },
  { id: 'views_gain', label: 'Views Gain', description: 'Get more views on this post or reel.' },
];
// The only goals that can be created (owner decision 2026-11-25):
// Followers, Views. A preset or server list that still names
// Business Promotion — or Clicks (a paid-only goal: a Coins Boost
// carries no link, and the server rejects 'clicks' for Coins) — is
// filtered out below, so the user can never pick it.
const VALID_PURPOSE_IDS = ['followers_gain', 'views_gain'];

// Same gradient classes the feed uses for coloured-background posts
// (PostCard's POST_BACKGROUND_CLASSES).
const POST_BACKGROUND_CLASSES: Record<string, string> = {
  sunset: 'bg-gradient-to-br from-orange-400 via-pink-500 to-purple-600',
  ocean: 'bg-gradient-to-br from-cyan-400 via-blue-500 to-indigo-600',
  violet: 'bg-gradient-to-br from-violet-500 via-fuchsia-500 to-pink-500',
  mint: 'bg-gradient-to-br from-emerald-300 via-teal-400 to-cyan-500',
  peach: 'bg-gradient-to-br from-yellow-300 via-orange-400 to-rose-500',
  night: 'bg-gradient-to-br from-slate-700 via-slate-900 to-black',
  rose: 'bg-gradient-to-br from-rose-400 via-red-500 to-pink-600',
  sky: 'bg-gradient-to-br from-sky-300 via-blue-400 to-indigo-500',
};

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

interface ChosenItem {
  contentType: 'post' | 'reel';
  contentId: string;
  text: string | null;
  imageUrl: string | null;
  backgroundStyle: string | null;
  authorName: string | null;
  authorAvatar: string | null;
  authorVerified: boolean;
  likeCount: number;
  commentCount: number;
  shareCount: number;
}

function itemFromPost(post: any, fallbackId: string): ChosenItem {
  return {
    contentType: 'post',
    contentId: post?.id || fallbackId,
    text: post?.content ?? null,
    imageUrl: post?.imageUrl ?? post?.imageThumbUrl ?? null,
    backgroundStyle: post?.backgroundStyle ?? null,
    authorName: post?.author?.displayName ?? null,
    authorAvatar: post?.author?.profilePictureUrl ?? null,
    authorVerified: !!post?.author?.isVerified,
    likeCount: post?.likeCount ?? 0,
    commentCount: post?.commentCount ?? 0,
    shareCount: post?.shareCount ?? 0,
  };
}

function itemFromReel(reel: any, fallbackId: string): ChosenItem {
  return {
    contentType: 'reel',
    contentId: reel?.id || fallbackId,
    text: reel?.caption ?? null,
    imageUrl: reel?.thumbnailUrl ?? null,
    backgroundStyle: null,
    authorName: reel?.author?.displayName ?? null,
    authorAvatar: reel?.author?.profilePictureUrl ?? null,
    authorVerified: !!reel?.author?.isVerified,
    likeCount: reel?.likeCount ?? 0,
    commentCount: reel?.commentCount ?? 0,
    shareCount: reel?.shareCount ?? 0,
  };
}

function BackIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 12H5" /><path d="M12 19l-7-7 7-7" />
    </svg>
  );
}
function CheckIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

function SmallPreviewCard({ item }: { item: ChosenItem }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
      {item.imageUrl && <img src={item.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />}
      <div className="min-w-0 flex-1">
        <span className="text-[11px] font-bold tracking-wide text-blue-600">{item.contentType === 'reel' ? 'REEL' : 'POST'}</span>
        <p className="mt-0.5 line-clamp-3 text-sm text-slate-900">
          {item.text && item.text.trim() ? item.text : item.contentType === 'reel' ? 'Your reel' : 'Your post'}
        </p>
      </div>
    </div>
  );
}

/** The full preview: the content as people will see it in the feed.
 *  A Coins Boost looks completely normal (owner rule, 2026-12-05) —
 *  no "Ad" label on boosted posts, so there is no link button here. */
function FullPreview({ item }: { item: ChosenItem }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-center gap-2.5">
        <Avatar url={item.authorAvatar} name={item.authorName || 'You'} />
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1">
            <span className="truncate text-sm font-bold text-slate-900">{item.authorName || 'You'}</span>
            {item.authorVerified && (
              <span className="shrink-0">
                <VerifiedBadge />
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 text-xs text-slate-500">
            <GlobeIcon size={12} />
            <span>Ad · Public</span>
          </div>
        </div>
      </div>

      {item.contentType === 'reel' ? (
        <div className="relative mt-2.5 overflow-hidden rounded-lg bg-black">
          {item.imageUrl ? (
            <img src={item.imageUrl} alt="" className="h-56 w-full object-cover" />
          ) : (
            <div className="flex h-56 w-full items-center justify-center text-sm text-white">Your reel</div>
          )}
          <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white">Reel</span>
        </div>
      ) : item.imageUrl ? (
        <img src={item.imageUrl} alt="" className="mt-2.5 max-h-80 w-full rounded-lg object-cover" />
      ) : item.backgroundStyle && item.text ? (
        <div className={`mt-2.5 flex min-h-[130px] items-center justify-center rounded-lg p-5 text-center ${POST_BACKGROUND_CLASSES[item.backgroundStyle] || 'bg-gradient-to-br from-cyan-400 via-blue-500 to-indigo-600'}`}>
          <span className="whitespace-pre-wrap text-[22px] font-bold leading-snug text-white">{item.text}</span>
        </div>
      ) : item.text ? (
        <p className="mt-2.5 whitespace-pre-wrap text-[15px] leading-snug text-slate-900">{item.text}</p>
      ) : null}

      {item.contentType === 'reel' && item.text && (
        <p className="mt-2 line-clamp-2 text-sm text-slate-800">{item.text}</p>
      )}

      <div className="flex items-center justify-around pb-1 pt-2.5 text-[13px] text-slate-500">
        <span>{fmt(item.likeCount)} Likes</span>
        <span>{fmt(item.commentCount)} Comments</span>
        <span>{fmt(item.shareCount)} Shares</span>
      </div>
    </div>
  );
}

function BoostPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { checked: appChecked, inApp } = useInFrianzoAppChecked();
  const { user, loading: authLoading } = useAuth();

  const paramType = params.get('type') === 'reel' ? 'reel' : 'post';
  const paramId = params.get('id');
  const presetPurpose = params.get('purpose');

  const [config, setConfig] = useState<BoostConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<ChosenItem | null>(null);
  const [choices, setChoices] = useState<ChosenItem[] | null>(null);
  const [purpose, setPurpose] = useState<string>(presetPurpose && VALID_PURPOSE_IDS.includes(presetPurpose) ? presetPurpose : 'views_gain');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // Coins Boost (Strike, owner order 2026-12-04): pay with Coins.
  // The cost/hours come from GET /api/boosts/config (coinsBoost) —
  // never hardcoded here. A Coins Boost is fixed: STRIKE_BOOST_HOURS
  // (1 hour) at STRIKE_BOOST_COINS_COST (200 Coins), starts right
  // away (no admin wait). It carries no link, so the Clicks goal is
  // not offered (the server rejects 'clicks' for Coins).
  const [coinBalance, setCoinBalance] = useState<number | null>(null);
  const [coinsSubmitted, setCoinsSubmitted] = useState(false);

  // App gate: a normal browser never sees this page.
  useEffect(() => {
    if (appChecked && !inApp) router.replace('/');
  }, [appChecked, inApp, router]);

  // Logged-out inside the app goes to login, returning to this page
  // after sign-in (?next= carries the full current URL, so a chosen
  // post/reel in the query string survives login). The app gate above
  // (browsers go home) is unchanged.
  useEffect(() => {
    if (inApp && !authLoading && !user) router.replace(buildLoginUrl(currentPageAsNext()));
  }, [inApp, authLoading, user, router]);

  async function loadConfig() {
    try {
      const r = await fetchBoostConfig();
      if (r.success && r.data) {
        setConfig(r.data);
        setConfigError(null);
      } else {
        setConfigError(r.error?.message || 'Could not load boost options');
      }
    } catch (e: any) {
      setConfigError(e?.message || 'Could not load boost options');
    }
  }

  useEffect(() => {
    if (inApp && user) void loadConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inApp, user]);

  // Strike Coins balance for the Coins Boost (same load as the boost
  // config). It refreshes after a Coins Boost too, via the
  // 'frianzo:coins-changed' event the submit handler fires.
  useEffect(() => {
    if (!inApp || !user) return;
    function loadCoins() {
      fetchCoinBalance().then((r) => {
        if (r.success && r.data && typeof r.data.coinBalance === 'number') {
          setCoinBalance(r.data.coinBalance);
        }
      }).catch(() => {});
    }
    loadCoins();
    window.addEventListener('frianzo:coins-changed', loadCoins);
    return () => window.removeEventListener('frianzo:coins-changed', loadCoins);
  }, [inApp, user]);

  // Preselected item (per-post / per-reel Boost button, or Boost
  // Again): load its full preview from the existing reads.
  useEffect(() => {
    if (!inApp || !user || !paramId) return;
    let cancelled = false;
    (async () => {
      try {
        if (paramType === 'reel') {
          const r = await fetchBoostReelPreview(paramId);
          const reel = r?.data?.reel;
          if (!cancelled && reel) setChosen(itemFromReel(reel, paramId));
        } else {
          const r = await fetchBoostPostPreview(paramId);
          const post = r?.data?.post;
          if (!cancelled && post) setChosen(itemFromPost(post, paramId));
        }
      } catch {
        // Preview is cosmetic; the flow still works without it.
        if (!cancelled) {
          setChosen({
            contentType: paramType,
            contentId: paramId,
            text: null,
            imageUrl: null,
            backgroundStyle: null,
            authorName: (user as any).displayName ?? null,
            authorAvatar: (user as any).profilePictureUrl ?? null,
            authorVerified: !!(user as any).isVerified,
            likeCount: 0,
            commentCount: 0,
            shareCount: 0,
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [inApp, user, paramId, paramType]);

  // Choose mode (profile Boost button): my own posts + reels, newest
  // first. Reposts are excluded — the backend rejects them; boost the
  // original instead.
  useEffect(() => {
    if (!inApp || !user || paramId) return;
    let cancelled = false;
    (async () => {
      const [postsRes, reelsRes] = await Promise.all([
        fetchUserPosts(user.username).catch(() => null),
        fetchUserReels(user.username).catch(() => null),
      ]);
      if (cancelled) return;
      const items: (ChosenItem & { createdAt: string })[] = [];
      for (const p of postsRes?.data?.posts || []) {
        if (p.originalPost) continue;
        items.push({ ...itemFromPost(p, p.id), createdAt: p.createdAt || '' });
      }
      for (const r of reelsRes?.data?.reels || []) {
        items.push({ ...itemFromReel(r, r.id), createdAt: r.createdAt || '' });
      }
      items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
      setChoices(items);
    })();
    return () => {
      cancelled = true;
    };
  }, [inApp, user, paramId]);

  const title = !chosen && !paramId ? 'Boost' : chosen?.contentType === 'reel' || (paramId && paramType === 'reel') ? 'Boost Reel' : 'Boost Post';

  function handleBack() {
    if (!paramId && chosen) {
      setChosen(null);
    } else {
      router.back();
    }
  }

  // Render nothing until the app check has resolved (no flash of Boost
  // UI in a browser); the redirect effect handles the browser case.
  if (!appChecked || !inApp) return null;
  if (authLoading || !user) return null;

  // Coins Boost pricing (from GET /api/boosts/config — the fallback
  // mirrors the server config exactly and is used only if the payload
  // field ever arrives empty). DECIDED (owner Dec 5 00:11, "200 Coins
  // 1 Hour"): 200 Coins = a 1-HOUR Boost. Declared here, before the
  // early returns below, because the Coins success screen uses it.
  const coinsBoost = config?.coinsBoost ?? { cost: 200, hours: 1 };
  const coinsCost = coinsBoost.cost;
  const coinsHours = coinsBoost.hours;
  const hasEnoughCoins = coinBalance !== null && coinBalance >= coinsCost;

  if (coinsSubmitted) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="flex items-center gap-1 border-b border-slate-100 px-1 py-1">
          <button type="button" onClick={() => router.back()} aria-label="Back" className="rounded-full p-2 text-slate-700">
            <BackIcon />
          </button>
          <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
        </div>
        <div className="flex flex-col items-center px-6 py-16 text-center">
          <span className="flex h-[88px] w-[88px] items-center justify-center rounded-full bg-green-100 text-green-600">
            <CheckIcon size={48} />
          </span>
          <p className="mt-4 text-base font-semibold text-slate-900">Your boost is live for {coinsHours} {coinsHours === 1 ? 'hour' : 'hours'}</p>
          <p className="mt-1 text-sm text-slate-500">{coinsCost} Coins used — it started right away, no waiting.</p>
          <Link href="/boost/my" className="mt-6 flex h-12 items-center rounded-full bg-blue-600 px-6 text-sm font-semibold text-white">
            My Boosts
          </Link>
          <Link href="/" className="mt-2 px-4 py-2 text-sm font-medium text-blue-600">
            Done
          </Link>
        </div>
      </div>
    );
  }

  const cfg = config;

  // Only the two creatable goals are ever offered — even if an old
  // server payload still lists Business Promotion or Clicks, they are
  // dropped here so the user can never pick them (the server rejects
  // them too; Clicks needs a link, and a Coins Boost carries none).
  const configPurposes = (cfg?.purposes?.length ? cfg.purposes : FALLBACK_PURPOSES).filter((p) => VALID_PURPOSE_IDS.includes(p.id));
  const purposes = configPurposes.length ? configPurposes : FALLBACK_PURPOSES;
  const selectedPurpose = purposes.find((p) => p.id === purpose);

  async function handleSubmit() {
    if (!chosen) return;
    // Coins Boost (Strike): no budget/duration to validate — the cost
    // is fixed and the server re-derives it. The boost starts
    // immediately (approved).
    if (!hasEnoughCoins) {
      setFormError('Not enough Coins — claim your daily Strike to earn more.');
      return;
    }
    // OWNER ORDER Dec 7 11:06 ("Claim aur Boost dono par"): the
    // Adsterra SmartLink (Smartlink_1, placement 32628651) opens ONCE
    // on the Boost click — the Popunder itself does not serve
    // (Adsterra-side issue, ticket #162555770). Opened synchronously
    // inside the tap handler, BEFORE the API call, so the browser
    // still counts it as the user's gesture. openSmartLinkOnTap opens
    // at most once per tap event — in the Frianzo app via the external
    // browser (owner order Dec 7 ~15:01 PKT, "Haan, app mein bhi
    // kholo"); if it does not open, the Boost still proceeds. It runs
    // FIRST, before the Popunder trigger below, so a Popunder failure
    // can never swallow the SmartLink open.
    // NOTE: this page is app-gated, so inApp is always true here and
    // this call always takes the in-app path (external browser).
    openSmartLinkOnTap(
      { kind: 'boost', contentType: chosen.contentType, contentId: chosen.contentId },
      inApp,
    );
    // OWNER ORDER Dec 5 00:18 ("Jesi hai Boost or click krrrei ga
    // fr wahi popunder Wala ad"): the Popunder ad (Popunder_1,
    // placement 32631302) shows ONCE on the Boost click — and ONLY
    // on this click. Fired synchronously inside the tap handler,
    // BEFORE the API call, so the browser still counts it as the
    // user's gesture. firePopunderOnTap is website-only (never in
    // the app — and this page is app-gated, so it effectively fires
    // only for website users; see REPORT.md) and fires at most once
    // per tap event; if it does not fire, the Boost still proceeds.
    firePopunderOnTap(
      { kind: 'boost', contentType: chosen.contentType, contentId: chosen.contentId },
      inApp,
    );
    setSubmitting(true);
    setFormError(null);
    try {
      const r = await createCoinsBoost({
        contentType: chosen.contentType,
        postId: chosen.contentType === 'post' ? chosen.contentId : null,
        reelId: chosen.contentType === 'reel' ? chosen.contentId : null,
        purpose,
      });
      if (r.success) {
        setCoinsSubmitted(true);
        notifyCoinsChanged();
      } else {
        setFormError(boostErrorMessage(r));
      }
    } catch (e: any) {
      setFormError(e?.message || 'Could not start the boost');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl pb-4">
      <div className="flex items-center gap-1 border-b border-slate-100 px-1 py-1">
        <button type="button" onClick={handleBack} aria-label="Back" className="rounded-full p-2 text-slate-700">
          <BackIcon />
        </button>
        <h1 className="truncate text-lg font-semibold text-slate-900">{title}</h1>
      </div>

      {cfg === null && configError === null ? (
        <div className="flex justify-center py-16" role="status" aria-label="Loading boost options">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
        </div>
      ) : configError !== null ? (
        <div className="flex flex-col items-center px-6 py-16 text-center">
          <p className="text-sm text-red-600">{configError}</p>
          <button
            type="button"
            onClick={() => {
              setConfigError(null);
              void loadConfig();
            }}
            className="mt-3 flex h-12 items-center rounded-full bg-blue-600 px-6 text-sm font-semibold text-white"
          >
            Retry
          </button>
        </div>
      ) : cfg !== null ? (
        <>
          {!chosen && paramId ? (
            <div className="flex justify-center py-16" role="status" aria-label="Loading">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
            </div>
          ) : !chosen ? (
            <div className="px-4 pt-4">
              <h2 className="text-base font-semibold text-slate-900">Choose a post or reel</h2>
              {choices === null ? (
                <div className="flex justify-center py-12" role="status" aria-label="Loading your posts">
                  <div className="h-7 w-7 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
                </div>
              ) : choices.length === 0 ? (
                <p className="pt-3 text-sm text-slate-500">You have no posts or reels to boost yet.</p>
              ) : (
                <div className="flex flex-col gap-2.5 pt-3">
                  {choices.map((item) => (
                    <button
                      key={`${item.contentType}:${item.contentId}`}
                      type="button"
                      onClick={() => setChosen(item)}
                      className="text-left"
                    >
                      <SmallPreviewCard item={item} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="px-4 pt-3">
                <p className="pb-2 text-xs font-semibold tracking-wide text-slate-500">PREVIEW — HOW PEOPLE WILL SEE IT</p>
                <FullPreview item={chosen} />

                {/* Goal — ONE dropdown box (owner decision 2026-11-25):
                    tap it to see the goals: Followers Gain,
                    Views Gain. */}
                <h2 className="pt-5 text-[15px] font-bold text-slate-900">Choose your goal</h2>
                <div className="pt-2.5">
                  <div className="relative">
                    <select
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      aria-label="Choose your goal"
                      className="w-full appearance-none rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-blue-600"
                    >
                      {purposes.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label || boostPurposeLabel(p.id)}
                        </option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </div>
                </div>
                {selectedPurpose?.description && (
                  <p className="pt-1.5 text-xs text-slate-500">{selectedPurpose.description}</p>
                )}

                {/* Coins Boost — fixed: the cost and the duration are
                    set by the Strike config, so there is no budget
                    slider and no duration to pick. */}
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[13px] font-bold text-slate-900">Coins Boost</h2>
                    <span className="flex items-center gap-1 text-sm font-bold text-slate-900">
                      <CoinIcon size={16} />
                      {fmt(coinsCost)} Coins
                    </span>
                  </div>
                  <p className="pt-1.5 text-xs text-slate-600">
                    Runs for {coinsHours} {coinsHours === 1 ? 'hour' : 'hours'} and starts right away — no payment, no waiting.
                  </p>
                </div>

                {/* Analysis */}
                <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3.5">
                  <h2 className="text-[13px] font-bold text-slate-900">Analysis</h2>
                  <p className="pt-1.5 text-xs text-slate-500">{chosen.contentType === 'reel' ? 'Reel' : 'Post'} insights so far</p>
                  <div className="flex gap-4 pt-1 text-[13px] text-slate-500">
                    <span>
                      <b className="text-slate-900">{fmt(chosen.likeCount)}</b> Likes
                    </span>
                    <span>
                      <b className="text-slate-900">{fmt(chosen.commentCount)}</b> Comments
                    </span>
                    <span>
                      <b className="text-slate-900">{fmt(chosen.shareCount)}</b> Shares
                    </span>
                  </div>
                </div>

                <p className="px-0.5 pt-3 text-[13px] text-slate-500">
                  Your {chosen.contentType === 'reel' ? 'reel' : 'post'} will appear in: <b className="text-slate-900">Home feed · Reels feed · Search</b>
                </p>

                {/* Payment — Coins only */}
                <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3.5">
                  <h2 className="text-[13px] font-bold text-slate-900">Payment summary</h2>
                  <div className="flex justify-between pt-2 text-[13px] text-slate-500">
                    <span>Coins Boost</span>
                    <span className="flex items-center gap-1 font-semibold text-slate-900">
                      <CoinIcon size={14} />
                      {fmt(coinsCost)} Coins
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 text-[13px] text-slate-500">
                    <span>Duration</span>
                    <span>
                      {coinsHours} {coinsHours === 1 ? 'hour' : 'hours'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 text-sm">
                    <span className="font-semibold text-slate-900">Your balance</span>
                    <span className="flex items-center gap-1">
                      <CoinIcon size={15} />
                      <b className={hasEnoughCoins ? 'text-slate-900' : 'text-red-600'}>
                        {coinBalance === null ? '…' : fmt(coinBalance)} Coins
                      </b>
                    </span>
                  </div>
                  {coinBalance !== null && !hasEnoughCoins && (
                    <p className="pt-2 text-[13px] text-red-600">
                      Not enough Coins — you need {fmt(coinsCost)}. Claim your daily Strike to earn more.
                    </p>
                  )}

                  <h3 className="pt-4 text-[13px] font-bold text-slate-900">Pay with</h3>
                  <div className="flex flex-col gap-2.5 pt-2.5">
                    {/* Coins (Strike): the cost and your balance are
                        shown BEFORE confirming — ChatGPT's
                        recommendation. The boost is a fixed 1-hour
                        Boost, starts right away. */}
                    <div className="w-full rounded-xl border border-amber-500 bg-amber-50 p-4">
                      <div className="flex items-center gap-2">
                        <CoinIcon size={20} />
                        <span className="min-w-0 flex-1 truncate text-base font-semibold text-slate-900">Coins</span>
                        <span className="shrink-0 text-amber-600">
                          <CheckIcon size={22} />
                        </span>
                      </div>
                      <span className="mt-1 block text-xs text-slate-500">
                        {fmt(coinsCost)} Coins for {coinsHours} {coinsHours === 1 ? 'hour' : 'hours'} — starts right away, no payment.
                      </span>
                      <span className="mt-1 block text-sm font-semibold text-slate-900">
                        Your balance: {coinBalance === null ? '…' : `${fmt(coinBalance)} Coins`}
                      </span>
                      {coinBalance !== null && !hasEnoughCoins && (
                        <Link href="/strike" className="mt-1 block text-xs font-semibold text-blue-600">
                          Earn Coins on Daily Strike →
                        </Link>
                      )}
                    </div>
                  </div>
                  {formError && <p className="pt-2.5 text-[13px] text-red-600">{formError}</p>}
                </div>
              </div>

              <div className="sticky bottom-0 mt-4 border-t border-slate-100 bg-white p-4">
                <button
                  type="button"
                  disabled={!hasEnoughCoins || submitting}
                  onClick={() => void handleSubmit()}
                  className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-blue-600 text-base font-semibold text-white disabled:bg-slate-300"
                >
                  {submitting
                    ? 'Sending…'
                    : (<><CoinIcon size={20} /> Boost with {fmt(coinsCost)} Coins</>)}
                </button>
                {coinBalance !== null && !hasEnoughCoins && (
                  <p className="pt-2 text-center text-[13px] text-red-600">
                    You need {fmt(coinsCost)} Coins — you have {fmt(coinBalance)}. Claim your daily Strike to earn more.
                  </p>
                )}
              </div>
            </>
          )}
        </>
      ) : null}
    </div>
  );
}

export default function BoostRoute() {
  return (
    <Suspense fallback={null}>
      <BoostPage />
    </Suspense>
  );
}
