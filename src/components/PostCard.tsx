'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ReactionButton, { REACTIONS } from './ReactionButton';
import ReactionIcon from './ReactionIcon';
import PostMenu from './PostMenu';
import FollowButton from './FollowButton';
import PostContent from './PostContent';
import PostAnalysisSheet from './PostAnalysisSheet';
import { hidePost, recordPostView } from '@/lib/api/postApi';
import { useRequireLogin } from '@/lib/auth/requireLogin';
import { useLoginGate } from '@/components/LoginGateOverlay';
import VerifiedBadge from './VerifiedBadge';
import Avatar from './Avatar';
import PhotoViewer from './PhotoViewer';
import { useInFrianzoApp } from '@/lib/useInFrianzoApp';
import { BoostCtaButton, boostHref } from './BoostBits';
import { readAnsweredInterestPosts, rememberInterestAnswer, sendInterestFeedback } from '@/lib/interestFeedback';

/**
 * Facebook-style image with shimmer placeholder and fade-in.
 * DYNAMIC BOX (2026-11-30): the photo box is sized from the photo's
 * real aspect ratio (imageWidth/imageHeight from the post DTO, captured
 * at upload time), clamped to Facebook's feed range — tallest 4:5,
 * widest 1.91:1 — so a tall portrait photo shows its face instead of
 * being cropped to a fixed 4:3 box (the "Karchai" photo lost 57.6% of
 * its height in 4:3; in 4:5 it keeps 70.6% and the face survives).
 * The box size is known from first paint (it comes from the DTO, not
 * from onLoad), so it never resizes after load — the size jump the
 * owner reported in November stays fixed. When the DTO carries no
 * dimensions (posts uploaded before this change, AI/system posts), the
 * box falls back to the old fixed 4/3. The photo is cropped inside
 * the box (object-cover, FB-style); tapping it opens the real-size
 * image in PhotoViewer. Uses IntersectionObserver for smart lazy loading
 * (only loads when visible).
 *
 * Blur-up (2026-11-11): when a ~320px thumb URL is passed, the tiny
 * blurred thumb shows (FB/Instagram style) and the full photo sharpens
 * in on top of it. A thumb that 404s is ignored silently — only a
 * failed FULL image shows the error state.
 *
 * Loading placeholder (2026-12-19): until the thumb itself has loaded
 * (or there is no thumb), an animated shimmer (no icon, owner Dec 19) fills
 * the box — never a spinner and never a flat empty dark box. Before
 * this, a thumb URL that existed but was still downloading on slow
 * internet suppressed the placeholder, so the box read as an empty
 * hole (owner screenshot Dec 19). The thumb now reveals whole on its
 * own onLoad, then the full photo reveals whole on top of it.
 *
 * Medium feed image (2026-11-19): when the DTO provides a ~720px medium
 * variant (mediumSrc), the feed box loads THAT instead of the full
 * original — the box is ~480px wide, so the medium stays sharp while
 * cutting most of the bytes. A medium that is missing or 404s (posts
 * whose backfill has not run yet) falls back to the full original once.
 * PhotoViewer always opens the full original (src), never the medium.
 *
 * Option C (2026-11-30): no wall-clock failure timer. The old 20 s
 * setTimeout killed slow-but-progressing downloads (at 2.66 KB/s any
 * image over ~53 KB never finished). A slow image is still loading,
 * not a failed image — the blurred thumb stays until onLoad, and the
 * error state is only reached on a genuine onError, with the thumb
 * kept visible behind the Retry button.
 */
// Facebook's feed range for a single photo: tallest 4:5 (0.8), widest
// 1.91:1. A photo outside the range is centre-cropped to the nearest
// edge of the range, exactly like Facebook.
const FB_MIN_ASPECT_RATIO = 0.8; // 4:5 portrait
const FB_MAX_ASPECT_RATIO = 1.91; // 1.91:1 landscape
// The fallback box size for photos with no dimensions in the DTO
// (see doc comment above).
const FIXED_ASPECT_RATIO = '4/3';

/** Clamp a photo's real aspect ratio (width / height) to Facebook's
 * feed range. Returns a number the CSS aspect-ratio property accepts.
 * Invalid or missing dimensions return null (caller falls back to 4:3). */
export function clampPhotoAspectRatio(imageWidth?: number | null, imageHeight?: number | null): number | null {
  if (!imageWidth || !imageHeight || imageWidth <= 0 || imageHeight <= 0) return null;
  const ratio = imageWidth / imageHeight;
  if (!Number.isFinite(ratio) || ratio <= 0) return null;
  return Math.min(FB_MAX_ASPECT_RATIO, Math.max(FB_MIN_ASPECT_RATIO, ratio));
}

