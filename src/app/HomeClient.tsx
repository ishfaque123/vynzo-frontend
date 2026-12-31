'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth/useAuth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fetchFeed, fetchContentMix } from '@/lib/api/postApi';
import { fetchReelsConfig, fetchReelFeed } from '@/lib/api/reelApi';
import { fetchReferralsList } from '@/lib/api/payoutApi';
import { getOfflineFeed, saveOfflineFeed } from '@/lib/offline/feedCache';
import { readFeedSnapshot, saveFeedSnapshot } from '@/lib/offline/feedSnapshot';
import { fetchComments, addComment } from '@/lib/api/commentApi';
import { makeOptimisticComment, insertOptimisticComment, replaceOptimisticComment, removeOptimisticComment } from '@/lib/optimisticComment';
import { playCommentSound } from '@/lib/sounds';
import ShareModal from '@/components/ShareModal';
import CommentsModal from '@/components/CommentsModal';
import PostCard from '@/components/PostCard';
import { setPendingComposeImage } from '@/lib/pendingComposeImage';
import { takePendingNewPost } from '@/lib/pendingNewPost';
import { setPendingReelVideo } from '@/lib/pendingReelVideo';
import StatusBar from '@/components/StatusBar';
import PostingBar from '@/components/PostingBar';
import SkeletonPostCard from '@/components/SkeletonPostCard';
import SkeletonFeedTop from '@/components/SkeletonFeedTop';
import FeedReelCard from '@/components/FeedReelCard';
import PeopleYouMayKnowSection from '@/components/PeopleYouMayKnowSection';
import HouseAdCard from '@/components/HouseAdCard';
import Avatar from '@/components/Avatar';
import { useRequireLogin } from '@/lib/auth/requireLogin';
import { clearGuestFeedCache } from '@/lib/guestCache';
import { readGuestSeenPostIds, addGuestSeenPostIds, resetGuestSeenPostIds } from '@/lib/guestSeen';
import { pickInterestBoxPostIds } from '@/lib/interestFeedback';

// NAVIGATION MEMORY (2026-11-19, return rule tightened 2026-12-13):
// the home feed keeps its loaded state in module scope, so leaving for
// Reels/Profile/Notifications and coming back restores the exact list,
// order and scroll position. A return is NOT a refresh: it never
// refetches, never shows a skeleton over the remembered list, and
// never replaces/reorders it after a delay. New posts arrive only on
// a manual refresh (Home tap while on /, pull-to-refresh, browser
// reload / cold open). Seen-post removal therefore also happens only
// at a real refresh, never on return.
type FeedMemory = {
  userId: string;
  posts: any[];
  reels: any[];
  reelEvery: number;
  reelsHasMore: boolean;
  offset: number;
  hasMore: boolean;
  scrollY: number;
  savedAt: number;
};
let feedMemory: FeedMemory | null = null;

function PlusIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

// REEL AUTHOR DIVERSITY (2026-11-11): author id of a home-feed reel object.
// The backend returns userId at the top level and author.id inside author;
// fall back to the reel id itself (unique, so it never blocks the greedy).
function reelAuthorOf(r: any): string {
  return r?.userId ?? r?.author?.id ?? r?.id ?? '';
}

// True only for a hard browser reload of this document (not SPA
// navigation, not first load). Used by the swap rule: reload is a
// manual refresh, so the fresh page must replace the snapshot even
// though scroll restoration marked the user as scrolled.
function isDocumentReload(): boolean {
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (nav) return nav.type === 'reload';
    return (performance as any).navigation?.type === 1;
  } catch {
    return false;
  }
}