export function SmartImage({ src, mediumSrc, thumbSrc, alt, className = '', imageWidth, imageHeight, priority = false }: { src: string; mediumSrc?: string | null; thumbSrc?: string | null; alt: string; className?: string; imageWidth?: number | null; imageHeight?: number | null; priority?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [thumbLoaded, setThumbLoaded] = useState(false);
  const [mediumFailed, setMediumFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const thumbRef = useRef<HTMLImageElement>(null);
  // Speed fix (2026-12-06, step 2a): `priority` is ONLY for the first
  // post's photo — the LCP element (verified live Dec 6: the first
  // post's medium image was the final LCP entry on Slow 4G). A priority
  // image starts visible (SSR renders the <img> at once, no
  // IntersectionObserver gate), loads eager at high priority. Every
  // other image keeps the lazy + observer behaviour below. The fixed
  // aspect-ratio box (boxAspectRatio) is unchanged, so CLS stays 0.
  const [visible, setVisible] = useState(!!priority);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  // DYNAMIC BOX (2026-11-30): the box ratio comes from the DTO's stored
  // dimensions (known before the image loads), so the box is fixed from
  // first paint and never resizes. No dimensions → the old 4:3 box.
  // The ratio is deliberately NOT read from onLoad — switching it in
  // onLoad was what grew the box after load in November.
  const boxAspectRatio = clampPhotoAspectRatio(imageWidth, imageHeight) ?? FIXED_ASPECT_RATIO;

  function retry() {
    setLoaded(false);
    setFailed(false);
    setThumbFailed(false);
    setThumbLoaded(false);
    setMediumFailed(false);
    setRetryCount((c) => c + 1);
  }

  // A new thumb URL starts unloaded again — the shimmer placeholder
  // shows until THIS thumb arrives, never the previous post's state.
  useEffect(() => {
    setThumbLoaded(false);
    setThumbFailed(false);
  }, [thumbSrc]);

  // FB-style: when the internet comes back, a failed image retries on its
  // own — the user does not have to tap Retry.
  useEffect(() => {
    if (!failed) return;
    const onOnline = () => retry();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [failed]);

  // IntersectionObserver: only load image when it's near the viewport.
  // Skipped for a priority (first-post) image — it is visible from SSR
  // (see above) and must not wait for the observer.
  useEffect(() => {
    if (priority) return;
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' } // Start loading 200px before visible
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [priority]);

  // Option C (2026-11-30): NO wall-clock failure timer. The old 20 s
  // setTimeout killed slow-but-progressing downloads — at 2.66 KB/s any
  // image over ~53 KB never finished, and the timer showed "Image
  // failed to load" for a photo that was still loading. A browser
  // <img> exposes no progress event, so a timer cannot tell "slow"
  // from "stalled". A slow image is still loading, not a failed image:
  // the blurred thumb stays as the placeholder until onLoad, and this
  // error state is only reached on a genuine onError.
  const showThumb = visible && !!thumbSrc && !thumbFailed;
  // The shimmer placeholder stays until something real is on screen:
  // the loaded blur thumb, or the loaded full photo. A thumb URL that
  // exists but has not arrived yet must NOT suppress it (Dec 19 bug).
  const showPlaceholder = !loaded && !(showThumb && thumbLoaded);

  // Feed source: the 720px medium when the DTO provides one and it has
  // not failed; otherwise the full original (see header comment). The
  // PhotoViewer below always uses src (the original), never feedSrc.
  const feedSrc = mediumSrc && !mediumFailed ? mediumSrc : src;

  // HYDRATION GUARD (2026-12-06): an image that finishes loading BEFORE
  // React hydrates never fires onLoad (no handler is attached yet) — the
  // same race the Avatar guards since 2026-12-01. Without this, `loaded`
  // would stay false forever: the sharp photo stays opacity-0 under the
  // blurred thumb and LCP never fires. Verified in staging Dec 6: the
  // first post's medium (R2 via proxy, ~0.35s) beat hydration under 4x
  // CPU throttling, so the photo stayed blurred and LCP was null at 15s.
  // If the <img> is already complete when this effect runs, settle it the
  // same way onLoad/onError would (medium broken -> full original once,
  // full broken -> error state). Still downloading -> return; onLoad,
  // attached in the same commit, fires when it finishes.
  useEffect(() => {
    const el = imgRef.current;
    if (!el || !el.complete) return;
    if (el.naturalWidth > 0) setLoaded(true);
    else if (mediumSrc && feedSrc === mediumSrc && !mediumFailed) setMediumFailed(true);
    else setFailed(true);
    // Runs when the image source changes (medium -> full fallback) and on
    // mount (the SSR/hydration race above). Intentionally not on `loaded`:
    // settling must not re-run itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedSrc]);

  // Same hydration guard for the blur thumb: a cached thumb can finish
  // before React attaches onLoad, which would leave thumbLoaded false
  // and the shimmer running under the thumb forever.
  useEffect(() => {
    const el = thumbRef.current;
    if (!el || !el.complete) return;
    if (el.naturalWidth > 0) setThumbLoaded(true);
    else setThumbFailed(true);
  }, [thumbSrc, visible, retryCount, failed]);

  if (failed) {
    // FB-style: tapping ANYWHERE on the box retries (not just the button).
    // The blurred thumb stays visible behind the Retry UI — on a genuine
    // error the user keeps the image they already have instead of a
    // blank box. Retry re-downloads the same image with the thumb kept.
    return (
      <div
        onClick={(e) => { e.stopPropagation(); retry(); }}
        className={`relative w-full cursor-pointer overflow-hidden bg-slate-800 ${className}`}
        style={{ aspectRatio: boxAspectRatio }}
        role="button"
        aria-label="Retry loading image"
      >
        {showThumb && (
          <img
            ref={thumbRef}
            key={`${retryCount}:${thumbSrc}`}
            src={thumbSrc}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={`absolute inset-0 h-full w-full scale-105 object-cover blur-md transition-opacity duration-300 ${thumbLoaded ? 'opacity-100' : 'opacity-0'}`}
            onLoad={() => setThumbLoaded(true)}
            onError={() => setThumbFailed(true)}
          />
        )}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 py-12 text-slate-200">
          <span className="text-sm">Image failed to load</span>
          <span className="rounded-full bg-blue-600 px-4 py-1.5 text-sm font-medium text-white">
            Retry
          </span>
        </div>
      </div>
    );
  }

  return (
    <>
    <div
      ref={ref}
      className={`relative w-full cursor-pointer overflow-hidden bg-slate-800 ${className}`}
      style={{ aspectRatio: boxAspectRatio }}
      onClick={(e) => { e.stopPropagation(); setViewerOpen(true); }}
      role="button"
      aria-label="View full photo"
    >
      {/* Animated whole-box shimmer, no icon, until the thumb or the full photo
          is actually on screen (2026-12-19) — no spinner, and never a
          flat empty dark box while a slow thumb is still downloading.
          The shimmer animation only runs near the viewport (visible);
          offscreen boxes keep the same colours without animating. */}
      {showPlaceholder && (
        // Two layers on purpose (2026-12-19 strip bug): the outer div
        // is the absolute full-box layer, the inner div carries
        // .skeleton-shimmer. Putting both classes on ONE div broke it —
        // .skeleton-shimmer sets position:relative in globals.css AFTER
        // the Tailwind utilities, so relative beat absolute, inset-0
        // did nothing, and the placeholder collapsed to a thin strip
        // at the top of the box with the rest blank dark (owner
        // screenshot). Inner h-full/w-full makes the shimmer fill the
        // whole photo box. No icon inside (owner correction).
        <div aria-hidden="true" className="absolute inset-0 h-full w-full">
          <div
            className={`h-full w-full ${visible ? 'skeleton-shimmer' : 'bg-slate-200 dark:bg-[#3d4759]'}`}
          />
        </div>
      )}
      {/* Tiny blurred thumb next — it reveals whole on its own onLoad,
          covering the shimmer. BLUR FIX (2026-11-11): the thumb MUST
          unmount once the full photo loads. The thumb is absolutely
          positioned, so by CSS painting order it always paints ABOVE
          the in-flow full photo — without this !loaded guard the sharp
          full photo stayed hidden under the blurred thumb forever
          (live-verified 13:16–13:23 PKT). */}
      {showThumb && !loaded && (
        <img
          ref={thumbRef}
          key={`${retryCount}:${thumbSrc}`}
          src={thumbSrc}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`absolute inset-0 h-full w-full scale-105 object-cover blur-md transition-opacity duration-300 ${thumbLoaded ? 'opacity-100' : 'opacity-0'}`}
          onLoad={() => setThumbLoaded(true)}
          onError={() => setThumbFailed(true)}
        />
      )}
      {/* Only load image when visible (smart lazy loading) */}
      {visible && !failed && (
      <img
        ref={imgRef}
        key={`${retryCount}:${feedSrc}`}
        src={feedSrc}
        alt={alt}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        draggable={false}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        onContextMenu={(e) => e.preventDefault()}
        style={{ WebkitTouchCallout: 'none' }}
        onLoad={() => {
          // DYNAMIC BOX: the box ratio already comes from the DTO's
          // stored dimensions (see boxAspectRatio above) — it is
          // deliberately NOT re-read from the loaded image here.
          // Switching it in onLoad was what grew the box after load
          // in November.
          setLoaded(true);
        }}
        onError={() => {
          // Medium missing/404 (backfill pending) → fall back to the full
          // original once; only a failed ORIGINAL shows the error state.
          if (mediumSrc && !mediumFailed) setMediumFailed(true);
          else setFailed(true);
        }}
      />
      )}
    </div>
    {viewerOpen && <PhotoViewer src={src} thumbSrc={thumbSrc} alt={alt} onClose={() => setViewerOpen(false)} />}
    </>
  );
}

function CommentIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
    </svg>
  );
}
function ShareIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" />
      <line x1="8.3" y1="10.7" x2="15.7" y2="6.3" /><line x1="8.3" y1="13.3" x2="15.7" y2="17.7" />
    </svg>
  );
}
function RepostIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 014-4h14" />
      <polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 01-4 4H3" />
    </svg>
  );
}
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

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="6" y1="6" x2="18" y2="18" /><line x1="6" y1="18" x2="18" y2="6" />
    </svg>
  );
}
export function timeAgo(dateStr: string) {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return 'now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  if (days < 30) return `${Math.floor(days / 7)}w`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo`;
  return `${Math.floor(days / 365)}y`;
}

function ReactionSummary({ post, countDelta = 0 }: { post: any; countDelta?: number }) {
  const topReactions = post.reactionCounts
    ? Object.entries(post.reactionCounts as Record<string, number>)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([type]) => type)
    : [];

  const liveCommentCount = Math.max(0, (post.commentCount || 0) + countDelta);
  const hasAny = (post.likeCount > 0) || (liveCommentCount > 0) || (post.shareCount > 0);
  if (!hasAny) return null;

  return (
    <div className="mt-1 flex items-center justify-between px-3 pb-2 text-xs text-slate-500">
      <div className="flex items-center">
        {topReactions.map((type, i) => (
          <span
            key={type}
            className="flex h-6 w-6 items-center justify-center rounded-full shadow-sm"
            style={{ marginLeft: i === 0 ? 0 : -7, zIndex: topReactions.length - i }}
          >
            <ReactionIcon type={type} size={24} />
          </span>
        ))}
        {post.likeCount > 0 && <span className="ml-1.5">{post.likeCount}</span>}
      </div>
      <div className="flex gap-3">
        {liveCommentCount > 0 && <span>{liveCommentCount} comments</span>}
        {post.shareCount > 0 && <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium">{post.shareCount} shares</span>}
      </div>
    </div>
  );
}

/** Facebook-style interest box (owner order 2026-12-20): inside the
 * post, below the media, above the like counts. HomeClient decides
 * WHICH post carries it (every 20th stranger post, signed-in only);
 * this component only renders it and sends the answer. Answering or
 * closing it is remembered per post on this device. */
function InterestBox({ post }: { post: any }) {
  const [hidden, setHidden] = useState(() => !!readAnsweredInterestPosts()[post.id]);
  if (hidden) return null;
  function answer(interested: boolean) {
    rememberInterestAnswer(post.id, interested ? 'interested' : 'not_interested');
    sendInterestFeedback(post, interested);
    setHidden(true);
  }
  function dismiss() {
    rememberInterestAnswer(post.id, 'dismissed');
    setHidden(true);
  }
  return (
    <div className="mx-3 mb-2 rounded-2xl bg-slate-100 p-3 dark:bg-[#2a2d36]">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[15px] font-semibold text-slate-900 dark:text-white">Are you interested in this post?</p>
        <button type="button" onClick={dismiss} aria-label="Close" className="shrink-0 rounded-full bg-slate-200 p-1.5 text-slate-600 active:bg-slate-300 dark:bg-[#3a3f4a]">
          <CloseIcon />
        </button>
      </div>
      <div className="mt-2.5 flex gap-2">
        <button type="button" onClick={() => answer(true)} className="flex-1 rounded-xl bg-slate-200 py-2.5 text-sm font-semibold text-slate-900 active:bg-slate-300 dark:bg-[#3a3f4a] dark:text-white">Interested</button>
        <button type="button" onClick={() => answer(false)} className="flex-1 rounded-xl bg-slate-200 py-2.5 text-sm font-semibold text-slate-900 active:bg-slate-300 dark:bg-[#3a3f4a] dark:text-white">Not interested</button>
      </div>
    </div>
  );
}