export default function HomePage({
  initialPosts,
  initialHasMore,
}: {
  initialPosts?: any[];
  initialHasMore?: boolean;
} = {}) {
  const { user, loading, isAuthenticated, offline } = useAuth();
  const router = useRouter();
  const requireLogin = useRequireLogin();
  // Guest feed (2026-11-29, phase 1): when there is no signed-in user,
  // the feed still loads, under the dedicated 'guest' cache identity.
  // A guest snapshot/cache must NEVER paint into a later logged-in
  // session (or vice versa) — every cache, snapshot and memory key
  // below uses viewerId, never a bare user id.
  const viewerId = user?.id ?? 'guest';
  const viewerIdRef = useRef(viewerId);
  viewerIdRef.current = viewerId;
  const [posts, setPosts] = useState<any[]>(initialPosts ?? []);
  // Interest box placement (owner order 2026-12-20): every 20th
  // stranger post carries it; guests, friends and followed authors
  // never do. Recomputed only when the post list or viewer changes.
  const interestBoxPostIds = useMemo(
    () => pickInterestBoxPostIds(posts, user?.username),
    [posts, user?.username],
  );
  const [reels, setReels] = useState<any[]>([]);
  // Adaptive feed mix: how often reels are injected among posts, based on the
  // user's actual consumption (reelRatio 0..1 from /api/posts/content-mix).
  const [reelEvery, setReelEvery] = useState(2);
  // REEL REPEAT FIX (2026-11-10): whether the backend still has reels
  // beyond the loaded set. Set from the first reel page's hasMore and
  // from each pagination fetch; false stops further reel requests.
  const [reelsHasMore, setReelsHasMore] = useState(true);
  // Reels section skeleton gate: false until the first reels fetch settles
  // (success or failure). While false the section slot shows the fixed-size
  // skeleton; once true, fewer than 3 reels hides the section instead of
  // leaving a skeleton on screen forever.
  const [reelsSettled, setReelsSettled] = useState(false);
  const loadingReelsRef = useRef(false);
  const referralUsernamesRef = useRef<Set<string>>(new Set());
  const [feedLoading, setFeedLoading] = useState(!(initialPosts && initialPosts.length > 0));
  const [feedError, setFeedError] = useState(false);
  const [offset, setOffset] = useState(initialPosts?.length ?? 0);
  const [hasMore, setHasMore] = useState(initialHasMore ?? true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedOffline, setFeedOffline] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [autoRetrying, setAutoRetrying] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Which user's instant-open snapshot has been applied during render
  // (see the render-phase block further down). Tracked per user id so
  // an account change re-applies the correct account's snapshot.
  const [snapshotUserId, setSnapshotUserId] = useState<string | null>(null);
  const autoRetryCountRef = useRef(0);
  const autoRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, any[]>>({});
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<{ postId: string; commentId: string; name: string } | null>(null);
  const [shareModalPost, setShareModalPost] = useState<string | null>(null);
  const commentsSeqRef = useRef<Record<string, number>>({});
  // CACHE-FIRST STARTUP (2026-11-19): whether the on-screen list was
  // painted from the localStorage snapshot (see the render-phase block
  // further down), and whether the user has scrolled away from the top
  // since. Together they drive the swap rule in loadFeed(): a fresh
  // first page replaces the painted list only while the user is still
  // at the top; once they are reading, the list is never yanked away —
  // the fresh page is saved to the caches for the next open instead.
  // A manual refresh (forceSwapRef) is the one exception: it always
  // swaps, because the user explicitly asked for fresh.
  const paintedSnapshotRef = useRef(false);
  const userScrolledRef = useRef(false);
  const ignoreScrollUntilRef = useRef(0);
  // STALE-FEED FIX (2026-11-28): a manual refresh is an explicit
  // "show me fresh" — it must win over the don't-yank swap rule even
  // if the user scrolled while the load was in flight. Set by
  // handleManualRefresh, consumed (and cleared) by loadFeed's swap
  // branch and finally block.
  const forceSwapRef = useRef(false);
  // RELOAD SETTLED-FEED FIX + APP COLD-OPEN FIX (2026-12-14): the
  // first successful load of a document may swap over the painted
  // snapshot / restored scroll position. That covers a hard browser
  // reload AND an app cold open (navigation type 'navigate', where
  // the snapshot repainted and scroll restoration marked the user as
  // scrolled, so the fresh rotated page never replaced it). One-shot:
  // later background loads in the same document obey the normal
  // don't-yank rule. SPA returns never reach loadFeed (feedMemory
  // short-circuits the init effect, the online handler returns early
  // on a remembered list), so the return rule is untouched.
  const initialSwapConsumedRef = useRef(false);
  // STALE-FEED FIX (2026-11-28): ids of posts the user created or
  // edited in this session. The merge-out in loadFeed() never drops
  // these: a just-published post may not be on the server's fresh
  // first page yet, and a just-edited post must stay visible after
  // its edit.
  const locallyChangedPostIdsRef = useRef<Set<string>>(new Set());
  const loadInFlightRef = useRef(false);
  // RELOAD/EMPTY-FEED FIX (2026-11-29): a manual refresh that lands
  // while a load is already in flight. loadFeed() early-returns on
  // the in-flight check, and the in-flight load's finally block clears
  // forceSwapRef unused (it may have already passed its swap check, or
  // be a keepList load, which never swaps) — so the user's
  // pull-to-refresh was silently swallowed. Set here when a manual
  // refresh is dropped on an in-flight load; loadFeed's finally block
  // re-runs the load with forceSwapRef set.
  const refreshQueuedRef = useRef(false);
  const didInitRef = useRef(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // FB-style background auto-retry for a failed first load: up to 3 further
  // attempts (3s, 8s, 15s backoff). Manual Retry resets the counter.
  // Cached posts are never cleared by a failure, so retries run behind them.
  function scheduleAutoRetry() {
    if (autoRetryCountRef.current >= 3) return;
    const delays = [3000, 8000, 15000];
    const delay = delays[autoRetryCountRef.current];
    autoRetryCountRef.current += 1;
    setAutoRetrying(true);
    if (autoRetryTimerRef.current) clearTimeout(autoRetryTimerRef.current);
    autoRetryTimerRef.current = setTimeout(() => {
      setAutoRetrying(false);
      void loadFeed(true);
    }, delay);
  }
  useEffect(() => {
    return () => {
      if (autoRetryTimerRef.current) clearTimeout(autoRetryTimerRef.current);
    };
  }, []);

  // Prepend the just-published post held by pendingNewPost
  // (Facebook/Instagram behavior). loadFeed() calls this on every load;
  // the 'frianzo:post-published' listener below calls it when a
  // background upload finishes while this feed is already on screen —
  // the normal case now that the composer hands the upload off and
  // navigates here before the upload completes.
  function prependPendingPost() {
    const pendingPost = takePendingNewPost();
    if (!pendingPost) return;
    // The post was just published in this session: protect it from the
    // merge-out in loadFeed() — the server's fresh first page may not
    // contain it yet (upload still in flight), and dropping it would
    // make a just-published post vanish from the feed.
    if (pendingPost.id) locallyChangedPostIdsRef.current.add(pendingPost.id);
    setPosts((prev: any[]) => {
      if (prev.some((p: any) => p.id === pendingPost.id)) return prev;
      return [pendingPost, ...prev];
    });
  }

  // STALE-FEED FIX (2026-11-28): tell the native app that a feed load
  // has finished (success or failure), so the pull-to-refresh spinner
  // hides only once fresh data is actually in. The native side listens
  // for this event via the FrianzoNative bridge (forwarder installed in
  // MainActivity.onPageFinished) and keeps a 60-second backstop, so a
  // missed event can never leave the spinner up forever. Harmless on
  // the web: nothing listens for it there.
  function notifyRefreshDone() {
    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('frianzo:refresh-done'));
      }
    } catch {
      // Dispatching must never break the feed load.
    }
  }

  async function loadFeed(isAutoRetry = false, keepList = false) {
    prependPendingPost();
    // Guest feed: no user is required to load. Guests get the
    // unpersonalised public feed (GET /api/posts is optionalAuth); the
    // reels/content-mix calls below simply come back empty/failed for
    // them, which the code already tolerates.
    // Never stack a second full load on top of one already running:
    // overlapping triggers (mount, online event, auto-retry) collapse
    // into the single in-flight load. EXCEPTION (2026-11-29): a manual
    // refresh is an explicit "show me fresh" — if one lands while a load
    // is in flight, remember it (refreshQueuedRef) instead of dropping
    // it: the in-flight load may have already passed its swap check, or
    // be a keepList load that never swaps, so forceSwapRef would
    // otherwise be cleared unused in its finally block.
    if (loadInFlightRef.current) {
      if (forceSwapRef.current) refreshQueuedRef.current = true;
      return;
    }
    // Captured before the swap branch clears it: only a manual refresh
    // may remove seen/stale posts from the visible list (2026-12-13).
    const isManualRefresh = forceSwapRef.current;
    const loadViewerId = viewerId;
    loadInFlightRef.current = true;
    if (!isAutoRetry) {
      autoRetryCountRef.current = 0;
      setAutoRetrying(false);
      if (autoRetryTimerRef.current) clearTimeout(autoRetryTimerRef.current);
    }
    setFeedError(false);
    setLoadMoreError(false);

    // Cache-first startup: show the last successful feed immediately when
    // available. Network refresh happens afterwards, so reopening the app
    // does not force the user through a skeleton every time. When the
    // localStorage snapshot was already painted during render (see the
    // render-phase block below), skip this IndexedDB paint: the snapshot
    // is the same first page, read synchronously, and painting the
    // IndexedDB copy over it would only swap one cached list for another
    // before the network answer arrives. The IndexedDB copy is still
    // read for the offline early-return below.
    // RELOAD FIX (2026-11-29): skip this paint too when the server
    // already rendered the first page (initialPosts) — the same guard
    // the render-phase snapshot block uses. The SSR page is always
    // fresher than the up-to-30-minute-old cache, and painting the
    // cache over it is exactly how a scrolled reload kept showing the
    // same posts: the fresh SSR page was on screen, the old cache
    // overwrote it, and the swap rule then refused to put the fresh
    // page back. When SSR has no page (fetch failed), the cache still
    // paints exactly as before.
    let cachedPosts: any[] | null = null;
    try {
      const cached = await getOfflineFeed(viewerId);
      if (cached?.posts?.length) {
        cachedPosts = cached.posts;
        if (!paintedSnapshotRef.current && !(initialPosts && initialPosts.length > 0)) {
          setPosts(cached.posts);
          setHasMore(!!cached.hasMore);
          setOffset(cached.posts.length);
          setFeedOffline(false);
          setFeedLoading(false);
        }
      } else if (posts.length === 0 && !paintedSnapshotRef.current) {
        setFeedLoading(true);
      }
    } catch {
      if (posts.length === 0 && !paintedSnapshotRef.current) setFeedLoading(true);
    }

    if ((offline || feedOffline) && !navigator.onLine) {
      if (cachedPosts?.length) {
        setFeedOffline(true);
        setHasMore(false);
      } else if (posts.length === 0) {
        setFeedError(true);
      }
      setFeedLoading(false);
      loadInFlightRef.current = false;
      // No reels fetch is attempted on this offline path, so the reels
      // section skeleton must retire here instead of spinning forever
      // over the cached posts (ChatGPT review fix, 2026-12-14).
      setReelsSettled(true);
      // The load "completed" (offline, showing cache): clear the manual
      // refresh flag so it cannot leak into a later background load, and
      // tell the native spinner the load is done.
      forceSwapRef.current = false;
      notifyRefreshDone();
      return;
    }

    try {
      // SIGNED-FEED SLOW FIX (2026-12-14): posts must paint as soon as
      // the posts request answers. The old Promise.all also waited for
      // the reels page (measured 7-10s guest, slower signed-in) and the
      // content-mix call, so a healthy 2-3s posts response still left
      // the owner on the skeleton / "Connection is slow" screen.
      // Reels and mix now update in the background when they arrive.
      // First page also gets a 15s timeout with NO immediate abort
      // retry: the old 30s + instant retry meant one load could hold
      // the screen for 60s and double the load on a struggling server;
      // scheduleAutoRetry's 3s/8s/15s backoff is the retry path.
      // Friends + referrals first (owner order 2026-12-29): a new reel
      // from a friend/followed creator or a referred user must land
      // straight in the home Feed, not wait behind popular reels.
      // The following feed is chronological, so merging it guarantees
      // their newest uploads are in the pool even when the For You
      // ranking buried them; referrals are matched by username.
      // POSTS-FIRST REFRESH (2026-12-31): the secondary requests
      // (reels, following reels, referrals, content-mix) used to start
      // at the same moment as the posts request, so five requests
      // fought over one slow connection and the posts answer — the
      // only one the refresh spinner waits for — arrived late. They
      // now wait behind a gate that opens when the posts request
      // settles (success or failure, see the fetchFeed call below),
      // or after 2.5s at the latest so the reels section is never
      // held back for long on a fast connection. Nothing about the
      // responses or their handling changes; only the start time
      // moves. A secondary failure still cannot fail the refresh:
      // every call below keeps its existing .catch().
      let releaseSecondaryRequests: () => void = () => {};
      const secondaryGate = new Promise<void>((resolve) => {
        let released = false;
        releaseSecondaryRequests = () => {
          if (released) return;
          released = true;
          resolve();
        };
        setTimeout(releaseSecondaryRequests, 2500);
      });
      const reelPromise = secondaryGate.then(() => Promise.all([
        fetchReelFeed(0).catch(() => ({ success: false, data: { reels: [] } } as any)),
        fetchReelFeed(0, 'following').catch(() => ({ success: false, data: { reels: [] } } as any)),
        fetchReferralsList().catch(() => ({ success: false, data: null } as any)),
      ]));
      // Attach the reels handler immediately, not after the posts
      // await below: if the posts fetch throws, the old placement
      // never attached it and reelsSettled stayed false forever
      // (skeleton stuck). Reels still paint in the background.
      void reelPromise.then(([reelPage1, followingPage, referralsRes]: any[]) => {
        if (viewerIdRef.current !== loadViewerId) return;
      const reelPool = new Map<string, any>();
      for (const page of [reelPage1, followingPage]) {
        if (page.success) for (const r of page.data?.reels || []) reelPool.set(r.id, r);
      }
      const referralUsernames = new Set<string>(
        (referralsRes?.success ? referralsRes.data?.referrals || [] : [])
          .map((r: any) => r?.username).filter((u: any) => typeof u === 'string')
      );
      const followingIds = new Set<string>(
        (followingPage?.success ? followingPage.data?.reels || [] : []).map((r: any) => r.id)
      );
      referralUsernamesRef.current = referralUsernames;
      // Owner final order 2026-12-29: Feed reels ONLY from referrals
      // and same-city creators. Everything else is filtered out.
      const isPriority = (r: any) =>
        referralUsernames.has(r.author?.username) || r.sameCity === true;
      const ageMs = (r: any) => Date.now() - new Date(r.createdAt).getTime();
      const sortedReels = [...reelPool.values()].filter(isPriority).sort((a, b) => {
        // Fresh (<48h) friend/referral uploads first, newest first.
        const aFresh = isPriority(a) && ageMs(a) < 48 * 3600000 ? 1 : 0;
        const bFresh = isPriority(b) && ageMs(b) < 48 * 3600000 ? 1 : 0;
        if (aFresh !== bFresh) return bFresh - aFresh;
        if (aFresh && bFresh) return ageMs(a) - ageMs(b);
        const aFriend = isPriority(a) ? 1 : 0;
        const bFriend = isPriority(b) ? 1 : 0;
        if (aFriend !== bFriend) return bFriend - aFriend;
        return (b.likeCount || 0) - (a.likeCount || 0);
      });
      // REEL AUTHOR DIVERSITY (2026-11-11): the backend diversifies, but
      // this client sort (friends-first, then likes) re-bunches one
      // author's reels together — a prolific author with high-like reels
      // lands back-to-back on page 1. Re-run the same greedy
      // no-same-author-back-to-back reorder after sorting, so the first
      // page keeps the friends/likes bias approximately (the greedy picks
      // the highest-ranked first, just skips same-author consecutively).
      // Same greedy rule as the posts diversity fix.
      const diversifiedReels: any[] = [];
      const remainingReels = [...sortedReels];
      while (remainingReels.length > 0) {
        let pickIdx = 0;
        if (diversifiedReels.length > 0) {
          const lastAuthor = reelAuthorOf(diversifiedReels[diversifiedReels.length - 1]);
          pickIdx = remainingReels.findIndex((r: any) => reelAuthorOf(r) !== lastAuthor);
          if (pickIdx === -1) pickIdx = 0;
        }
        diversifiedReels.push(remainingReels[pickIdx]);
        remainingReels.splice(pickIdx, 1);
      }
      if (!keepList) {
        setReels(diversifiedReels);
        // The first reel page reports whether more reels exist; a refresh
        // resets the pagination state along with the reel list.
        setReelsHasMore(reelPage1?.success ? !!reelPage1.data?.hasMore : true);
      }
      }).catch(() => null).finally(() => {
        // REELS SKELETON FIX (2026-12-14, ChatGPT review): settle in
        // finally, not only on success. A rejected/failed reels fetch
        // (or a throw while processing its page) must retire the
        // section skeleton and hide the section, never leave it
        // pulsing forever. Identity guard: a stale load must not
        // settle the skeleton for the account that replaced it; that
        // account's own load (or its offline path) settles it.
        if (viewerIdRef.current === loadViewerId) setReelsSettled(true);
      });
      void secondaryGate.then(() => fetchContentMix()).then((mixRes) => {
        if (viewerIdRef.current !== loadViewerId || keepList) return;
        if (mixRes?.success && typeof mixRes.data?.reelRatio === 'number') {
          const r = mixRes.data.reelRatio;
          // User-ordered 2026-10-17: MORE reels in feed.
          // Heavy reel watcher -> reel after every post; even low -> every 3.
          setReelEvery(r >= 0.6 ? 1 : r >= 0.3 ? 2 : 3);
        }
      }).catch(() => null);
      // GUEST SEEN ROTATION (2026-12-14): a guest has no server seen
      // set, so reload returned the identical deterministic first
      // page. Send the locally stored shown ids; the backend seeds
      // its seen set with them and rotates like signed-in SEEN RULE 2.
      // RELOAD SETTLED-FEED FIX (2026-12-14): the posts already on
      // screen (SSR first page for guests, localStorage snapshot for
      // signed-in) were NOT in the exclude set. On the first reload
      // after the guest-rotation deploy the stored set was still
      // empty, so the client fetch returned the identical page that
      // SSR had just painted and the settled feed looked unchanged;
      // signed-in snapshot posts below the fold likewise had no
      // recorded view yet. Everything currently shown counts as seen
      // for this fetch, for guest and signed-in alike.
      const onScreenIds = [...posts, ...(cachedPosts ?? [])]
        .map((post: any) => post?.id)
        .filter((id: any) => typeof id === 'string' && id.length > 0);
      // APP PULL-REFRESH ROTATION FIX (2026-12-14): keep the TOP
      // on-screen ids first in the 200 cap. The old slice(-200) over
      // [...posts, ...cachedPosts] dropped exactly the top page after
      // deep scrolling (loadMore accumulates the full list), so a
      // pull-to-refresh could return the same top posts it was meant
      // to rotate past. Guest: on-screen top first, stored seen fills
      // the rest of the cap.
      const guestSeenBefore = loadViewerId === 'guest'
        ? [...new Set([...onScreenIds, ...readGuestSeenPostIds()])].slice(0, 200)
        : [];
      if (loadViewerId === 'guest' && onScreenIds.length > 0) addGuestSeenPostIds(onScreenIds);
      const excludeIds = loadViewerId === 'guest' ? guestSeenBefore : [...new Set(onScreenIds)].slice(0, 200);
      // POSTS-FIRST REFRESH (2026-12-31): when posts are already on
      // screen (a manual refresh), a shorter 8s timeout stops the
      // pull-to-refresh spinner sooner on a slow connection; the old
      // posts stay visible and scheduleAutoRetry keeps trying behind
      // them, so a slow-but-alive connection still gets fresh posts
      // moments later. A first load with an empty screen keeps the
      // full 15s, because there the wait is the only chance to fill
      // the screen. Rate-limit (429) retries are also skipped when
      // posts are on screen: their 3s/7s/15s sleeps could hold the
      // spinner for ~25s, and the background auto-retry covers it.
      // The gate opens in .finally() so the secondary requests start
      // whether the posts request succeeded, failed, or threw.
      const hasPostsOnScreen = posts.length > 0 || (cachedPosts?.length ?? 0) > 0;
      const result = await fetchFeed(
        0,
        hasPostsOnScreen ? 8000 : 15000,
        0,
        hasPostsOnScreen ? 0 : 3,
        excludeIds,
      ).finally(() => releaseSecondaryRequests());
      // Account switched while this load was in flight: its results
      // belong to the previous identity — never paint or persist them
      // under the new one.
      if (viewerIdRef.current !== loadViewerId) return;
      if (result.success) {
        autoRetryCountRef.current = 0;
        setAutoRetrying(false);
        // SWAP RULE (2026-11-19): replace the on-screen list with the
        // fresh first page only while the user is still at the top.
        // If they already scrolled into the painted snapshot, keep
        // their list untouched — replacing it would yank away the post
        // they are reading. The fresh page is saved to both caches
        // either way, so the next open (or a manual refresh, which
        // resets the scroll flag) shows it.
        // STALE-FEED FIX (2026-11-28): a manual refresh is an explicit
        // "show me fresh" — forceSwapRef makes the swap win even if the
        // user scrolled while the load was in flight. The flag is
        // cleared here and again in the finally block, so it can never
        // leak into a later background load.
        let didSwap = false;
        // GUEST RELOAD ROTATION (2026-12-14): on a browser reload the
        // restored scroll position sets userScrolledRef, which blocked
        // this swap and left the painted snapshot (same posts) on
        // screen forever. A guest first load / manual refresh always
        // swaps in the rotated page; the signed-in return rule above
        // is untouched.
        const guestRotateSwap = loadViewerId === 'guest';
        // RELOAD SETTLED-FEED FIX + APP COLD-OPEN FIX (2026-12-14):
        // a browser reload and an app cold open are both "show me the
        // fresh top", not an in-app return. Scroll restoration set
        // userScrolledRef, so the painted snapshot stayed forever even
        // though the fresh rotated page had arrived. The first
        // successful load of this document therefore always swaps
        // (one-shot); SPA returns never reach here (feedMemory short-
        // circuits the init effect), so the return rule cannot break.
        const initialLoadSwap = !initialSwapConsumedRef.current;
        if (!keepList && (!userScrolledRef.current || forceSwapRef.current || guestRotateSwap || initialLoadSwap)) {
          didSwap = true;
          if (initialLoadSwap) initialSwapConsumedRef.current = true;
          if (initialLoadSwap && !isManualRefresh && (isDocumentReload() || userScrolledRef.current)) {
            // Fresh top, like manual refresh: drop the restored
            // scroll position that belonged to the snapshot page.
            userScrolledRef.current = false;
            try { window.scrollTo(0, 0); } catch { /* best-effort */ }
          }
          setPosts(result.data.posts);
          setHasMore(!!result.data.hasMore);
          setOffset(result.data.posts.length);
          forceSwapRef.current = false;
          // The manual refresh was honoured by this swap, so no queued
          // re-run is needed (see the finally block below).
          refreshQueuedRef.current = false;
        }
        // STALE-FEED FIX (2026-11-28) — MERGE-OUT: even when the full
        // swap is blocked, drop on-screen posts that the fresh first
        // page no longer contains. The server stops serving a post once
        // it has been seen or its boost has expired, so a post missing
        // here is stale by definition — keeping it is exactly how the
        // ended Ludo ad stayed on screen for hours. Posts the user
        // created or edited in this session are never dropped. When the
        // swap above ran, the list already IS the fresh page and this
        // is a no-op. Offset is left untouched: it counts posts the
        // server has already returned, not posts on screen.
        // EMPTY-FEED FIX (2026-11-29): the merge-out must NEVER be able
        // to leave the screen empty while the server returned posts.
        // The fresh page holds only unseen posts (SEEN RULE 2), so after
        // a scrolled load the on-screen list can share no ids with it
        // at all — the old code filtered everything out and the screen
        // showed "No posts yet" with no error. If the filtered list
        // would be empty while the fresh page is non-empty, fall through
        // to the fresh page instead. The stale-post removal above is
        // untouched in every non-empty case.
        const freshPosts = result.data.posts || [];
        const freshPostIds = new Set(freshPosts.map((p: any) => p.id));
        // RETURN RULE (2026-12-13): the merge-out below removes seen
        // posts, so it runs ONLY on a manual refresh. A background or
        // return load must leave the visible list exactly as it was —
        // this merge-out was the delayed replacement/jump on return.
        if (isManualRefresh) setPosts((prev: any[]) => {
          const kept = prev.filter(
            (p: any) => freshPostIds.has(p.id) || locallyChangedPostIdsRef.current.has(p.id),
          );
          if (kept.length === prev.length) return prev;
          if (kept.length === 0 && freshPosts.length > 0) return freshPosts;
          return kept;
        });
        setFeedOffline(false);
        // GUEST SEEN ROTATION: remember what the guest was just shown
        // so the next reload/refresh rotates past it. If every post
        // came back already-seen, the corpus is exhausted and the
        // backend used its never-empty fallback — restart the
        // rotation from this page instead of repeating it forever.
        if (loadViewerId === 'guest' && freshPosts.length > 0) {
          const freshIds = freshPosts.map((p: any) => p.id).filter(Boolean);
          const seenBefore = new Set(guestSeenBefore);
          if (guestSeenBefore.length > 0 && freshIds.every((id: string) => seenBefore.has(id))) {
            resetGuestSeenPostIds(freshIds);
          } else {
            addGuestSeenPostIds(freshIds);
          }
        }
        // Only persist the fresh page when it actually reached the
        // screen (swap/manual refresh). Persisting a background page
        // would make the next open show new posts the user never
        // asked to refresh into.
        if (didSwap || isManualRefresh) {
          // POSTS-FIRST REFRESH (2026-12-31): fresh posts are already
          // set on screen above, so stop the native pull-to-refresh
          // spinner now instead of after the IndexedDB cache write
          // below, which can be slow on a busy phone. The finally
          // block notifies again; a second event is harmless.
          notifyRefreshDone();
          await saveOfflineFeed(viewerId, result.data.posts, !!result.data.hasMore);
          saveFeedSnapshot(viewerId, result.data.posts, !!result.data.hasMore);
        }
      } else if (!keepList) {
        setFeedError(true);
        scheduleAutoRetry();
      }
    } catch {
      // With keepList the remembered feed is already on screen: a failed
      // background refresh changes nothing and shows no error.
      if (!keepList) {
        // Only a genuinely offline device falls back to the cached feed.
        // A request error while online is a normal load error (the existing
        // error/Retry state), never the end of the feed.
        const cached = !navigator.onLine ? await getOfflineFeed(viewerId) : null;
        if (cached?.posts?.length) {
          setPosts(cached.posts);
          setHasMore(false);
          setOffset(cached.posts.length);
          setFeedOffline(true);
        } else {
          setFeedError(true);
          scheduleAutoRetry();
        }
      }
    } finally {
      setFeedLoading(false);
      loadInFlightRef.current = false;
      // STALE-FEED FIX (2026-11-28): a failed load must not leave the
      // manual-refresh flag set for a later background load, and the
      // native spinner must hide once this load is over either way.
      forceSwapRef.current = false;
      notifyRefreshDone();
      // RELOAD/EMPTY-FEED FIX (2026-11-29): a manual refresh that landed
      // while this load was in flight was queued (see the in-flight
      // early-return above) instead of being dropped. Re-run the load
      // with the swap flag set, so the refresh the user asked for
      // actually happens. The re-run sets loadInFlightRef synchronously
      // before its first await, so it cannot stack on itself.
      if (refreshQueuedRef.current) {
        refreshQueuedRef.current = false;
        forceSwapRef.current = true;
        void loadFeed();
      }
    }
  }

  // IDENTITY CHANGE (2026-11-29, guest feed): when the viewer identity
  // changes — guest signs in, a user logs out, or the account switches —
  // drop the previous identity's in-memory feed (list + scroll position)
  // so no stale list can paint under the new identity, and evict the
  // guest caches when leaving the guest identity. The per-identity
  // snapshot/memory checks below are the second line of defence; this
  // reset is the first. A separate 'guest' cache key alone is not
  // enough without it.
  // RETURN FIX (2026-12-13 follow-up): useAuth starts every mount as
  // user=null/loading=true, so viewerId reads 'guest' before the cached
  // user resolves — that is "identity unknown", not a guest session.
  // Treating unknown->user as an identity change nulled feedMemory on
  // every return mount, so scroll restore never ran and the init effect
  // refetched + swapped the list seconds later. Only a change between
  // two SETTLED identities (guest->user, user->guest, user A->user B)
  // clears the memory; the first settled identity just records itself.
  const prevViewerIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (loading) return;
    if (prevViewerIdRef.current === null) {
      prevViewerIdRef.current = viewerId;
      return;
    }
    if (prevViewerIdRef.current === viewerId) return;
    const wasGuest = prevViewerIdRef.current === 'guest';
    prevViewerIdRef.current = viewerId;
    feedMemory = null;
    paintedSnapshotRef.current = false;
    // L2 (2026-11-29): didInitRef / userScrolledRef NEVER reset on auth
    // change — without this, a guest who scrolled and then signed in
    // without a reload kept didInitRef set, so the init effect below
    // returned early and the logged-in feed never ran its full swap:
    // the guest list stayed on screen under the new identity. Resetting
    // both here lets the init effect re-run loadFeed() for the new
    // viewer (with the swap allowed, since nothing has been scrolled
    // yet under this identity). The reset is safe on every identity
    // change (login, logout, account switch): each identity gets a
    // fresh first load, exactly as a hard navigation would give it.
    didInitRef.current = false;
    userScrolledRef.current = false;
    if (wasGuest) void clearGuestFeedCache();
  }, [viewerId, loading]);

  // READY SIGNAL (2026-11-29, guest feed): re-assert the app shell's
  // ready signal once the session check has settled and the feed is in
  // a final state for this load — posts on screen, the empty state, or
  // a retryable error. The layout-level AppReadySignal already fires
  // on mount; this covers the guest feed explicitly, so a slow or
  // failed client fetch can never trap the app under its splash.
  // It never blocks first paint: the SSR first page (or the skeleton)
  // is already visible by the time this runs.
  useEffect(() => {
    if (loading) return;
    try {
      document.documentElement.setAttribute('data-frianzo-ready', '1');
      (window as unknown as { __FRIANZO_READY__?: boolean }).__FRIANZO_READY__ = true;
    } catch {
      // Readiness signalling must never break the feed.
    }
  }, [loading, feedLoading, feedError]);

  useEffect(() => {
    // Guest feed: initialise once the session check has settled
    // (loading false), whether or not there is a user. Waiting for
    // `loading` matters: a merely cached user must not start the feed
    // under the wrong identity before fetchMe confirms who is signed in.
    if (loading || didInitRef.current) return;
    didInitRef.current = true;
    const mem = feedMemory;
    if (mem && mem.userId === viewerId && mem.posts.length) {
      // Returning to Home: the render-phase block below already painted
      // the remembered list. Put the scroll position back once the
      // content has height, and refetch only when the memory is stale
      // (quietly, keeping the list on screen).
      const y = mem.scrollY;
      if (y > 0) {
        // Restore exactly while the returning feed layout settles.
        // Images, stories and ads can change the page height well
        // after the first 1.5s, and reaching y once does not mean the
        // layout has finished moving. Keep correcting for up to 10s,
        // but stop after the scroll position and document height have
        // both stayed stable for 1.5s. Any real user gesture cancels
        // immediately, so this never fights the user.
        let cancelled = false;
        let timer: ReturnType<typeof setTimeout> | null = null;
        let raf = 0;
        const gestureEvents = ['wheel', 'touchstart', 'touchmove', 'pointerdown', 'keydown'] as const;
        const cleanup = () => {
          cancelled = true;
          if (timer) clearTimeout(timer);
          timer = null;
          if (raf) cancelAnimationFrame(raf);
          raf = 0;
          for (const eventName of gestureEvents) {
            window.removeEventListener(eventName, cleanup);
          }
        };
        const opts = { passive: true, once: true } as const;
        for (const eventName of gestureEvents) {
          window.addEventListener(eventName, cleanup, opts);
        }
        const startedAt = Date.now();
        let stableSince: number | null = null;
        let lastHeight = -1;
        const tryRestore = () => {
          if (cancelled) return;
          const now = Date.now();
          const height = document.documentElement.scrollHeight;
          const heightChanged = height !== lastHeight;
          lastHeight = height;

          // Exact position, both directions: the router/browser may
          // land above OR below the remembered offset while the page
          // grows or shrinks. A 1px tolerance only absorbs sub-pixel
          // scroll reporting; it does not leave a visible offset.
          if (Math.abs(window.scrollY - y) > 1) {
            window.scrollTo(0, y);
            stableSince = null;
          } else if (heightChanged) {
            // Content below the viewport is still settling even when
            // the current offset is already exact.
            stableSince = null;
          } else if (stableSince === null) {
            stableSince = now;
          }

          const layoutSettled = stableSince !== null && now - stableSince >= 1500;
          if (layoutSettled || now - startedAt >= 10000) {
            cleanup();
            return;
          }
          timer = setTimeout(tryRestore, 100);
        };
        raf = requestAnimationFrame(tryRestore);
        return cleanup;
      }
      // No refetch on return, however old the memory is: new posts
      // only on the user's own refresh (2026-12-13).
      return;
    }
    void loadFeed();
  }, [loading, viewerId]);

  useEffect(() => {
    let onlineTimer: ReturnType<typeof setTimeout> | null = null;
    const handleOnline = () => {
      setFeedOffline(false);
      // A flaky connection can flap offline/online several times in a
      // few seconds; collapse that storm into ONE reload 1.5s after
      // the last 'online' event (loadFeed also refuses to stack on a
      // load already in flight).
      if (onlineTimer) clearTimeout(onlineTimer);
      onlineTimer = setTimeout(() => {
        // Reconnecting is not a user refresh: never replace a
        // remembered/on-screen list behind the user's back.
        if (feedMemory && feedMemory.userId === viewerIdRef.current && feedMemory.posts.length) return;
        void loadFeed();
      }, 1500);
    };
    const handleOffline = () => setFeedOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      if (onlineTimer) clearTimeout(onlineTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isAuthenticated]);

  // Swap-rule scroll tracking: any scroll away from the top counts as
  // "the user is reading" and blocks the background swap in loadFeed().
  // Scroll events are ignored for a second after a manual refresh
  // starts: tapping Home first smooth-scrolls to the top, and those
  // animation events must not re-block the very swap the tap asked for.
  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY > 8 && Date.now() > ignoreScrollUntilRef.current) {
        userScrolledRef.current = true;
      }
      if (feedMemory && feedMemory.userId === viewerIdRef.current) {
        // Inside the ignore window (manual refresh animation, or a
        // card tap that just captured the exact position before
        // navigating to a reel) scroll events are the router/
        // animation, not the user reading — never let them overwrite
        // the memory. The old abrupt-reset guard required the window
        // to have EXPIRED, so a nav reset to 0 inside the window
        // erased the position.
        if (Date.now() <= ignoreScrollUntilRef.current) return;
        const y = window.scrollY;
        // Navigating away makes the router scroll the new page to the
        // top while this listener is still attached; that abrupt jump
        // to 0 must not erase the remembered feed position. A real
        // scroll back to the top passes through small values first,
        // and a manual refresh zeroes the memory explicitly.
        const abruptNavReset = y === 0 && feedMemory.scrollY > 200;
        if (!abruptNavReset) feedMemory.scrollY = y;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    // Exact capture at tap time (Reels section card / See all opening
    // the viewer): store this scrollY and ignore the router's
    // scroll-to-top events that follow, so Back restores the exact
    // position even when it was shallow (<=200, where the
    // abrupt-reset guard above never applied).
    const onSaveScroll = (e: Event) => {
      const y = (e as CustomEvent<{ scrollY?: number }>).detail?.scrollY;
      if (typeof y !== 'number' || !feedMemory) return;
      if (feedMemory.userId !== viewerIdRef.current) return;
      feedMemory.scrollY = y;
      ignoreScrollUntilRef.current = Date.now() + 1000;
    };
    window.addEventListener('frianzo:feed-save-scroll', onSaveScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('frianzo:feed-save-scroll', onSaveScroll);
    };
  }, []);

  // Keep the navigation memory in sync with what is on screen, so a
  // return visit restores exactly this list (likes/edits included).
  useEffect(() => {
    if (posts.length === 0) return;
    feedMemory = {
      userId: viewerId,
      posts,
      reels,
      reelEvery,
      reelsHasMore,
      offset,
      hasMore,
      scrollY: feedMemory?.userId === viewerId ? (feedMemory?.scrollY ?? 0) : 0,
      savedAt: Date.now(),
    };
  }, [posts, reels, reelEvery, reelsHasMore, offset, hasMore, viewerId]);

  async function handleManualRefresh() {
    if (refreshing) return;
    // APP PULL-REFRESH FIX (2026-12-14): a stuck feedOffline flag
    // silently swallowed every pull-to-refresh (native spinner then
    // waited for its 60s backstop) even after the connection came
    // back. Only a genuinely offline device blocks the refresh, and
    // even then the native spinner is told the load is done.
    if (feedOffline && !navigator.onLine) {
      notifyRefreshDone();
      return;
    }
    if (feedOffline) setFeedOffline(false);
    // A manual refresh is an explicit "show me fresh": allow the swap
    // again and ignore the scroll-to-top animation's scroll events.
    // forceSwapRef makes the swap win even if the user scrolls while
    // the load is in flight (see the swap rule in loadFeed()).
    userScrolledRef.current = false;
    ignoreScrollUntilRef.current = Date.now() + 1000;
    forceSwapRef.current = true;
    if (feedMemory && feedMemory.userId === viewerId) feedMemory.scrollY = 0;
    setRefreshing(true);
    try { await loadFeed(); } finally { setRefreshing(false); }
  }

  // Tapping Home while already on / dispatches 'frianzo:refresh-feed'
  // (see Shell). Same route = no remount, so without this the tap does
  // nothing and the feed never refetches. Kept behind a ref so the
  // listener always calls the latest handler without re-registering.
  const handleManualRefreshRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    handleManualRefreshRef.current = handleManualRefresh;
  });
  useEffect(() => {
    const handleRefreshFeed = () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      void handleManualRefreshRef.current();
    };
    window.addEventListener('frianzo:refresh-feed', handleRefreshFeed);
    return () => window.removeEventListener('frianzo:refresh-feed', handleRefreshFeed);
  }, []);

  // A background post upload (see lib/pendingPostUpload) dispatches
  // 'frianzo:post-published' when it finishes; prepend the new post to
  // the feed already on screen. Kept behind a ref so the listener
  // always calls the latest handler without re-registering, same as
  // the refresh-feed listener above.
  const prependPendingPostRef = useRef<() => void>(() => {});
  useEffect(() => {
    prependPendingPostRef.current = prependPendingPost;
  });
  useEffect(() => {
    const handlePostPublished = () => prependPendingPostRef.current();
    window.addEventListener('frianzo:post-published', handlePostPublished);
    return () => window.removeEventListener('frianzo:post-published', handlePostPublished);
  }, []);

  // FEED LOAD FIX (2026-11-29): synchronous in-flight guard for loadMore.
  // loadingMore is state, so two loadMore() calls in the same render
  // cycle both see it as false and both fetch the same offset. This ref
  // flips synchronously, so the second call is dropped immediately.
  const loadMoreInFlightRef = useRef(false);

  // FEED LOAD FIX (2026-11-29): loadMore is a useCallback so its
  // identity is stable across renders that do not change its inputs.
  // The observer effect below lists loadMore in its deps (Gemini's
  // approved fix); a plain function declaration would change identity
  // on every render and make the effect disconnect/recreate the
  // observer on every render.
  const loadMore = useCallback(async (fromRetry = false) => {
    if (loadMoreInFlightRef.current) return;
    if (loadingMore || !hasMore) return;
    // FEED PAGINATION FIX (2026-12-18): a stale offline flag from one
    // slow auth/feed check silently blocked every next page for the
    // whole session, leaving a blank bottom with no loading dots even
    // though the device was back online. Same guard as pull-to-refresh
    // above: only a genuinely offline device blocks pagination. When
    // the device is online, clear the stale feed flag and let the
    // existing loading dots show while the next page loads. The
    // sentinel design itself is unchanged.
    if ((offline || feedOffline) && !navigator.onLine) return;
    if (feedOffline) setFeedOffline(false);
    // After a failed page fetch, only the sentinel's Retry button may
    // re-attempt — the observer must not spin on a dead request.
    if (loadMoreError && !fromRetry) return;
    loadMoreInFlightRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(false);
    try {
      const result = await fetchFeed(offset);
      if (result.success) {
        // GUEST SEEN ROTATION: scrolled-to posts count as shown too.
        if (viewerId === 'guest') {
          addGuestSeenPostIds((result.data.posts || []).map((p: any) => p.id).filter(Boolean));
        }
        setPosts((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const fresh = result.data.posts.filter((p: any) => !existingIds.has(p.id));
          const nextPosts = [...prev, ...fresh];
          void saveOfflineFeed(viewerId, nextPosts, !!result.data.hasMore);
          saveFeedSnapshot(viewerId, nextPosts, !!result.data.hasMore);
          return nextPosts;
        });
        setHasMore(!!result.data.hasMore);
        setOffset((o) => o + result.data.posts.length);
      } else {
        // A failed page is not the end of the feed: keep the posts,
        // offset and hasMore exactly as they were and offer a retry.
        setLoadMoreError(true);
      }
    } catch {
      setLoadMoreError(true);
    } finally {
      loadMoreInFlightRef.current = false;
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, offline, feedOffline, loadMoreError, offset, viewerId]);

  // FEED LOAD FIX (2026-11-29, Gemini-approved): the observer effect
  // used to run once while loading was true (HomeClient returns null
  // while loading, so no sentinel existed), found no sentinel, and
  // never re-ran because `loading` was not a dep — the guest feed
  // stopped at 6 posts forever. Now the effect re-runs when loading
  // flips false (sentinel mounted by then) and disconnects the old
  // observer on every re-run, so no duplicate observers can pile up.
  useEffect(() => {
    if (loading || !hasMore || loadingMore) return;
    const target = sentinelRef.current;
    if (!target) return;
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0]?.isIntersecting) { loadMore(); } },
      { rootMargin: '200px', threshold: 0 }
    );
    observer.observe(target);
    return () => { observer.disconnect(); };
  }, [loading, offset, hasMore, loadingMore, loadMore]);

  // REEL REPEAT FIX (2026-11-10): the home feed used to fetch reels once
  // (page 1, <=10) and cycle them by modulo forever, so the same reels
  // repeated in every batch. When the rendered reel slots get within 2 of
  // the end of the loaded reels, fetch the next page (exclude-based, so
  // already-shown reels are never re-served) and append it. Best-effort:
  // a failed fetch just waits for the next trigger; nothing is shown to
  // the user and post loading is untouched.
  async function loadMoreReels() {
    if (loadingReelsRef.current || !reelsHasMore) return;
    const excludeIds = reels.map((r: any) => r?.id).filter((id: any) => typeof id === 'string' && id.length > 0);
    if (excludeIds.length === 0) return;
    loadingReelsRef.current = true;
    try {
      const result = await fetchReelFeed(0, 'foryou', 30000, excludeIds);
      if (!result.success) {
        // A failed pagination fetch must not leave a section skeleton
        // waiting forever: stop asking (a manual refresh resets this
        // from the first page) so a short chunk hides instead.
        setReelsHasMore(false);
        return;
      }
      const incoming = (result.data?.reels || []).filter((r: any) => r && typeof r.id === 'string' && (referralUsernamesRef.current.has(r.author?.username) || r.sameCity === true));
      setReels((prev: any[]) => {
        const existingIds = new Set(prev.map((r: any) => r.id));
        const fresh = incoming.filter((r: any) => !existingIds.has(r.id));
        // Page-boundary join: if the first new reel shares the last shown
        // reel's author, swap in the next new reel of a different author,
        // so the boundary does not create a back-to-back pair the backend
        // could not see (it knows the excluded ids, not their order).
        if (prev.length > 0 && fresh.length > 1) {
          const lastAuthor = reelAuthorOf(prev[prev.length - 1]);
          if (reelAuthorOf(fresh[0]) === lastAuthor) {
            const swapIdx = fresh.findIndex((r: any, i: number) => i > 0 && reelAuthorOf(r) !== lastAuthor);
            if (swapIdx > 0) {
              const tmp = fresh[0];
              fresh[0] = fresh[swapIdx];
              fresh[swapIdx] = tmp;
            }
          }
        }
        return fresh.length ? [...prev, ...fresh] : prev;
      });
      // Exclude mode reports hasMore = paged.length < total. No new reels
      // (or hasMore false) means the backend is exhausted — stop asking.
      if (!incoming.length || !result.data?.hasMore) setReelsHasMore(false);
    } catch {
      // Same skeleton rule as the failure branch above.
      setReelsHasMore(false);
    } finally {
      loadingReelsRef.current = false;
    }
  }

  useEffect(() => {
    if (reels.length === 0 || !reelsHasMore) return;
    // One reel after every 2 posts: fetch the next reel page when the
    // rendered reel slots are within 2 of the end of the loaded set.
    const sections = Math.floor(posts.length / 2);
    if (sections > 0 && sections >= reels.length - 2) void loadMoreReels();
  }, [posts.length, reels.length, reelsHasMore]);

  function handleReactionChange(postId: string, reaction: string | null, count: number) {
    setPosts((prev) => {
      const nextPosts = prev.map((p) => {
        if (p.id !== postId) return p;
        const newCounts = { ...(p.reactionCounts || {}) };
        if (p.myReaction) {
          newCounts[p.myReaction] = Math.max(0, (newCounts[p.myReaction] || 0) - 1);
          if (newCounts[p.myReaction] === 0) delete newCounts[p.myReaction];
        }
        if (reaction) newCounts[reaction] = (newCounts[reaction] || 0) + 1;
        return { ...p, myReaction: reaction, likeCount: count, reactionCounts: newCounts };
      });
      // LIKE FIX (2026-11-10): a like used to update screen state only —
      // the offline cache kept the pre-like copy, so after reload the
      // cache-first paint showed the post unliked, and SEEN RULE 2 hides
      // the (viewed) post from the fresh feed, so the liked state never
      // came back into view. Persist the reacted list so reload shows it.
      // The localStorage snapshot is the paint source now, so it gets
      // the same reacted list (its first page) for the same reason.
      if (user) {
        void saveOfflineFeed(viewerId, nextPosts, hasMore);
        saveFeedSnapshot(viewerId, nextPosts, hasMore);
      }
      return nextPosts;
    });
  }
  function handlePostUpdated(postId: string, content: string, commentAudience: string) {
    // Edited in this session: protect the post from the merge-out in
    // loadFeed(), so a just-edited post never vanishes from the feed.
    locallyChangedPostIdsRef.current.add(postId);
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, content, commentAudience } : p)));
  }
  function handlePostDeleted(postId: string) {
    locallyChangedPostIdsRef.current.delete(postId);
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  }

  async function loadComments(postId: string) {
    const seq = (commentsSeqRef.current[postId] || 0) + 1;
    commentsSeqRef.current[postId] = seq;
    const result = await fetchComments(postId);
    if (commentsSeqRef.current[postId] !== seq) return;
    if (result.success) setComments((prev) => ({ ...prev, [postId]: result.data.comments }));
  }

  async function handleToggleComments(postId: string) {
    setOpenComments(postId);
    setCommentText('');
    setReplyTo(null);
    if (!comments[postId]) await loadComments(postId);
  }

  async function handleAddComment(postId: string, textOverride?: string) {
    // Comment writing needs an account; reading comments stays open.
    // Redirect BEFORE any typing is submitted, so a guest never types
    // a comment that then fails. Returns to this page after sign-in.
    if (!requireLogin(user)) return;
    const text = (textOverride ?? commentText).trim();
    if (!text) return;
    const parentCommentId = replyTo?.postId === postId ? replyTo.commentId : undefined;
    // Optimistic (2026-12-15): show the comment instantly, swap in the
    // server row on success, remove it on failure. No full refetch.
    const temp = makeOptimisticComment(user, text, parentCommentId);
    setComments((prev) => ({ ...prev, [postId]: insertOptimisticComment(prev[postId] || [], temp) }));
    if (!textOverride) setCommentText('');
    setReplyTo(null);
    let result: any;
    try {
      result = await addComment(postId, text, parentCommentId);
    } catch {
      result = { success: false, error: { message: 'Could not post your comment.' } };
    }
    if (result.success) {
      playCommentSound();
      setComments((prev) => ({ ...prev, [postId]: replaceOptimisticComment(prev[postId] || [], temp.id, result.data.comment) }));
      if (!parentCommentId) {
        setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, commentCount: (p.commentCount || 0) + 1 } : p)));
      }
    } else {
      setComments((prev) => ({ ...prev, [postId]: removeOptimisticComment(prev[postId] || [], temp.id) }));
      if (!textOverride) setCommentText(text);
      return result;
    }
  }

  // Inside the Android app's WebView, window.FrianzoNative is always
  // present (it's injected by the native side). A logged-out visitor
  // there is a guest now, exactly like a logged-out browser visitor:
  // the guest feed below renders for them. There used to be an effect
  // here that sent every logged-out app user straight to /login; it
  // was removed for the guest feed (2026-11-29) — login happens only
  // via requireLogin() on a gated action (Like, Comment, Follow, ...).

  // INSTANT-OPEN SNAPSHOT PAINT (2026-11-19): the first render that
  // knows the user applies the saved first page from localStorage
  // right here — synchronously, before this render commits — so a
  // reopened app shows the feed in the very first visible frame
  // instead of the skeleton, and loadFeed()'s background fetch then
  // applies the swap rule. This is React's render-phase state
  // adjustment pattern: the setState calls re-render this component
  // before anything is painted. Guarded per viewer id ('guest' when
  // logged out): if the verified user turns out to be a different
  // account than the optimistic cached one and that account has no
  // snapshot, the previous account's painted posts are dropped back to
  // the loading state rather than shown to the wrong user. Skipped when
  // the server already rendered the first page (initialPosts): that
  // page is fresher than any stored snapshot. Any snapshot problem reads
  // as "no snapshot" (readFeedSnapshot never throws) and startup
  // continues with the normal network load, exactly as before.
  // EXACT-RETURN FIX (2026-12-14): navigation memory must paint even
  // when SSR initialPosts exist. Guest returns carry a fresh SSR first
  // page; skipping the memory paint for it replaced the remembered
  // deep list with that first page, so the page was too short and the
  // exact scroll position could never restore. The stored snapshot
  // still yields to SSR on a cold open (no memory then).
  if (snapshotUserId !== viewerId) {
    setSnapshotUserId(viewerId);
    const mem = feedMemory && feedMemory.userId === viewerId && feedMemory.posts.length ? feedMemory : null;
    const snap = mem || (initialPosts && initialPosts.length > 0) ? null : readFeedSnapshot(viewerId);
    if (mem) {
      // Navigation memory is newer than the stored snapshot (it holds
      // the exact list, pagination and scroll the user left): paint it.
      paintedSnapshotRef.current = true;
      userScrolledRef.current = mem.scrollY > 8;
      setPosts(mem.posts);
      setReels(mem.reels);
      setReelsSettled(true);
      setReelEvery(mem.reelEvery);
      setReelsHasMore(mem.reelsHasMore);
      setHasMore(mem.hasMore);
      setOffset(mem.offset);
      setFeedOffline(false);
      setFeedLoading(false);
    } else if (snap) {
      paintedSnapshotRef.current = true;
      setPosts(snap.posts);
      setHasMore(snap.hasMore);
      setOffset(snap.posts.length);
      setFeedOffline(false);
      setFeedLoading(false);
    } else if (paintedSnapshotRef.current) {
      paintedSnapshotRef.current = false;
      setPosts([]);
      setOffset(0);
      setHasMore(true);
      setFeedLoading(true);
    }
  }

  // In the app, the no-user stage never renders nothing anymore: the
  // native 6-dots overlay covers only the first page load and latches
  // away at the first onPageFinished, so the session check left the
  // WebView's blank dark background on screen — the blank blue screen
  // bug. The feed skeleton below covers that stage in the app instead
  // (no F logo, no circular spinner — the 6 dots already covered the
  // first paint), but ONLY while the session check is still running and
  // no posts are on screen yet: once it settles with no user, the guest
  // feed below renders (phase 1, posts only), exactly like in the
  // browser. The posts.length === 0 guard keeps the skeleton from
  // showing forever if loading ever sticks true after posts painted.
  // The same skeleton now covers the web auth check too (it used to
  // render nothing there). Painted cache/SSR posts skip it entirely.
  if (loading && posts.length === 0) return (
    <div className="mx-auto w-full max-w-xl py-6 md:max-w-5xl" role="status" aria-label="Loading feed">
      <SkeletonFeedTop />
      <div className="flex flex-col gap-3 px-4">
        <SkeletonPostCard /><SkeletonPostCard /><SkeletonPostCard />
      </div>
    </div>
  );

  // Owner final order 2026-12-29: one full-width reel (no card) after
  // every 2 posts. The old 7-reels-together section is removed.
  // Friends/referrals fresh reels are already sorted first above, so
  // they land in the first reel slots straight after upload.
  function renderReelsSection(index: number) {
    const postNo = index + 1;
    if (postNo % 2 !== 0) return null;
    const reel = reels[postNo / 2 - 1];
    if (!reel) return null;
    return <FeedReelCard key={`feed-reel-${reel.id}`} reel={reel} currentUser={user} />;
  }

  const openPost = posts.find((p) => p.id === openComments);

  return (
    <div className="mx-auto w-full max-w-xl py-6 md:max-w-5xl app-fade-in">
      {/* GUEST COMPOSER HIDE (2026-12-01): the composer row (avatar,
          "What's on your mind?", + gallery) renders only for a confirmed
          logged-in user. While auth is still loading, the early returns
          above render nothing / the skeleton, so a loading-null is never
          mistaken for a guest; once loading settles, user is definitive.
          Stories (StatusBar below) stay visible for guests. */}
      {user && (
      <div className="mb-3 flex w-full items-center gap-2 px-4">
        <Link href={`/u/${user.username}`}><Avatar url={user.profilePictureUrl} name={user.displayName} px={32} /></Link>
        <button onClick={() => { if (feedOffline) return; if (!requireLogin(user, '/compose')) return; router.push('/compose'); }} disabled={feedOffline} className="flex-1 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-left text-slate-400 shadow-sm">
          What's on your mind?
        </button>
        <input ref={galleryInputRef} type="file" accept="image/*,video/*" className="hidden" onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;

          if (file.type.startsWith('image/')) {
            if (!requireLogin(user, '/compose')) return;
            setPendingComposeImage(file);
            router.push('/compose');
            return;
          }

          if (!file.type.startsWith('video/')) {
            alert('Please select a photo or video.');
            return;
          }

          const objectUrl = URL.createObjectURL(file);
          const probe = document.createElement('video');
          probe.preload = 'metadata';
          probe.onloadedmetadata = async () => {
            const duration = probe.duration;
            URL.revokeObjectURL(objectUrl);
            probe.removeAttribute('src');
            probe.load();

            if (!Number.isFinite(duration) || duration <= 0) {
              alert('Could not read the video duration. Please choose another video.');
              return;
            }

            const config = await fetchReelsConfig();
            const configuredMax = Number(config.success && config.data?.maxDurationSec);
            const maxDuration = Number.isFinite(configuredMax) && configuredMax > 0 ? configuredMax : 180;

            if (duration > maxDuration) {
              alert(`Reels must be ${maxDuration} seconds or shorter.`);
              return;
            }

            setPendingReelVideo(file, duration);
            if (!requireLogin(user, '/reels/new')) return;
            router.push('/reels/new');
          };
          probe.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            probe.removeAttribute('src');
            probe.load();
            setPendingReelVideo(file, 0); if (!requireLogin(user, '/reels/new')) return; router.push('/reels/new');
          };
          probe.src = objectUrl;
        }} />
        <button onClick={() => { if (!feedOffline) galleryInputRef.current?.click(); }} disabled={feedOffline} aria-label="Add a photo or video" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm">
          <PlusIcon />
        </button>
      </div>
      )}

      <div className="px-4"><StatusBar user={user} offline={feedOffline} /></div>

      {/* Facebook-style posting row (owner order 2026-12-19): below
          the stories, thumbnail left, "Posting... / Keep Frianzo
          open.", spinner right. Renders nothing when no upload is
          pending, so the feed layout is unchanged otherwise. */}
      <PostingBar variant="feed" />

      {feedLoading && posts.length === 0 ? (
        <div className="flex flex-col gap-3 px-4" role="status" aria-label="Loading feed">
          <SkeletonPostCard /><SkeletonPostCard /><SkeletonPostCard />
        </div>
      ) : posts.length > 0 ? (
        <>
          {/* SLOW-BANNER FIX (2026-12-14): posts are already on screen
              here, so a failed/slow background refresh must not put a
              red "Connection is slow" banner over a working feed.
              Auto-retry keeps running silently behind the posts; the
              error + Retry UI below only shows when there are no
              posts at all. */}
          {feedError && !autoRetrying && autoRetryCountRef.current >= 3 && (
            <div className="mx-4 mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5">
              <p className="text-sm text-red-600">Could not refresh posts. Showing saved posts.</p>
              <button onClick={() => { autoRetryCountRef.current = 0; void loadFeed(); }} className="shrink-0 rounded-full bg-slate-900 px-4 py-1.5 text-sm font-medium text-white">Retry</button>
            </div>
          )}
          <div className="flex flex-col">
            {posts.map((post, index) => (
              // Interest box: every 20th stranger post only (owner
              // order 2026-12-20), never every post, never friends.
              <div key={post.id}>
                <PostCard post={post} currentUser={user} priority={index === 0} showInterestBox={interestBoxPostIds.has(post.id)}
                  onReactionChange={handleReactionChange} onToggleComments={handleToggleComments} onShare={setShareModalPost}
                  isOpen={false} comments={comments[post.id]}
                  commentText={commentText} setCommentText={setCommentText}
                  replyTo={replyTo} setReplyTo={setReplyTo}
                  onAddComment={handleAddComment} onCommentsChanged={loadComments}
                  onUpdated={handlePostUpdated} onDeleted={handlePostDeleted} offline={feedOffline} />
                {renderReelsSection(index)}
                {/* People you may know sits directly BELOW the first
                    Reels section (owner pick 2026-12-15), i.e. after
                    the 4th post, signed-in only, once. If the Reels
                    section is hidden (fewer than 3 reels) the people
                    section still shows after the 4th post instead of
                    disappearing; while reels load it sits below the
                    reserved skeleton. Sponsored stays after post 5,
                    so there is no placement collision. Guests never
                    fetch or see people suggestions. */}
                {user && index === 3 && <PeopleYouMayKnowSection userId={user.id} />}
                {/* House ad (owner order 2026-12-26): AdSense-style
                    Sponsored banner after the 5th post. The backend
                    decides who sees it (target country only, view
                    cap); the card renders nothing for everyone else,
                    so the feed is unchanged when no campaign runs. */}
                {index === 4 && <HouseAdCard />}
              </div>
            ))}
          </div>
          <div ref={sentinelRef} className="flex min-h-12 items-center justify-center px-4 py-4 text-sm text-slate-400">
            {loadingMore ? (
              <div className="relative h-[22px] w-[48px]" role="status" aria-label="Loading more posts">
                <style>{`@keyframes reelDotHop{0%{transform:translate(0,0)}30%{transform:translate(14px,-11px)}50%{transform:translate(28px,0)}80%{transform:translate(14px,-11px)}100%{transform:translate(0,0)}}`}</style>
                <svg className="absolute bottom-0 left-[10px]" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="4.5" fill="#25f4ee" /></svg>
                <svg className="absolute bottom-0 left-[24px]" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="4.5" fill="#ffffff" /></svg>
                <svg className="absolute bottom-0 left-[-4px]" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={{ animation: 'reelDotHop 1.1s ease-in-out infinite' }}><circle cx="5" cy="5" r="4.5" fill="#fe2c55" /></svg>
              </div>
            ) : loadMoreError ? (
              <button onClick={() => loadMore(true)} className="rounded-full bg-slate-900 px-5 py-2 text-sm font-medium text-white">Couldn't load more posts. Tap to retry.</button>
            ) : hasMore ? null : "You're all caught up"}
          </div>
        </>
      ) : feedError ? (
        <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
          <p className="text-sm text-red-500">{autoRetrying ? 'Connection is slow, retrying…' : 'Failed to load posts. Please try again.'}</p>
          <button onClick={() => { autoRetryCountRef.current = 0; void loadFeed(); }} className="rounded-full bg-slate-900 px-5 py-2 text-sm font-medium text-white">Retry</button>
        </div>
      ) : (
        <p className="px-4 text-slate-500">No posts yet. Be the first to post!</p>
      )}

      {shareModalPost && <ShareModal postId={shareModalPost} initialShareCode={posts.find((p) => p.id === shareModalPost)?.shareCode ?? null} onClose={() => setShareModalPost(null)} />}

      {openPost && (
        <CommentsModal
          post={openPost} currentUser={user} comments={comments[openPost.id]}
          commentText={commentText} setCommentText={setCommentText}
          replyTo={replyTo} setReplyTo={setReplyTo}
          onAddComment={handleAddComment} onCommentsChanged={loadComments}
          onClose={() => setOpenComments(null)}
        />
      )}
    </div>
  );
}