export default function PostCard({ post, currentUser, onReactionChange, onToggleComments, onShare, onUpdated, onDeleted, offline = false, priority = false, showInterestBox = false }: any) {
  const requireLogin = useRequireLogin();
  const { showLoginGate, loginGate } = useLoginGate();
  const isOwner = currentUser?.username === post?.author?.username;
  const [hiding, setHiding] = useState(false);
  const [countDelta, setCountDelta] = useState(0);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const router = useRouter();
  // Own-post actions (app-only, owner order Dec 5 00:22): on the
  // signed-in user's OWN original posts (reposts cannot be boosted),
  // two small buttons sit next to the author name — "Analysis" (this
  // post's stats) and "Boost" (boost this post with Coins). Only on
  // the user's own posts, never on other people's. The Coins Boost is
  // for ALL countries, so there is NO Pakistan (PK) gate here — the
  // old isBoostCountryPk gate was removed with the 1-hour Coins
  // Boost. The Boost page itself is app-gated (inApp).
  const inApp = useInFrianzoApp();
  const showOwnPostActions = inApp && isOwner && !offline && !post.originalPost;
  // Tap-to-open guard: PostContent copies text on a 500ms long-press, so a
  // press held >= 500ms must NOT navigate (it was a copy, not a tap).
  const pressStartRef = useRef(0);
  // Guard: skip posts with missing author (prevents crash)
  if (!post?.author) return null;
  // Repost-of-repost rows created before the backend root fix point at
  // an intermediate repost with empty content, so the inner card looked
  // blank and the real post was lost. Unwrap to the root original for
  // display; the header still shows who reposted. Depth-capped so a
  // malformed cycle can never loop.
  let rootOriginal = post.originalPost || null;
  for (let depth = 0; depth < 10 && rootOriginal?.originalPost; depth++) {
    rootOriginal = rootOriginal.originalPost;
  }

  // Live comment count updates (add/delete) without parent refetch
  useEffect(() => {
    function onCountChange(e: any) {
      if (e.detail?.postId === post.id && typeof e.detail?.delta === 'number') {
        setCountDelta((d) => d + e.detail.delta);
      }
    }
    window.addEventListener('frianzo-comment-count', onCountChange);
    return () => window.removeEventListener('frianzo-comment-count', onCountChange);
  }, [post.id]);
  const cardRef = useRef<HTMLDivElement>(null);
  const viewedRef = useRef(false);

  useEffect(() => {
    // Guest views are NOT counted in phase 1 (no guest identity, and
    // the view endpoint is auth-only): skip the view call entirely
    // for guests instead of firing a 401 on every post scrolled past.
    if (offline || !currentUser?.id || !cardRef.current) return;
    // VIEW FIX (2026-11-10, Maria-stuck root cause): re-arm the one-shot
    // view flag whenever this effect runs — in particular when the signed-in
    // viewer changes (currentUser?.id in the deps below). Account switching
    // is a client-side transition with NO full page reload, and keyed
    // PostCard instances are reused across re-renders, so without this reset
    // a view recorded under the previous account leaves viewedRef=true and
    // the observer never fires again under the new account: the post stays
    // "unseen" for the new account and the NEWEST UNSEEN pin keeps it at #1
    // on every refresh, no matter how often it is scrolled past or opened.
    viewedRef.current = false;
    const el = cardRef.current;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !viewedRef.current) {
        viewedRef.current = true;
        recordPostView(post.id).catch(() => { viewedRef.current = false; });
      }
    }, { threshold: 0.25 }); // VIEW RULE (2026-11-10): 0.25, not 0.6 — a tall photo
    // card can never be 60% visible on screen, so its view was never
    // recorded and the post kept returning on every refresh. 25% visible
    // means the post was shown; that is enough to count it as seen.
    observer.observe(el);
    return () => observer.disconnect();
  }, [post.id, offline, currentUser?.id]);

  function handleShareClick() {
    // Share is login-gated for guests (owner correction 2026-11-29):
    // the Login Required card appears first, before the share sheet
    // opens. After login the guest returns here and can share. The
    // share event itself is still recorded by ShareModal once opened.
    if (!currentUser) { showLoginGate('share'); return; }
    onShare(post.id);
  }

  async function handleHideClick() {
    // Guest gate: hiding is a personalisation action — redirect to
    // /login?next=<this page> BEFORE the API call, so a guest never taps
    // Hide and watches nothing happen (the old silent 401). The menu's
    // Hide item already gates the same way (PostMenu handleHide).
    if (!requireLogin(currentUser)) return;
    if (hiding) return;
    setHiding(true);
    const result = await hidePost(post.id);
    if (result.success) onDeleted(post.id);
    else setHiding(false);
  }

  return (
    <div ref={cardRef} className="w-full overflow-hidden border-b-[8px] border-slate-100 bg-white" onContextMenu={(e) => e.preventDefault()}>
      <div className="flex items-start justify-between p-3 pb-2">
        {post.originalPost ? (
          // Repost header (owner report 2026-12-15): the sharer gets the
          // same professional header as a normal post — profile photo,
          // name and verified badge — with "reposted · time" as the
          // small grey sub-line, Facebook-style. The old header was a
          // tiny text-only line with NO avatar, so who shared the post
          // was easy to miss even though the DTO already carries
          // author.profilePictureUrl. Avatar falls back to a letter
          // circle when the sharer has no photo.
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Link href={`/u/${post.author.username}`} className="shrink-0" tabIndex={-1} aria-hidden="true">
              <Avatar url={post.author.profilePictureUrl} name={post.author.displayName} />
            </Link>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex min-w-0 items-center gap-1.5">
                <Link href={`/u/${post.author.username}`} title={post.author.displayName}
                  className="min-w-0 truncate text-[15px] font-semibold text-slate-900"
                >
                  {post.author.displayName}</Link>{post.author.isVerified && <span className="shrink-0"><VerifiedBadge /></span>}
              </div>
              <span className="flex items-center gap-1 text-xs text-slate-500">
                <RepostIcon />
                <span className="whitespace-nowrap">reposted · {timeAgo(post.createdAt)}</span>
              </span>
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Link href={`/u/${post.author.username}`}>
              <Avatar url={post.author.profilePictureUrl} name={post.author.displayName} />
            </Link>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex min-w-0 items-center gap-1.5">
                <Link href={`/u/${post.author.username}`} title={post.author.displayName}
                  className="min-w-0 max-w-[60%] truncate text-[15px] font-semibold text-slate-900"
                >
                  {post.author.displayName}</Link>{post.author.isVerified && <span className="shrink-0"><VerifiedBadge /></span>}{showOwnPostActions && (<><span className="shrink-0 text-slate-400">·</span><button type="button" onClick={() => setShowAnalysis(true)} className="shrink-0 whitespace-nowrap text-[15px] font-semibold text-blue-600">Analysis</button><span className="shrink-0 text-slate-400">·</span><Link href={boostHref('post', post.id)} className="shrink-0 whitespace-nowrap text-[15px] font-semibold text-blue-600">Boost</Link></>)}
                {!isOwner && !offline && (
                  <span className="shrink-0 whitespace-nowrap">
                    <FollowButton userId={post.author.id} status={post.friendStatus} />
                  </span>
                )}
              </div>
              {post.taggedUsers?.length > 0 && (
                <span className="block text-xs text-slate-500">
                  with{' '}
                  {post.taggedUsers.map((t: any, i: number) => (
                    <span key={t.id}>
                      {i > 0 && ', '}
                      <span className="font-medium text-slate-700">{t.displayName}</span>
                    </span>
                  ))}
                </span>
              )}
              <span className="text-xs text-slate-500">{timeAgo(post.createdAt)}{post.location && <> · {post.location}</>}
                {post.isPinned && <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">📌 Pinned</span>}
              </span>
            </div>
          </div>
        )}
        {!offline && (
          <div className="flex shrink-0 items-center gap-0.5">
            <PostMenu postId={post.id} authorId={post.author.id} isOwner={isOwner} content={post.content} commentAudience={post.commentAudience} friendStatus={post.friendStatus} isPinned={post.isPinned} isSaved={!!post.isSaved} currentUser={currentUser}
              onUpdated={(content: string, commentAudience: string) => onUpdated(post.id, content, commentAudience)}
              onDeleted={() => onDeleted(post.id)}
              onPinToggle={(pinned: boolean) => onUpdated(post.id, post.content, post.commentAudience, pinned)} />
            <button
              onClick={handleHideClick}
              disabled={hiding}
              aria-label="Hide this post"
              className="rounded-full p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
            >
              <CloseIcon />
            </button>
          </div>
        )}
      </div>

      <div
        onPointerDown={() => { pressStartRef.current = Date.now(); }}
        onClick={() => { if (Date.now() - pressStartRef.current < 500) router.push(`/post/${post.id}`); }}
        className="cursor-pointer"
      >
        {post.content && (post.backgroundStyle && !post.imageUrl ? (
          <div className={`mx-3 mb-2 flex min-h-56 items-center justify-center rounded-2xl p-6 text-center ${POST_BACKGROUND_CLASSES[post.backgroundStyle] || ''}`}>
            <PostContent text={post.content} className="whitespace-pre-wrap text-2xl font-bold leading-snug text-white" />
          </div>
        ) : (
          <PostContent text={post.content} className="whitespace-pre-wrap px-3 pb-2 text-[15px] leading-snug text-slate-900" />
        ))}
        {post.imageUrl && <SmartImage src={post.imageUrl} mediumSrc={post.imageMediumUrl} thumbSrc={post.imageThumbUrl} imageWidth={post.imageWidth} imageHeight={post.imageHeight} priority={priority} alt={post.content ? post.content.slice(0, 120) : `Photo by ${post.author.displayName}`} />}
      </div>

      {rootOriginal && (
        <div className="mx-3 mb-2 overflow-hidden rounded-xl border p-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <Link href={`/u/${rootOriginal.author.username}`}>
              <Avatar url={rootOriginal.author.profilePictureUrl} name={rootOriginal.author.displayName} />
            </Link>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex min-w-0 items-center gap-1">
                <Link href={`/u/${rootOriginal.author.username}`} className="min-w-0 truncate text-[15px] font-semibold text-slate-900">{rootOriginal.author.displayName}</Link>
                {rootOriginal.author.isVerified && <span className="shrink-0"><VerifiedBadge /></span>}
              </div>
              <span className="text-xs text-slate-500">{timeAgo(rootOriginal.createdAt)}</span>
            </div>
          </div>
          <div
            onPointerDown={() => { pressStartRef.current = Date.now(); }}
            onClick={() => { if (Date.now() - pressStartRef.current < 500) router.push(`/post/${rootOriginal.id}`); }}
            className="cursor-pointer"
          >
            {rootOriginal.content && (rootOriginal.backgroundStyle && !rootOriginal.imageUrl ? (
              <div className={`mt-2 flex min-h-40 items-center justify-center rounded-lg p-5 text-center ${POST_BACKGROUND_CLASSES[rootOriginal.backgroundStyle] || ''}`}>
                <PostContent text={rootOriginal.content} className="whitespace-pre-wrap text-xl font-bold text-white" />
              </div>
            ) : (
              <PostContent text={rootOriginal.content} className="mt-2 whitespace-pre-wrap text-sm text-slate-800" />
            ))}
            {rootOriginal.imageUrl && <SmartImage src={rootOriginal.imageUrl} mediumSrc={rootOriginal.imageMediumUrl} thumbSrc={rootOriginal.imageThumbUrl} imageWidth={rootOriginal.imageWidth} imageHeight={rootOriginal.imageHeight} alt={rootOriginal.content ? rootOriginal.content.slice(0, 120) : `Photo by ${rootOriginal.author.displayName}`} className="mt-2 rounded-lg" />}
          </div>
        </div>
      )}

      {post.isBoosted && inApp && post.boostButton && !isOwner && (
        <BoostCtaButton button={post.boostButton} />
      )}

      {showInterestBox && !offline && currentUser && <InterestBox post={post} />}

      <ReactionSummary post={post} countDelta={countDelta} />

      <div className={`flex items-center border-t border-slate-100 px-2 py-1 ${offline ? 'pointer-events-none opacity-50' : ''}`}>
        <ReactionButton postId={post.id} myReaction={post.myReaction} likeCount={post.likeCount} currentUser={currentUser} onChange={(reaction: string | null, count: number) => onReactionChange(post.id, reaction, count)} />
        <button onClick={() => onToggleComments(post.id)} aria-label="Comment" className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-3 text-slate-600 transition-transform duration-100 active:scale-90 active:bg-slate-100">
          <CommentIcon />
          <span className="text-sm font-medium">Comment</span>
        </button>
        <button onClick={handleShareClick} aria-label="Share" className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-3 text-slate-600 transition-transform duration-100 active:scale-90 active:bg-slate-100">
          <ShareIcon />
          <span className="text-sm font-medium">Share</span>
        </button>
      </div>
      {loginGate}
      {showAnalysis && <PostAnalysisSheet postId={post.id} onClose={() => setShowAnalysis(false)} />}
    </div>
  );
}

/** Facebook-style interest box (owner order 2026-12-20): inside the
 * post, below the media, above the like counts. HomeClient decides
 * WHICH post carries it (every 20th stranger post, signed-in only);
 * this component only renders it and sends the answer. Answering or
 * closing it is remembered per post on this device. */
function InterestBox({ post }: { post: any }) {
  const [hidden, setHidden] = useState(() => !!readAnsweredInterestPosts()[post.id]);
  if (hidden) return null;
  function answer(interested: boolean) {
    rememberInterestAnswer(post.id, interested ? 'interested' : 'not_interested');
    sendInterestFeedback(post, interested);
    setHidden(true);
  }
  function dismiss() {
    rememberInterestAnswer(post.id, 'dismissed');
    setHidden(true);
  }
  return (
    <div className="mx-3 mb-2 rounded-2xl bg-slate-100 p-3 dark:bg-[#2a2d36]">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[15px] font-semibold text-slate-900 dark:text-white">Are you interested in this post?</p>
        <button type="button" onClick={dismiss} aria-label="Close" className="shrink-0 rounded-full bg-slate-200 p-1.5 text-slate-600 active:bg-slate-300 dark:bg-[#3a3f4a]">
          <CloseIcon />
        </button>
      </div>
      <div className="mt-2.5 flex gap-2">
        <button type="button" onClick={() => answer(true)} className="flex-1 rounded-xl bg-slate-200 py-2.5 text-sm font-semibold text-slate-900 active:bg-slate-300 dark:bg-[#3a3f4a] dark:text-white">Interested</button>
        <button type="button" onClick={() => answer(false)} className="flex-1 rounded-xl bg-slate-200 py-2.5 text-sm font-semibold text-slate-900 active:bg-slate-300 dark:bg-[#3a3f4a] dark:text-white">Not interested</button>
      </div>
    </div>
  );
}

export default function PostCard({ post, currentUser, onReactionChange, onToggleComments, onShare, onUpdated, onDeleted, offline = false, priority = false, showInterestBox = false }: any) {
  const requireLogin = useRequireLogin();
  const { showLoginGate, loginGate } = useLoginGate();
  const isOwner = currentUser?.username === post?.author?.username;
  const [hiding, setHiding] = useState(false);
  const [countDelta, setCountDelta] = useState(0);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const router = useRouter();
  // Own-post actions (app-only, owner order Dec 5 00:22): on the
  // signed-in user's OWN original posts (reposts cannot be boosted),
  // two small buttons sit next to the author name — "Analysis" (this
  // post's stats) and "Boost" (boost this post with Coins). Only on
  // the user's own posts, never on other people's. The Coins Boost is
  // for ALL countries, so there is NO Pakistan (PK) gate here — the
  // old isBoostCountryPk gate was removed with the 1-hour Coins
  // Boost. The Boost page itself is app-gated (inApp).
  const inApp = useInFrianzoApp();
  const showOwnPostActions = inApp && isOwner && !offline && !post.originalPost;
  // Tap-to-open guard: PostContent copies text on a 500ms long-press, so a
  // press held >= 500ms must NOT navigate (it was a copy, not a tap).
  const pressStartRef = useRef(0);
  // Guard: skip posts with missing author (prevents crash)
  if (!post?.author) return null;
  // Repost-of-repost rows created before the backend root fix point at
  // an intermediate repost with empty content, so the inner card looked
  // blank and the real post was lost. Unwrap to the root original for
  // display; the header still shows who reposted. Depth-capped so a
  // malformed cycle can never loop.
  let rootOriginal = post.originalPost || null;
  for (let depth = 0; depth < 10 && rootOriginal?.originalPost; depth++) {
    rootOriginal = rootOriginal.originalPost;
  }

  // Live comment count updates (add/delete) without parent refetch
  useEffect(() => {
    function onCountChange(e: any) {
      if (e.detail?.postId === post.id && typeof e.detail?.delta === 'number') {
        setCountDelta((d) => d + e.detail.delta);
      }
    }
    window.addEventListener('frianzo-comment-count', onCountChange);
    return () => window.removeEventListener('frianzo-comment-count', onCountChange);
  }, [post.id]);
  const cardRef = useRef<HTMLDivElement>(null);
  const viewedRef = useRef(false);

  useEffect(() => {
    // Guest views are NOT counted in phase 1 (no guest identity, and
    // the view endpoint is auth-only): skip the view call entirely
    // for guests instead of firing a 401 on every post scrolled past.
    if (offline || !currentUser?.id || !cardRef.current) return;
    // VIEW FIX (2026-11-10, Maria-stuck root cause): re-arm the one-shot
    // view flag whenever this effect runs — in particular when the signed-in
    // viewer changes (currentUser?.id in the deps below). Account switching
    // is a client-side transition with NO full page reload, and keyed
    // PostCard instances are reused across re-renders, so without this reset
    // a view recorded under the previous account leaves viewedRef=true and
    // the observer never fires again under the new account: the post stays
    // "unseen" for the new account and the NEWEST UNSEEN pin keeps it at #1
    // on every refresh, no matter how often it is scrolled past or opened.
    viewedRef.current = false;
    const el = cardRef.current;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !viewedRef.current) {
        viewedRef.current = true;
        recordPostView(post.id).catch(() => { viewedRef.current = false; });
      }
    }, { threshold: 0.25 }); // VIEW RULE (2026-11-10): 0.25, not 0.6 — a tall photo
    // card can never be 60% visible on screen, so its view was never
    // recorded and the post kept returning on every refresh. 25% visible
    // means the post was shown; that is enough to count it as seen.
    observer.observe(el);
    return () => observer.disconnect();
  }, [post.id, offline, currentUser?.id]);

  function handleShareClick() {
    // Share is login-gated for guests (owner correction 2026-11-29):
    // the Login Required card appears first, before the share sheet
    // opens. After login the guest returns here and can share. The
    // share event itself is still recorded by ShareModal once opened.
    if (!currentUser) { showLoginGate('share'); return; }
    onShare(post.id);
  }

  async function handleHideClick() {
    // Guest gate: hiding is a personalisation action — redirect to
    // /login?next=<this page> BEFORE the API call, so a guest never taps
    // Hide and watches nothing happen (the old silent 401). The menu's
    // Hide item already gates the same way (PostMenu handleHide).
    if (!requireLogin(currentUser)) return;
    if (hiding) return;
    setHiding(true);
    const result = await hidePost(post.id);
    if (result.success) onDeleted(post.id);
    else setHiding(false);
  }

  return (
    <div ref={cardRef} className="w-full overflow-hidden border-b-[8px] border-slate-100 bg-white" onContextMenu={(e) => e.preventDefault()}>
      <div className="flex items-start justify-between p-3 pb-2">
        {post.originalPost ? (
          // Repost header (owner report 2026-12-15): the sharer gets the
          // same professional header as a normal post — profile photo,
          // name and verified badge — with "reposted · time" as the
          // small grey sub-line, Facebook-style. The old header was a
          // tiny text-only line with NO avatar, so who shared the post
          // was easy to miss even though the DTO already carries
          // author.profilePictureUrl. Avatar falls back to a letter
          // circle when the sharer has no photo.
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Link href={`/u/${post.author.username}`} className="shrink-0" tabIndex={-1} aria-hidden="true">
              <Avatar url={post.author.profilePictureUrl} name={post.author.displayName} />
            </Link>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex min-w-0 items-center gap-1.5">
                <Link href={`/u/${post.author.username}`} title={post.author.displayName}
                  className="min-w-0 truncate text-[15px] font-semibold text-slate-900"
                >
                  {post.author.displayName}</Link>{post.author.isVerified && <span className="shrink-0"><VerifiedBadge /></span>}
              </div>
              <span className="flex items-center gap-1 text-xs text-slate-500">
                <RepostIcon />
                <span className="whitespace-nowrap">reposted · {timeAgo(post.createdAt)}</span>
              </span>
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Link href={`/u/${post.author.username}`}>
              <Avatar url={post.author.profilePictureUrl} name={post.author.displayName} />
            </Link>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex min-w-0 items-center gap-1.5">
                <Link href={`/u/${post.author.username}`} title={post.author.displayName}
                  className="min-w-0 max-w-[60%] truncate text-[15px] font-semibold text-slate-900"
                >
                  {post.author.displayName}</Link>{post.author.isVerified && <span className="shrink-0"><VerifiedBadge /></span>}{showOwnPostActions && (<><span className="shrink-0 text-slate-400">·</span><button type="button" onClick={() => setShowAnalysis(true)} className="shrink-0 whitespace-nowrap text-[15px] font-semibold text-blue-600">Analysis</button><span className="shrink-0 text-slate-400">·</span><Link href={boostHref('post', post.id)} className="shrink-0 whitespace-nowrap text-[15px] font-semibold text-blue-600">Boost</Link></>)}
                {!isOwner && !offline && (
                  <span className="shrink-0 whitespace-nowrap">
                    <FollowButton userId={post.author.id} status={post.friendStatus} />
                  </span>
                )}
              </div>
              {post.taggedUsers?.length > 0 && (
                <span className="block text-xs text-slate-500">
                  with{' '}
                  {post.taggedUsers.map((t: any, i: number) => (
                    <span key={t.id}>
                      {i > 0 && ', '}
                      <span className="font-medium text-slate-700">{t.displayName}</span>
                    </span>
                  ))}
                </span>
              )}
              <span className="text-xs text-slate-500">{timeAgo(post.createdAt)}{post.location && <> · {post.location}</>}
                {post.isPinned && <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">📌 Pinned</span>}
              </span>
            </div>
          </div>
        )}
        {!offline && (
          <div className="flex shrink-0 items-center gap-0.5">
            <PostMenu postId={post.id} authorId={post.author.id} isOwner={isOwner} content={post.content} commentAudience={post.commentAudience} friendStatus={post.friendStatus} isPinned={post.isPinned} isSaved={!!post.isSaved} currentUser={currentUser}
              onUpdated={(content: string, commentAudience: string) => onUpdated(post.id, content, commentAudience)}
              onDeleted={() => onDeleted(post.id)}
              onPinToggle={(pinned: boolean) => onUpdated(post.id, post.content, post.commentAudience, pinned)} />
            <button
              onClick={handleHideClick}
              disabled={hiding}
              aria-label="Hide this post"
              className="rounded-full p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
            >
              <CloseIcon />
            </button>
          </div>
        )}
      </div>

      <div
        onPointerDown={() => { pressStartRef.current = Date.now(); }}
        onClick={() => { if (Date.now() - pressStartRef.current < 500) router.push(`/post/${post.id}`); }}
        className="cursor-pointer"
      >
        {post.content && (post.backgroundStyle && !post.imageUrl ? (
          <div className={`mx-3 mb-2 flex min-h-56 items-center justify-center rounded-2xl p-6 text-center ${POST_BACKGROUND_CLASSES[post.backgroundStyle] || ''}`}>
            <PostContent text={post.content} className="whitespace-pre-wrap text-2xl font-bold leading-snug text-white" />
          </div>
        ) : (
          <PostContent text={post.content} className="whitespace-pre-wrap px-3 pb-2 text-[15px] leading-snug text-slate-900" />
        ))}
        {post.imageUrl && <SmartImage src={post.imageUrl} mediumSrc={post.imageMediumUrl} thumbSrc={post.imageThumbUrl} imageWidth={post.imageWidth} imageHeight={post.imageHeight} priority={priority} alt={post.content ? post.content.slice(0, 120) : `Photo by ${post.author.displayName}`} />}
      </div>

      {rootOriginal && (
        <div className="mx-3 mb-2 overflow-hidden rounded-xl border p-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <Link href={`/u/${rootOriginal.author.username}`}>
              <Avatar url={rootOriginal.author.profilePictureUrl} name={rootOriginal.author.displayName} />
            </Link>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex min-w-0 items-center gap-1">
                <Link href={`/u/${rootOriginal.author.username}`} className="min-w-0 truncate text-[15px] font-semibold text-slate-900">{rootOriginal.author.displayName}</Link>
                {rootOriginal.author.isVerified && <span className="shrink-0"><VerifiedBadge /></span>}
              </div>
              <span className="text-xs text-slate-500">{timeAgo(rootOriginal.createdAt)}</span>
            </div>
          </div>
          <div
            onPointerDown={() => { pressStartRef.current = Date.now(); }}
            onClick={() => { if (Date.now() - pressStartRef.current < 500) router.push(`/post/${rootOriginal.id}`); }}
            className="cursor-pointer"
          >
            {rootOriginal.content && (rootOriginal.backgroundStyle && !rootOriginal.imageUrl ? (
              <div className={`mt-2 flex min-h-40 items-center justify-center rounded-lg p-5 text-center ${POST_BACKGROUND_CLASSES[rootOriginal.backgroundStyle] || ''}`}>
                <PostContent text={rootOriginal.content} className="whitespace-pre-wrap text-xl font-bold text-white" />
              </div>
            ) : (
              <PostContent text={rootOriginal.content} className="mt-2 whitespace-pre-wrap text-sm text-slate-800" />
            ))}
            {rootOriginal.imageUrl && <SmartImage src={rootOriginal.imageUrl} mediumSrc={rootOriginal.imageMediumUrl} thumbSrc={rootOriginal.imageThumbUrl} imageWidth={rootOriginal.imageWidth} imageHeight={rootOriginal.imageHeight} alt={rootOriginal.content ? rootOriginal.content.slice(0, 120) : `Photo by ${rootOriginal.author.displayName}`} className="mt-2 rounded-lg" />}
          </div>
        </div>
      )}

      {post.isBoosted && inApp && post.boostButton && !isOwner && (
        <BoostCtaButton button={post.boostButton} />
      )}

      {showInterestBox && !offline && currentUser && <InterestBox post={post} />}

      <ReactionSummary post={post} countDelta={countDelta} />

      <div className={`flex items-center border-t border-slate-100 px-2 py-1 ${offline ? 'pointer-events-none opacity-50' : ''}`}>
        <ReactionButton postId={post.id} myReaction={post.myReaction} likeCount={post.likeCount} currentUser={currentUser} onChange={(reaction: string | null, count: number) => onReactionChange(post.id, reaction, count)} />
        <button onClick={() => onToggleComments(post.id)} aria-label="Comment" className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-3 text-slate-600 transition-transform duration-100 active:scale-90 active:bg-slate-100">
          <CommentIcon />
          <span className="text-sm font-medium">Comment</span>
        </button>
        <button onClick={handleShareClick} aria-label="Share" className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-3 text-slate-600 transition-transform duration-100 active:scale-90 active:bg-slate-100">
          <ShareIcon />
          <span className="text-sm font-medium">Share</span>
        </button>
      </div>
      {loginGate}
      {/* Post Analysis (owner order Dec 5 00:22): the stats for THIS
          post, shown only to its owner. Likes / Comments / Shares are
          the live counts the card already carries; Boost shows
          whether this post is currently boosted. Per-post VIEWS are
          not shown — the app records a view per post but has no
          per-post view count to display (a small GET endpoint would
          be needed; that is a separate owner decision, not built
          here). */}
      {showAnalysis && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={() => setShowAnalysis(false)} role="dialog" aria-modal="true" aria-label="Post analysis">
          <div className="w-full max-w-sm rounded-t-2xl bg-white p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Post Analysis</h2>
              <button type="button" onClick={() => setShowAnalysis(false)} aria-label="Close" className="rounded-full p-2 text-slate-500 active:bg-slate-100">✕</button>
            </div>
            <p className="mt-1 text-xs text-slate-500">Posted {new Date(post.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 px-2 py-3">
                <div className="text-lg font-bold text-slate-900">{post.likeCount || 0}</div>
                <div className="text-xs text-slate-500">Likes</div>
              </div>
              <div className="rounded-xl bg-slate-50 px-2 py-3">
                <div className="text-lg font-bold text-slate-900">{Math.max(0, (post.commentCount || 0) + countDelta)}</div>
                <div className="text-xs text-slate-500">Comments</div>
              </div>
              <div className="rounded-xl bg-slate-50 px-2 py-3">
                <div className="text-lg font-bold text-slate-900">{post.shareCount || 0}</div>
                <div className="text-xs text-slate-500">Shares</div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
              <span className="text-sm text-slate-600">Boost</span>
              {post.isBoosted ? (
                <span className="text-sm font-semibold text-blue-600">Boosted — live now</span>
              ) : (
                <Link href={boostHref('post', post.id)} onClick={() => setShowAnalysis(false)} className="text-sm font-semibold text-blue-600">Not boosted — Boost now</Link>
              )}
            </div>
            <p className="mt-3 text-xs text-slate-400">Views per post are not shown yet — the app records views but has no per-post view count to display.</p>
          </div>
        </div>
      )}
    </div>
  );
}
