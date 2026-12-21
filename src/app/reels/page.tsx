'use client';
import WholeImage from '@/components/WholeImage';

import { useEffect, useRef, useState, Suspense } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import { toggleFollow } from '@/lib/api/userApi';
import ShareModal from '@/components/ShareModal';
import ReelCommentsModal from '@/components/ReelCommentsModal';
import ReelReportModal from '@/components/ReelReportModal';
import { fetchReelsConfig, fetchReelFeed, fetchMyReelStatus, toggleReelLike, toggleReelFavorite, deleteReel, recordReelView, fetchReelById, getReelDownloadUrl } from '@/lib/api/reelApi';
import { useDataSaver, isDataSaver } from '@/lib/dataSaver';
import { fetchReelComments } from '@/lib/api/reelCommentApi';
import { setPendingReelVideo } from '@/lib/pendingReelVideo';
import { cacheReelVideo, getOfflineReels } from '@/lib/offline/reelCache';
import VerifiedBadge from '@/components/VerifiedBadge';
import Avatar from '@/components/Avatar';
import { useInFrianzoApp } from '@/lib/useInFrianzoApp';
import { useRequireLogin } from '@/lib/auth/requireLogin';
import { useLoginGate } from '@/components/LoginGateOverlay';
import LimitCompleteCard from '@/components/LimitCompleteCard';
import { timeAgo } from '@/components/PostCard';
import Skeleton from '@/components/Skeleton';

interface Reel { id: string; videoUrl: string; thumbnailUrl?: string | null; caption: string | null; category?: string | null; durationSec: number | null; createdAt: string; likeCount: number; viewCount?: number; shareCount?: number; liked: boolean; favorited: boolean; isMine: boolean; isBoosted?: boolean; friendStatus?: string; commentCount?: number; shareCode?: string | null; author: { id: string; username: string; displayName: string; profilePictureUrl?: string; isVerified?: boolean }; }
function HeartIcon({ filled, size = 30 }: { filled: boolean; size?: number }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? '#f43f5e' : 'none'} stroke={filled ? '#f43f5e' : 'white'} strokeWidth="2"><path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z" /></svg>; }
function PlayIcon({ playing }: { playing: boolean }) { return playing ? <svg width="26" height="26" viewBox="0 0 24 24" fill="white" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg> : <svg width="26" height="26" viewBox="0 0 24 24" fill="white" aria-hidden="true"><path d="M8 5.8v12.4c0 .8.9 1.3 1.6.9l9.4-6.2a1.1 1.1 0 000-1.8L9.6 4.9C8.9 4.5 8 5 8 5.8z" /></svg>; }
function MoreIcon() { return <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2"><circle cx="5" cy="12" r="1.2" fill="white" /><circle cx="12" cy="12" r="1.2" fill="white" /><circle cx="19" cy="12" r="1.2" fill="white" /></svg>; }
function MuteIcon() { return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></svg>; }
function UnmuteIcon() { return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.5 8.5a5 5 0 010 7" /><path d="M18.5 5.5a9 9 0 010 13" /></svg>; }
function ReelNotice({ message, confirm, onClose, onConfirm }: { message: string; confirm?: boolean; onClose: () => void; onConfirm?: () => void }) {
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 px-5 backdrop-blur-sm" onClick={onClose}>
    <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100" onClick={(e) => e.stopPropagation()}>
      <div className="mb-3 flex items-center gap-3">
        <WholeImage src="/logo.png" alt="Frianzo" className="h-9 w-9 object-contain" />
        <h3 className="text-base font-semibold">{confirm ? 'Confirm action' : 'Frianzo'}</h3>
      </div>
      <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        {confirm && <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</button>}
        <button type="button" onClick={confirm ? onConfirm : onClose} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-slate-100">{confirm ? 'Delete' : 'OK'}</button>
      </div>
    </div>
  </div>;
}


function ReelOptionIcon({ type }: { type: 'interested' | 'not-interested' | 'save' | 'copy' | 'download' | 'delete' | 'report' }) {
  const paths = {
    interested: <path d="M20 6L9 17l-5-5" />,
    'not-interested': <><circle cx="12" cy="12" r="9" /><line x1="8" y1="8" x2="16" y2="16" /></>,
    save: <path d="M6 4a2 2 0 012-2h8a2 2 0 012 2v18l-6-4-6 4V4z" />,
    download: <path d="M12 3v12m0 0l-5-5m5 5l5-5M5 20h14" />,
    copy: <><rect x="8" y="8" width="11" height="12" rx="2" /><path d="M5 16H4a2 2 0 01-2-2V4a2 2 0 012-2h8a2 2 0 012 2v1" /></>,
    delete: <><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M7 7l1 14h8l1-14" /></>,
    report: <><path d="M5 21V4" /><path d="M5 5c4-3 6 3 14 0v9c-8 3-10-3-14 0" /></>,
  };
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type]}</svg>;
}

function ReelMoreOptionsSheet({ isMine, favorited, loading, onBoost, onInterested, onNotInterested, onSave, onCopyLink, onSaveVideo, onDelete, onReport, onClose }: { isMine: boolean; favorited: boolean; loading: boolean; onBoost?: () => void; onInterested: () => void; onNotInterested: () => void; onSave: () => void; onCopyLink: () => void; onSaveVideo: () => void; onDelete: () => void; onReport: () => void; onClose: () => void }) {
  const [dragY, setDragY] = useState(0);
  const [pullStartY, setPullStartY] = useState<number | null>(null);
  const CLOSE_THRESHOLD = 100;

  function startPull(y: number) {
    setPullStartY(y);
    setDragY(0);
  }

  function movePull(e: React.TouchEvent<HTMLDivElement>) {
    if (pullStartY === null) return;
    const dy = e.touches[0].clientY - pullStartY;
    if (dy < 0) {
      setPullStartY(null);
      setDragY(0);
      return;
    }
    e.preventDefault();
    setDragY(dy);
  }

  function endPull() {
    if (pullStartY === null) return;
    const shouldClose = dragY > CLOSE_THRESHOLD;
    setPullStartY(null);
    setDragY(0);
    if (shouldClose) onClose();
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50" onClick={onClose}>
      <div
        className="flex w-full max-w-xl min-h-0 flex-col rounded-t-2xl bg-white shadow-2xl"
        style={{ height: 'auto', maxHeight: '78vh', transform: `translateY(${dragY}px)`, transition: pullStartY !== null ? 'none' : 'transform 0.2s ease' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex flex-col items-center py-2"
          style={{ touchAction: 'none' }}
          onTouchStart={(e) => startPull(e.touches[0].clientY)}
          onTouchMove={movePull}
          onTouchEnd={endPull}
          onTouchCancel={() => { setPullStartY(null); setDragY(0); }}
        >
          <span className="h-1 w-10 rounded-full bg-slate-300" />
        </div>
        <div className="border-b border-slate-200 px-4 pb-3 text-center">
          <div className="text-sm font-semibold text-slate-900">More options</div>
          <div className="mt-0.5 text-[11px] text-slate-400">Reel actions</div>
        </div>
        <div
          className="min-h-0 overflow-y-auto overscroll-contain px-3 py-3"
          style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y', overscrollBehaviorY: 'contain' }}
          onWheel={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {loading ? (
            <div className="space-y-2 py-1" role="status" aria-label="Loading more options">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="flex items-center gap-3 rounded-xl px-3.5 py-3">
                  <Skeleton className="h-5 w-5 rounded-full" />
                  <Skeleton className="h-4 flex-1 max-w-44" />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1">
              <button type="button" onClick={onInterested} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3.5 text-left text-sm font-medium text-slate-900 hover:bg-slate-100 active:bg-slate-200"><span className="text-slate-600"><ReelOptionIcon type="interested" /></span><span>Interested</span></button>
              <button type="button" onClick={onNotInterested} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3.5 text-left text-sm font-medium text-slate-900 hover:bg-slate-100 active:bg-slate-200"><span className="text-slate-600"><ReelOptionIcon type="not-interested" /></span><span>Not interested</span></button>
              <button type="button" onClick={onSave} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3.5 text-left text-sm font-medium text-slate-900 hover:bg-slate-100 active:bg-slate-200"><span className="text-slate-600"><ReelOptionIcon type="save" /></span><span>{favorited ? 'Remove from saved' : 'Save reel'}</span></button>
              <button type="button" onClick={onSaveVideo} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3.5 text-left text-sm font-medium text-slate-900 hover:bg-slate-100 active:bg-slate-200"><span className="text-slate-600"><ReelOptionIcon type="download" /></span><span>Save video</span></button>
              <button type="button" onClick={onCopyLink} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3.5 text-left text-sm font-medium text-slate-900 hover:bg-slate-100 active:bg-slate-200"><span className="text-slate-600"><ReelOptionIcon type="copy" /></span><span>Copy link</span></button>
              {onBoost && (
                <button type="button" onClick={onBoost} className="flex w-full items-center gap-3 rounded-xl bg-blue-600 px-3.5 py-3.5 text-left text-sm font-semibold text-white hover:bg-blue-700 active:bg-blue-800"><span>Boost</span></button>
              )}
              {isMine ? (
                <button type="button" onClick={onDelete} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3.5 text-left text-sm font-medium text-red-600 hover:bg-red-50 active:bg-red-100"><span><ReelOptionIcon type="delete" /></span><span>Delete reel</span></button>
              ) : (
                <button type="button" onClick={onReport} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3.5 text-left text-sm font-medium text-red-600 hover:bg-red-50 active:bg-red-100"><span><ReelOptionIcon type="report" /></span><span>Report reel</span></button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PlusIcon() { return <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>; }
function ShareIcon() { return <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><line x1="8.3" y1="10.7" x2="15.7" y2="6.3" /><line x1="8.3" y1="13.3" x2="15.7" y2="17.7" /></svg>; }
function CommentIcon() { return <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" /></svg>; }

type HeartBurst = { id: number; left: number; top: number };

// Every reel is one snap stop in the scroller, so a reel's slide position
// is simply its index. All scroll and stepping math (wheel/key driver, tab
// restore) works in slide positions, which are the reel indexes themselves.

function getNotInterestedIds(): Set<string> {
  try {
    const saved = JSON.parse(localStorage.getItem('frianzo_reel_interest_feedback') || '{}');
    return new Set(Object.keys(saved).filter((id) => saved[id] === 'not_interested'));
  } catch {
    return new Set();
  }
}

function ReelItem({ reel, index, active, forcePause, preload, preloadMeta, feedBusy, cacheUserId, offlineMode, onLikeChange, onFavoriteChange, onDeleted, onFollowed, onCommentCountChange, onEnded }: { reel: Reel; index: number; active: boolean; forcePause: boolean; preload: boolean; preloadMeta: boolean; feedBusy: boolean; cacheUserId?: string; offlineMode?: boolean; onLikeChange: (id: string, liked: boolean, count: number) => void; onFavoriteChange: (id: string, favorited: boolean) => void; onDeleted: (id: string) => void; onFollowed: (userId: string) => void; onCommentCountChange: (id: string, delta: number) => void; onEnded?: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastTapRef = useRef(0);
  const userPausedRef = useRef(false);
  const [videoError, setVideoError] = useState<number | null>(null);
  const [videoStalled, setVideoStalled] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const autoRetryRef = useRef(false);
  const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartTimersRef = useRef<number[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isVideoLoading, setIsVideoLoading] = useState(true);
  const dataSaver = useDataSaver();
  const manualPlayRef = useRef(false);
  const [progress, setProgress] = useState(0);
  const [liking, setLiking] = useState(false);
  const [following, setFollowing] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [favoriting, setFavoriting] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsCursor, setCommentsCursor] = useState<string | null>(null);
  const [commentsHasMore, setCommentsHasMore] = useState(false);
  const [commentsLoadingMore, setCommentsLoadingMore] = useState(false);
  const [heartBursts, setHeartBursts] = useState<HeartBurst[]>([]);
  const [showControls, setShowControls] = useState(false);
  const [viewCount, setViewCount] = useState(reel.viewCount || 0);
  const [cachedOffline, setCachedOffline] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [notice, setNotice] = useState<{ message: string; confirm: boolean } | null>(null);
  const [downloadState, setDownloadState] = useState<{ active: boolean; progress: number; status: 'idle' | 'downloading' | 'complete' | 'error' }>({ active: false, progress: 0, status: 'idle' });
  const [moreOpen, setMoreOpen] = useState(false);
  // N3 fix: prompt only on REAL interest, never on feed position. The old
  // `index % 6 === 2` rule asked on every 3rd/9th reel even if skipped.
  // watchedEnough = this reel actually watched (>=3s, or >=90% of a short
  // reel); a like also counts as engagement. feedbackGiven also honours
  // a choice already saved for this reel id, so a remount can't re-prompt.
  const [feedbackGiven, setFeedbackGiven] = useState(() => { try { const saved = JSON.parse(localStorage.getItem('frianzo_reel_interest_feedback') || '{}'); return !!saved[reel.id]; } catch { return false; } });
  const [watchedEnough, setWatchedEnough] = useState(false);
  const [moreOptionsLoaded, setMoreOptionsLoaded] = useState(false);
  const [moreOptionsLoading, setMoreOptionsLoading] = useState(false);
  const moreOptionsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { user: currentUser } = useAuth();
  const requireLogin = useRequireLogin();
  const { showLoginGate, loginGate } = useLoginGate();
  // Boost (app-only): the Boost option in the More sheet shows only
  // inside the frianzo-app WebView, on the signed-in user's OWN reels.
  // The Coins Boost is for ALL countries (owner Dec 5 00:10), so
  // there is NO Pakistan (PK) gate — the old isBoostCountryPk gate
  // was removed with the 1-hour Coins Boost. (No "Ad" badge: owner
  // order Dec 5 00:11 — a boosted reel looks like a normal reel.)
  const inApp = useInFrianzoApp();
  const showReelBoost = inApp && reel.isMine;
  const CAPTION_LIMIT = 80;
  const captionLong = (reel.caption?.length || 0) > CAPTION_LIMIT;
  const captionShown = !captionLong || captionExpanded ? reel.caption : `${reel.caption!.slice(0, CAPTION_LIMIT)}...`;

  // First-load speed (2026-12-14): poster applies immediately in render
  // for the active/next slides only. The old gating waited for the full
  // thumbnail download (plain black until then) and every mounted slide
  // (10) downloaded its thumbnail at once, competing with the first
  // video. A progressively painting real photo beats a black screen.
  const posterUrl = (active || preload || preloadMeta) ? (reel.thumbnailUrl || undefined) : undefined;
  function revealControls() { setShowControls(true); if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current); controlsTimerRef.current = setTimeout(() => setShowControls(false), 2500); }
  // Error-code-2 fix: adaptive stall timeout + cache-busting retry.
  // A slow link (e.g. ~2 K/s) must not be declared dead after a fixed 12s:
  // the wait grows when the browser reports a slow connection, and it
  // resets whenever buffered data actually advances.
  function stallTimeoutMs() {
    try {
      const conn = (navigator as unknown as { connection?: { effectiveType?: string; downlink?: number } }).connection;
      const type = conn?.effectiveType;
      const downlink = conn?.downlink;
      if (type === 'slow-2g' || type === '2g' || (typeof downlink === 'number' && downlink < 0.1)) return 30000;
      if (type === '3g' || (typeof downlink === 'number' && downlink < 0.5)) return 20000;
    } catch { /* navigator.connection is not available everywhere */ }
    return 12000;
  }
  function cacheBustedUrl(url: string) {
    try {
      const u = new URL(url);
      u.searchParams.set('frianzo_retry', String(Date.now()));
      return u.toString();
    } catch {
      const sep = url.includes('?') ? '&' : '?';
      return `${url}${sep}frianzo_retry=${Date.now()}`;
    }
  }
  // Retry with a fresh (cache-busted) URL so a stale failed fetch is not
  // repeated verbatim. Never retries the exact same URL.
  const mountedRef = useRef(true);
  function retryVideo(cacheBust: boolean) {
    // A retry timer can fire after unmount/tab switch; never touch a
    // detached video or set state on an unmounted slide.
    if (!mountedRef.current) return;
    const v = videoRef.current;
    if (!v) return;
    setVideoStalled(false);
    setVideoError(null);
    setIsVideoLoading(true);
    setRetryNonce((n) => n + 1);
    if (cacheBust && reel.videoUrl) {
      try { v.setAttribute('src', cacheBustedUrl(reel.videoUrl)); } catch { /* keep the original src */ }
    }
    v.load();
    void v.play().catch(() => {});
  }
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current); if (moreOptionsTimerRef.current) clearTimeout(moreOptionsTimerRef.current); heartTimersRef.current.forEach((timer) => window.clearTimeout(timer)); }; }, []);
  async function openComments() {
    setCommentsOpen(true);
    setCommentsLoading(true);
    setCommentsCursor(null);
    setCommentsHasMore(false);
    setComments([]);
    const result = await fetchReelComments(reel.id);
    setCommentsLoading(false);
    if (result.success) {
      setComments(result.data.comments || []);
      setCommentsCursor(result.data.pagination?.nextCursor || null);
      setCommentsHasMore(!!result.data.pagination?.hasMore);
    }
  }
  async function loadMoreComments() {
    if (commentsLoadingMore || !commentsHasMore) return;
    setCommentsLoadingMore(true);
    const result = await fetchReelComments(reel.id, commentsCursor);
    setCommentsLoadingMore(false);
    if (!result.success) return;
    setComments((prev) => [...prev, ...(result.data.comments || [])]);
    setCommentsCursor(result.data.pagination?.nextCursor || null);
    setCommentsHasMore(!!result.data.pagination?.hasMore);
  }
  useEffect(() => { function refresh(e: Event) { const detail = (e as CustomEvent).detail; if (detail === reel.id && commentsOpen) void openComments(); } window.addEventListener('reel-comments-refresh', refresh); return () => window.removeEventListener('reel-comments-refresh', refresh); }, [reel.id, commentsOpen]);
  useEffect(() => {
    // Guest views are NOT counted in phase 1 (no guest identity, and
    // the view endpoint is auth-only): skip the view calls for guests.
    if (!active || !cacheUserId) return;
    const startTime = Date.now();
    // Record initial view
    void recordReelView(reel.id, 0).then((result) => {
      if (result.success) setViewCount(Number(result.data?.viewCount || 0));
    });
    // On unmount/deactivate, send watch duration
    return () => {
      const watchSec = (Date.now() - startTime) / 1000;
      if (watchSec >= 1) {
        void recordReelView(reel.id, watchSec);
      }
    };
  }, [active, reel.id, cacheUserId]);
  useEffect(() => {
    if (!active || !cacheUserId || !reel.videoUrl || reel.videoUrl.startsWith('blob:')) return;
    // Never let the offline-cache download compete with playback: it is a
    // SECOND full download of the same file, and on slow connections it
    // starves the playing video (spinner until the download finishes).
    // So don't fire it on a timer after activation — defer it until
    // playback no longer needs the bandwidth: the video has ENDED, or
    // it is buffered to (nearly) the end. If neither happens while this
    // slide is active, skip caching for this activation entirely.
    // Never cache on Data Saver (unchanged).
    if (isDataSaver()) return;
    const v = videoRef.current;
    if (!v) return;
    let cancelled = false;
    let fired = false;
    const fire = () => {
      if (cancelled || fired) return;
      fired = true;
      void cacheReelVideo(cacheUserId, reel).then((saved) => {
        if (!cancelled && saved) setCachedOffline(true);
      });
    };
    const checkBuffered = () => {
      const duration = v.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;
      try {
        if (v.buffered.length > 0 && v.buffered.end(v.buffered.length - 1) >= duration - 0.5) fire();
      } catch { /* buffered ranges can throw mid media-swap; the next event retries */ }
    };
    checkBuffered();
    v.addEventListener('progress', checkBuffered);
    v.addEventListener('timeupdate', checkBuffered);
    v.addEventListener('ended', fire);
    return () => {
      cancelled = true;
      v.removeEventListener('progress', checkBuffered);
      v.removeEventListener('timeupdate', checkBuffered);
      v.removeEventListener('ended', fire);
    };
  }, [active, cacheUserId, reel]);
  const showFollow = !reel.isMine && (reel.friendStatus === 'none' || reel.friendStatus === 'follow_back' || reel.friendStatus === 'follower');
  async function handleFollow(e: React.MouseEvent) { e.preventDefault(); e.stopPropagation(); if (!requireLogin(currentUser)) return; if (following) return; setFollowing(true); const result = await toggleFollow(reel.author.id); setFollowing(false); if (result.success && result.data.following) onFollowed(reel.author.id); }
  // preloadMeta (third slide) also keeps its src: preload="metadata"
  // without a src fetches nothing, and stripping it here undid the
  // metadata preload entirely (ChatGPT review 2026-12-14).
  useEffect(() => { const video = videoRef.current; if (!video) return; if (preload || preloadMeta) { if (!video.getAttribute('src')) video.setAttribute('src', reel.videoUrl); } else if (video.getAttribute('src')) { video.pause(); video.removeAttribute('src'); video.load(); setIsPlaying(false); } }, [preload, preloadMeta, reel.videoUrl]);
  useEffect(() => { const video = videoRef.current; if (!video) return; if (!active) { video.pause(); setIsPlaying(false); setProgress(0); manualPlayRef.current = false; return; } if (isDataSaver() && !manualPlayRef.current) { setIsPlaying(false); setIsVideoLoading(false); return; } video.currentTime = 0; userPausedRef.current = false; setVideoError(null); setVideoStalled(false); autoRetryRef.current = false; setShowControls(false); setIsPlaying(false); setIsVideoLoading(video.readyState < 2); setProgress(0); let cancelled = false; (async () => { for (let attempt = 0; attempt < 4 && !cancelled; attempt++) { try { video.muted = true; setIsMuted(true); await video.play(); if (cancelled) return; video.muted = false; setIsMuted(false); if (video.paused) { video.muted = true; setIsMuted(true); await video.play(); } setIsPlaying(true); return; } catch { if (video.error) return; await new Promise((resolve) => setTimeout(resolve, 250)); } } })(); return () => { cancelled = true; }; }, [active, dataSaver]);
  // Stall guard: if the ACTIVE slide stays in the loading state with no
  // buffered data advancing for the adaptive timeout (12s on a fast link,
  // up to 30s on a slow link), the download has stalled. This is NOT a
  // network Error code 2: it gets its own distinct "slow connection"
  // state, never the code-2 label. Before showing that state, one
  // automatic retry (cache-busted, after a 2s backoff) is attempted;
  // only if that retry also stalls is the stall state shown. Any exit
  // from the loading state — loadeddata/canplay, leaving the slide, or
  // a real error — runs the cleanup and cancels the check.
  useEffect(() => {
    if (!active || !isVideoLoading || videoError || videoStalled) return;
    const timeout = stallTimeoutMs();
    let stallStart = Date.now();
    let lastBufferedEnd = 0;
    const interval = window.setInterval(() => {
      const v = videoRef.current;
      if (!v) return;
      let bufferedEnd = 0;
      try { if (v.buffered.length > 0) bufferedEnd = v.buffered.end(v.buffered.length - 1); } catch { /* buffered ranges can throw mid media-swap */ }
      if (bufferedEnd > lastBufferedEnd + 0.01) { lastBufferedEnd = bufferedEnd; stallStart = Date.now(); return; }
      if (Date.now() - stallStart < timeout) return;
      window.clearInterval(interval);
      setIsVideoLoading(false);
      setIsPlaying(false);
      if (!autoRetryRef.current) {
        autoRetryRef.current = true;
        setIsVideoLoading(true);
        window.setTimeout(() => { retryVideo(true); }, 2000);
      } else {
        setVideoStalled(true);
      }
    }, 2000);
    return () => window.clearInterval(interval);
  }, [active, isVideoLoading, videoError, videoStalled, retryNonce]);
  useEffect(() => { const video = videoRef.current; if (!video || !active) return; if (forcePause) { video.pause(); setIsPlaying(false); } else if (video.paused) { video.play().then(() => setIsPlaying(true)).catch(() => {}); } }, [forcePause]);
  function toggleMute(e: React.MouseEvent) { e.preventDefault(); e.stopPropagation(); const video = videoRef.current; if (!video) return; video.muted = !video.muted; setIsMuted(video.muted); }
  function togglePlayback(e?: React.MouseEvent) { e?.preventDefault(); e?.stopPropagation(); const video = videoRef.current; if (!video) return; if (video.paused) { userPausedRef.current = false; video.play().then(() => setIsPlaying(true)).catch(() => {}); } else { userPausedRef.current = true; video.pause(); setIsPlaying(false); } revealControls(); }
  function handleVideoTap(e: React.MouseEvent<HTMLVideoElement>) { const now = Date.now(); if (now - lastTapRef.current < 300) { lastTapRef.current = 0; e.preventDefault(); e.stopPropagation(); if (!currentUser) { showLoginGate('like'); return; } if (!reel.liked && !liking) void handleLike(); const burst: HeartBurst = { id: Date.now() + Math.random(), left: 42 + Math.random() * 16, top: 38 + Math.random() * 22 }; setHeartBursts((items) => [...items, burst]); const timer = window.setTimeout(() => setHeartBursts((items) => items.filter((item) => item.id !== burst.id)), 700); heartTimersRef.current.push(timer); return; } lastTapRef.current = now; window.setTimeout(() => { if (lastTapRef.current !== now) return; lastTapRef.current = 0; revealControls(); }, 300); }
  async function handleLike() { if (!currentUser) { showLoginGate('like'); return; } if (liking) return; setLiking(true); const nextLiked = !reel.liked; const optimisticCount = Math.max(0, reel.likeCount + (nextLiked ? 1 : -1)); onLikeChange(reel.id, nextLiked, optimisticCount); const result = await toggleReelLike(reel.id); setLiking(false); if (result.success) onLikeChange(reel.id, result.data.liked, result.data.likeCount); else onLikeChange(reel.id, reel.liked, reel.likeCount); }
  async function handleFavorite() { if (!requireLogin(currentUser)) return; if (favoriting) return; setFavoriting(true); onFavoriteChange(reel.id, !reel.favorited); const result = await toggleReelFavorite(reel.id); setFavoriting(false); if (result.success) onFavoriteChange(reel.id, result.data.favorited); else onFavoriteChange(reel.id, reel.favorited); }
  async function handleDelete() { setNotice({ message: 'Delete this reel? This action cannot be undone.', confirm: true }); }
  async function confirmDelete() { setNotice(null); const result = await deleteReel(reel.id); if (result.success) onDeleted(reel.id); else setNotice({ message: 'Something went wrong. Please try again.', confirm: false }); }
  async function copyReelLink() {
    const link = window.location.origin + '/reels?id=' + encodeURIComponent(reel.id);
    try { await navigator.clipboard.writeText(link); setMoreOpen(false); }
    catch { setMoreOpen(false); setNotice({ message: 'Couldn\u2019t copy the link. Please try again.', confirm: false }); }
  }
  function handleSaveVideo() {
    // Downloading needs an account (phase-1 Save rule): guests go straight
    // to /login instead of hitting the auth-only download endpoint.
    if (!requireLogin(currentUser)) return;
    setMoreOpen(false);
    const url = getReelDownloadUrl(reel.id);
    setDownloadState({ active: true, progress: 0, status: 'downloading' });
    setNotice(null);
    const native = (window as any).FrianzoNative;
    if (native?.startReelDownload) {
      const started = native.startReelDownload(url);
      if (started === false) setDownloadState({ active: true, progress: 0, status: 'error' });
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `frianzo-reel-${reel.id}.mp4`;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }
  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    function onDownload(e: Event) {
      const detail = (e as CustomEvent).detail || {};
      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
      if (detail.status === 'progress') {
        setDownloadState({ active: true, progress: Math.max(0, Math.min(99, Number(detail.progress) || 0)), status: 'downloading' });
      } else if (detail.status === 'complete') {
        setDownloadState({ active: true, progress: 100, status: 'complete' });
        hideTimer = setTimeout(() => {
          setDownloadState({ active: false, progress: 0, status: 'idle' });
          hideTimer = null;
        }, 1000);
      } else if (detail.status === 'error') {
        setDownloadState({ active: false, progress: 0, status: 'idle' });
      }
    }
    window.addEventListener('frianzo-download-progress', onDownload);
    return () => {
      window.removeEventListener('frianzo-download-progress', onDownload);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, []);
  function openMoreOptions() {
    setMoreOpen(true);
    if (moreOptionsLoaded) return;
    setMoreOptionsLoading(true);
    if (moreOptionsTimerRef.current) clearTimeout(moreOptionsTimerRef.current);
    moreOptionsTimerRef.current = setTimeout(() => {
      setMoreOptionsLoaded(true);
      setMoreOptionsLoading(false);
      moreOptionsTimerRef.current = null;
    }, 280);
  }
  function handleInterestChoice(interested: boolean) {
    try {
      const key = 'frianzo_reel_interest_feedback';
      const saved = JSON.parse(localStorage.getItem(key) || '{}');
      saved[reel.id] = interested ? 'interested' : 'not_interested';
      localStorage.setItem(key, JSON.stringify(saved));
    } catch {}
    setMoreOpen(false);
    // Send to backend for feed personalization
    const feedbackValue = reel.category || reel.author?.id || '';
    if (feedbackValue) {
      const feedbackType = !interested
        ? (reel.category ? 'category' : 'creator')
        : (reel.category ? 'interested_category' : 'interested_creator');
      fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/users/me/not-interested`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ type: feedbackType, value: feedbackValue }),
      }).catch(() => {});
    }
    if (!interested) {
      setNotice({ message: "Thanks for your feedback. You'll see fewer reels like this.", confirm: false });
      onDeleted(reel.id);
    } else {
      setNotice({ message: "We'll show you more like this.", confirm: false });
    }
  }

  function handleManualPlay() {
    const video = videoRef.current;
    if (!video) return;
    manualPlayRef.current = true;
    setVideoStalled(false);
    setIsVideoLoading(true);
    video.muted = true;
    setIsMuted(true);
    video.play().then(() => { setIsPlaying(true); setIsVideoLoading(false); video.muted = false; setIsMuted(false); }).catch(() => setIsVideoLoading(false));
  }

  return <div className="relative flex h-full w-full flex-shrink-0 items-center justify-center overflow-hidden bg-black">
    <video ref={videoRef} src={(preload || preloadMeta) ? reel.videoUrl : undefined} poster={posterUrl} playsInline controls={false} muted={isMuted} preload={dataSaver && !manualPlayRef.current ? 'none' : (preload ? 'auto' : preloadMeta ? 'metadata' : 'none')} className="absolute inset-0 h-full w-full select-none object-contain" style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }} onContextMenu={(e) => e.preventDefault()} onClick={handleVideoTap} onLoadStart={() => setIsVideoLoading(true)} onLoadedData={() => setIsVideoLoading(false)} onWaiting={() => setIsVideoLoading(true)} onCanPlay={(e) => { setIsVideoLoading(false); const v = e.currentTarget; if (active && !userPausedRef.current && !forcePause && v.paused && !(isDataSaver() && !manualPlayRef.current)) void v.play().then(() => setIsPlaying(true)).catch(() => {}); }} onPlaying={() => { setIsPlaying(true); setIsVideoLoading(false); setVideoError(null); setVideoStalled(false); }} onError={(e) => { const code = e.currentTarget.error?.code || 4; if (code === 2 && active && !autoRetryRef.current) { autoRetryRef.current = true; setIsVideoLoading(true); window.setTimeout(() => { retryVideo(true); }, 1500); return; } setIsVideoLoading(false); setIsPlaying(false); setVideoError(code); }} onPause={(e) => { setIsPlaying(false); const v = e.currentTarget; if (active && !userPausedRef.current && !forcePause && !v.ended && !v.error && document.visibilityState === 'visible' && !(isDataSaver() && !manualPlayRef.current)) { v.muted = true; setIsMuted(true); void v.play().catch(() => {}); } }} onEnded={() => { setIsPlaying(false); if (active) onEnded?.(); }} onTimeUpdate={(e) => { const v = e.currentTarget; if (v.duration) setProgress((v.currentTime / v.duration) * 100); if (active && !watchedEnough && (v.currentTime >= 3 || (v.duration && v.currentTime >= v.duration * 0.9))) setWatchedEnough(true); }} />
    {active && dataSaver && !isPlaying && !manualPlayRef.current && (
      <button type="button" onClick={handleManualPlay} aria-label="Play video" className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 bg-black/30">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/90 shadow-xl">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="#0f172a"><path d="M8 5v14l11-7z" /></svg>
        </span>
        <span className="rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white">Tap to play</span>
      </button>
    )}
    {active && isVideoLoading && !feedBusy && <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center"><div className="h-12 w-12 animate-[spin_0.8s_linear_infinite] rounded-full border-4 border-white/30 border-t-white" aria-label="Loading video" /></div>}
    {active && videoStalled && !videoError && <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 px-6 text-center text-white"><p className="text-sm font-medium [text-shadow:0_1px_3px_rgba(0,0,0,0.8)]">Slow connection — this video is taking longer to load.</p><button type="button" onClick={(e) => { e.stopPropagation(); retryVideo(true); }} className="pointer-events-auto rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900">Try again</button><span className="text-[10px] text-white/60">Still loading on a slow connection</span></div>}
    {active && videoError && <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 px-6 text-center text-white"><p className="text-sm font-medium [text-shadow:0_1px_3px_rgba(0,0,0,0.8)]">This video can&apos;t be played right now.</p><button type="button" onClick={(e) => { e.stopPropagation(); retryVideo(true); }} className="pointer-events-auto rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900">Try again</button><span className="text-[10px] text-white/60">Error code {videoError}</span></div>}
    {offlineMode && <div className="pointer-events-none absolute left-3 top-20 z-30 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-medium text-white/90 backdrop-blur-sm">Offline</div>}
    {heartBursts.map((heart) => <div key={heart.id} className="pointer-events-none absolute z-30" style={{ left: `${heart.left}%`, top: `${heart.top}%`, transform: 'translate(-50%, -50%)' }}><div className="animate-[heartPop_700ms_ease-out_forwards] drop-shadow-[0_8px_24px_rgba(0,0,0,0.45)]"><HeartIcon filled size={105} /></div></div>)}
    <div className="absolute bottom-[var(--socialbar-height,0px)] left-0 right-0 z-20 group/progress px-3 pb-1 pt-3" onClick={(e) => { e.stopPropagation(); const bar = e.currentTarget; const rect = bar.getBoundingClientRect(); const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)); const video = videoRef.current; if (video && video.duration) { video.currentTime = ratio * video.duration; setProgress(ratio * 100); } }}>
      <div className="relative h-1 rounded-full bg-white/25 transition-all group-hover/progress:h-1.5">
        <div className="absolute left-0 top-0 h-full rounded-full bg-white" style={{ width: `${progress}%` }} />
        <div className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-white opacity-0 shadow transition-opacity group-hover/progress:opacity-100" style={{ left: `calc(${progress}% - 6px)` }} />
      </div>
    </div>
    <button onClick={toggleMute} aria-label={isMuted ? 'Unmute' : 'Mute'} className="absolute right-4 top-20 z-40 flex h-10 w-10 items-center justify-center rounded-full bg-black/60">{isMuted ? <MuteIcon /> : <UnmuteIcon />}</button>
    {active && !isPlaying && !isVideoLoading && !videoError && <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"><div className="flex h-20 w-20 items-center justify-center rounded-full bg-black/50"><svg width="36" height="36" viewBox="0 0 24 24" fill="white"><path d="M8 5v14l11-7z" /></svg></div></div>}
    {showControls && <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"><div className="pointer-events-auto flex items-center gap-8 px-4 py-3"><button aria-label="Play or pause" onClick={togglePlayback} className="flex h-14 w-14 items-center justify-center rounded-full bg-black/35 backdrop-blur-sm shadow-lg"><PlayIcon playing={isPlaying} /></button></div></div>}
    <div className="absolute bottom-[calc(0.5rem+var(--socialbar-height,0px))] left-0 right-16 z-10 p-4 pb-4 text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.8)]"><div className="relative mb-2 flex items-center gap-2"><Link href={`/u/${reel.author?.username}`} className="flex min-w-0 items-center gap-2"><span className="flex-shrink-0 overflow-hidden rounded-full border border-white/60"><Avatar url={reel.author?.profilePictureUrl} name={reel.author?.displayName} px={36} /></span><span className="min-w-0 truncate text-sm font-semibold">{reel.author?.displayName}</span>{reel.author?.isVerified && <VerifiedBadge size="sm" />}<span className="shrink-0 whitespace-nowrap text-xs text-white/70">· {timeAgo(reel.createdAt)}</span></Link>{showFollow && <button type="button" onClick={handleFollow} disabled={following} aria-label={(reel.friendStatus === 'follow_back' || reel.friendStatus === 'follower') ? 'Follow Back' : 'Follow'} className="shrink-0 whitespace-nowrap rounded-full border border-white/70 bg-black/45 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-sm disabled:opacity-50">{(reel.friendStatus === 'follow_back' || reel.friendStatus === 'follower') ? 'Follow Back' : 'Follow'}</button>}</div>{reel.category && <span className="mb-1 inline-block rounded-full bg-white/20 px-2 py-0.5 text-xs font-medium capitalize backdrop-blur-sm">#{reel.category}</span>}
      {!feedbackGiven && reel.category && active && (watchedEnough || reel.liked) && (
        <div className="mt-2 flex items-center gap-2 rounded-lg bg-black/40 px-3 py-2 backdrop-blur-sm">
          <span className="text-xs text-white/80">Interested in #{reel.category}?</span>
          <button
            onClick={(e) => { e.stopPropagation(); setFeedbackGiven(true); handleInterestChoice(true); }}
            className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-medium text-white"
          >
            Yes
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); setFeedbackGiven(true); handleInterestChoice(false); }}
            className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-medium text-white"
          >
            No
          </button>
        </div>
      )}{reel.caption && <p className="text-sm">{captionShown}{captionLong && <button onClick={(e) => { e.stopPropagation(); setCaptionExpanded((v) => !v); }} className="ml-1 font-semibold text-white/80">{captionExpanded ? 'less' : 'more'}</button>}</p>}<button type="button" onClick={(e) => { e.stopPropagation(); void openComments(); }} className="mt-3 flex w-full items-center rounded-full border border-white/30 bg-black/35 px-4 py-2.5 text-left text-sm text-white/75 backdrop-blur-sm transition hover:bg-black/45 active:scale-[0.99]" aria-label="Open comments"><span className="mr-2 flex h-6 w-6 items-center justify-center rounded-full bg-white/15"><CommentIcon /></span><span>Write a comment...</span></button></div>
    <div className="absolute bottom-[calc(1.5rem+var(--socialbar-height,0px))] right-3 z-20 flex flex-col items-center gap-4 pb-1 [text-shadow:0_1px_3px_rgba(0,0,0,0.9)] [&_svg]:drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]"><button onClick={(e) => { e.stopPropagation(); void handleLike(); }} className="flex flex-col items-center gap-1"><HeartIcon filled={reel.liked} /><span className="text-xs font-medium text-white">{reel.likeCount}</span></button><button onClick={(e) => { e.stopPropagation(); void openComments(); }} className="flex flex-col items-center gap-1"><CommentIcon /><span className="text-xs font-medium text-white">{reel.commentCount || 0}</span></button><button onClick={(e) => { e.stopPropagation(); if (!currentUser) { showLoginGate('share'); return; } setShareOpen(true); }} className="flex flex-col items-center gap-1"><ShareIcon /><span className="text-xs font-medium text-white">{reel.shareCount ? reel.shareCount : 'Share'}</span></button><div className="flex flex-col items-center gap-1 text-white"><span className="text-xs font-medium">{viewCount}</span><span className="text-[10px]">Views</span></div><button type="button" onClick={(e) => { e.stopPropagation(); openMoreOptions(); }} aria-label="More options" aria-expanded={moreOpen} className="flex flex-col items-center gap-1"><MoreIcon /><span className="text-xs font-medium text-white">More</span></button></div>
    {moreOpen && createPortal(<ReelMoreOptionsSheet
      isMine={reel.isMine}
      loading={moreOptionsLoading}
      favorited={reel.favorited}
      onBoost={showReelBoost ? () => { setMoreOpen(false); window.location.href = `/boost?type=reel&id=${encodeURIComponent(reel.id)}`; } : undefined}
      onInterested={() => handleInterestChoice(true)}
      onNotInterested={() => handleInterestChoice(false)}
      onSave={() => { setMoreOpen(false); void handleFavorite(); }}
      onCopyLink={() => { setMoreOpen(false); void copyReelLink(); }}
      onSaveVideo={handleSaveVideo}
      onDelete={() => { setMoreOpen(false); void handleDelete(); }}
      onReport={() => { if (!requireLogin(currentUser)) return; setMoreOpen(false); setReportOpen(true); }}
      onClose={() => setMoreOpen(false)}
    />, document.body)}
    {shareOpen && createPortal(<ShareModal onClose={() => setShareOpen(false)} reelId={reel.id} initialShareCode={reel.shareCode ?? null} />, document.body)}
    {commentsOpen && <ReelCommentsModal onClose={() => setCommentsOpen(false)} reelId={reel.id} comments={comments} currentUserId={currentUser?.id || ''} currentUserAvatar={currentUser?.profilePictureUrl} currentUserName={currentUser?.displayName} reelOwner={reel.isMine} loading={commentsLoading} hasMore={commentsHasMore} loadingMore={commentsLoadingMore} onLoadMore={loadMoreComments} onCountChange={(delta) => onCommentCountChange(reel.id, delta)} totalCount={reel.commentCount} />}
    {reportOpen && createPortal(<ReelReportModal reelId={reel.id} onClose={() => setReportOpen(false)} />, document.body)}
    {downloadState.active && downloadState.status === 'downloading' && <div className="pointer-events-none absolute bottom-[var(--socialbar-height,0px)] left-0 right-0 z-[60] h-[3px] bg-white/20">
      <div className="h-full bg-blue-500 transition-[width] duration-200 ease-out" style={{ width: `${downloadState.progress}%` }} />
    </div>}
    {notice && createPortal(<ReelNotice message={notice.message} confirm={notice.confirm} onClose={() => setNotice(null)} onConfirm={confirmDelete} />, document.body)}
    {loginGate}
  </div>;
}

function ReelsPage() {
  const router = useRouter();
  // H3 DEEP LINK: ?id= from a reel notification. The first-load effect
  // already prepends the target on a fresh page load, but it never re-runs
  // when the user taps a notification while already on /reels (SPA
  // navigation keeps this component mounted), so the tap used to land on
  // whatever reel was already first. This effect handles that case: it
  // jumps to the target if it is already loaded, otherwise fetches it
  // and puts it first. A deleted/private target simply leaves the feed
  // as-is instead of looping on failed fetches.
  const searchParams = useSearchParams();
  const deepLinkId = searchParams.get('id');
  const handledDeepLinkRef = useRef<string | null>(null);
  const fetchingDeepLinkRef = useRef<string | null>(null);
  const { user, loading: authLoading } = useAuth();
  const requireLogin = useRequireLogin();
  // Card-first gate for the Following tab (owner order 2026-12-01): the
  // same small Login Required card Like shows. Separate instance from
  // ReelItem's own gate (line 220) — this one lives in ReelsPage.
  const { showLoginGate, loginGate } = useLoginGate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadingMoreRef = useRef(false);
  // Authoritative feed position for keyboard/wheel stepping, held as a
  // SLIDE POSITION: every reel is a snap stop, so a slide position is the
  // same as its reel index, and position is the one coordinate space
  // the driver ever steps in. Kept in sync by the IntersectionObserver
  // below and set optimistically the moment a step starts, so a step
  // NEVER derives its start position from a mid-animation scrollTop read
  // (the old Math.round(scrollTop / clientHeight) read is what produced
  // the two-position jump).
  const currentPositionRef = useRef(0);
  // Target slide position of a programmatic step that is still animating.
  // While set, further wheel/key steps are dropped; cleared when the
  // observer reports the target slide as most-visible (ratio >= 0.8),
  // with a 1200 ms backstop so the driver can never wedge.
  const navInFlightRef = useRef<number | null>(null);
  // SKIP FIX (touch only): slide position where the current touch gesture
  // started, and whether that gesture is still un-settled. Wheel/keyboard
  // steps are already clamped to +-1 by goNext/goPrevious + navInFlight;
  // touch scrolling was NOT clamped at all (see onTouchEndRefresh comment
  // below), so a fast fling could settle 2-3 slides away.
  const touchStartPositionRef = useRef<number | null>(null);
  const touchUnsettledRef = useRef(false);
  const navBackstopTimerRef = useRef<number | undefined>(undefined);
  const [reels, setReels] = useState<Reel[]>([]);
  const [activeTab, setActiveTab] = useState<'foryou' | 'following'>('foryou');
  const activeTabRef = useRef<'foryou' | 'following'>('foryou');
  // Per-tab feed cache: switching back to a visited tab is instant, no reload
  const feedCacheRef = useRef<Record<'foryou' | 'following', { reels: Reel[]; hasMore: boolean; activeIndex: number; offset: number } | null>>({ foryou: null, following: null });
  // Tabs that have completed at least one feed load. A refresh
  // (pull-to-refresh) clears the cache and refetches, but must not
  // flash the skeleton over reels already on screen — so the loading
  // flag is only raised for a tab that never loaded. handleRefresh
  // never clears this; only a full remount resets it.
  const loadedTabsRef = useRef<Record<'foryou' | 'following', boolean>>({ foryou: false, following: false });
  // Raw server offset of the visible feed: advances by how many reels each
  // fetch RETURNS (before client-side dedupe), never by the deduped list
  // length — the server re-sorts per request, so pages overlap and a
  // length-derived offset stalls the feed (see loadMoreReels).
  const feedOffsetRef = useRef(0);
  // Subtle spinner for tab switches (full-screen 3-dots only on first page load)
  const [tabSwitching, setTabSwitching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  // Last first-reel poster, painted during the first load instead of a
  // black skeleton while the reels API answers (measured 4-12s).
  // Claude risk review 2026-12-14: the cache is scoped per account
  // (guest vs user id in both the storage key and the payload) and
  // carries the reel id, so one account's poster can never paint for
  // another and a poster whose reel is no longer first is discarded.
  // Final ChatGPT review: the state itself carries userId and render
  // requires it to match the current posterScope, so an account change
  // can never paint the previous account's poster before the read
  // effect for the new scope runs.
  // Only the https poster URL is stored — never base64 image data.
  const [cachedPoster, setCachedPoster] = useState<{ reelId: string; url: string; userId: string } | null>(null);
  const cachedPosterRef = useRef<{ reelId: string; url: string; userId: string } | null>(null);
  const posterScope = user?.id ? String(user.id) : 'guest';
  useEffect(() => {
    // Wait for auth to settle: reading the guest entry while a signed-in
    // session is still resolving could paint the wrong account's poster.
    if (authLoading) return;
    let cancelled = false;
    try {
      // Legacy unscoped entry (pre-review) could belong to any account.
      localStorage.removeItem('frianzo_reels_first_poster');
      const key = `frianzo_reels_first_poster:${posterScope}`;
      const raw = localStorage.getItem(key);
      const saved = raw ? JSON.parse(raw) : null;
      const age = Date.now() - Number(saved?.at);
      const valid = saved
        && saved.userId === posterScope
        && typeof saved.reelId === 'string' && saved.reelId.length > 0
        && typeof saved.url === 'string' && saved.url.startsWith('https://') && saved.url.length < 2048
        && Number.isFinite(age) && age >= 0 && age < 6 * 60 * 60 * 1000;
      if (!cancelled) {
        const next = valid ? { reelId: saved.reelId, url: saved.url, userId: posterScope } : null;
        cachedPosterRef.current = next;
        setCachedPoster(next);
      }
      if (raw && !valid) localStorage.removeItem(key);
    } catch { /* storage unavailable or corrupt entry: skeleton only */ }
    return () => { cancelled = true; };
  }, [authLoading, posterScope]);
  function discardCachedPoster() {
    cachedPosterRef.current = null;
    setCachedPoster(null);
    try { localStorage.removeItem(`frianzo_reels_first_poster:${posterScope}`); } catch { /* storage unavailable */ }
  }
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [uploadReady, setUploadReady] = useState(false);
  const [uploadMaxDuration, setUploadMaxDuration] = useState(60);
  const [reelsEnabled, setReelsEnabled] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Daily upload limit (owner order 2026-11-30): when the user hits the
  // 1 reel/day limit and taps the "+" button, show the "Limit Complete"
  // card instead of the plain notice pill.
  const [limitCard, setLimitCard] = useState(false);
  const [feedError, setFeedError] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [forcePause] = useState(false);
  // Pull-to-refresh state
  const [refreshing, setRefreshing] = useState(false);
  const [pullY, setPullY] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const pullStartYRef = useRef<number | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);

  // Keep the authoritative position in sync with the visible reel (tab
  // restores, first load, touch scrolling — everything that moves the
  // feed without going through the wheel/key step functions). A reel's
  // slide position is its index, so the sync is direct.
  useEffect(() => { currentPositionRef.current = activeIndex; }, [activeIndex]);

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    // 3-DOTS FIX: hide the pull indicator on release — dots are only for the
    // active pull, not for the whole reload (TikTok shows no top strip while
    // the next reel loads). The old code left pullY>70 through the fetch, so
    // the dots strip stayed in the scroll flow for the entire reload.
    setPullY(0);
    // Clear cache so the main loader fetches fresh (full logic with filters)
    feedCacheRef.current[activeTabRef.current] = null;
    setRefreshKey((k) => k + 1);
    // Scroll to top
    const root = document.getElementById('reels-feed');
    if (root) root.scrollTo({ top: 0 });
  }

  function onTouchStartRefresh(e: React.TouchEvent) {
    const root = feedRef.current;
    // SKIP FIX: record the gesture start in slide-position space even when
    // this is not a pull-to-refresh (the old early return skipped it).
    if (root && root.clientHeight) { touchStartPositionRef.current = Math.round(root.scrollTop / root.clientHeight); touchUnsettledRef.current = true; }
    if (!root || root.scrollTop > 0 || refreshing) return;
    pullStartYRef.current = e.touches[0].clientY;
  }

  function onTouchMoveRefresh(e: React.TouchEvent) {
    if (pullStartYRef.current === null || refreshing) return;
    const dy = e.touches[0].clientY - pullStartYRef.current;
    if (dy > 0) {
      setPullY(Math.min(dy, 120));
    }
  }

  function onTouchEndRefresh() {
    // Deliberately NO post-touch "one reel per swipe" correction here.
    // The old version re-checked the index 200ms after touchend and
    // smooth-scrolled back to one step from the swipe's start whenever
    // the view had moved further — but at 200ms a fast fling is still
    // mid-momentum, so the check read a position 2-3 slides ahead and
    // the "correction" yanked the view BACK toward where the swipe
    // began (owner report: fast scrolling repeatedly jumps back to the
    // old place). CSS snap-mandatory already settles every gesture on
    // the nearest slide in the direction of travel, for slow and fast
    // scrolling alike — let it do that job alone.
    if (pullStartYRef.current === null) return;
    pullStartYRef.current = null;
    if (pullY > 70 && !refreshing) {
      void handleRefresh();
    } else {
      setPullY(0);
    }
  }
  function switchTab(tab: 'foryou' | 'following') {
    if (tab === activeTabRef.current || tabSwitching) return;
    // Guests see the Following tab but must log in to use it (owner order
    // 2026-12-01): show the same small in-page Login Required card Like
    // shows — keep the For You feed in place, never switch or fetch
    // Following. Closing the card returns to the same reel.
    if (tab === 'following' && !user) { showLoginGate('following'); return; }
    const prevTab = activeTabRef.current;
    // Remember scroll position of the tab we're leaving
    const prevCached = feedCacheRef.current[prevTab];
    if (prevCached) { prevCached.activeIndex = activeIndex; prevCached.offset = feedOffsetRef.current; }
    else if (reels.length > 0) feedCacheRef.current[prevTab] = { reels, hasMore, activeIndex, offset: feedOffsetRef.current };

    activeTabRef.current = tab;
    setActiveTab(tab);

    const cached = feedCacheRef.current[tab];
    if (cached) {
      // Instant switch from cache — no loading screen at all
      setReels(cached.reels);
      setHasMore(cached.hasMore);
      setActiveIndex(cached.activeIndex);
      feedOffsetRef.current = cached.offset;
      setFeedError(false);
      setOfflineMode(false);
      requestAnimationFrame(() => {
        const root = document.getElementById('reels-feed');
        // The cache stores a reel index, which is also the slide
        // position the scroller rests at.
        if (root && root.clientHeight) root.scrollTo({ top: cached.activeIndex * root.clientHeight });
      });
    } else {
      // First visit to this tab: clear and let the feed effect fetch it
      // with a subtle spinner (tab bar stays visible)
      setReels([]);
      setActiveIndex(0);
      setHasMore(false);
      feedOffsetRef.current = 0;
      setFeedError(false);
      setOfflineMode(false);
    }
  }

  // Keep the current tab's cache fresh (infinite scroll appends, likes, etc.)
  useEffect(() => {
    const tab = activeTabRef.current;
    if (feedCacheRef.current[tab] && reels.length > 0) {
      feedCacheRef.current[tab] = { reels, hasMore, activeIndex, offset: feedOffsetRef.current };
    }
  }, [reels, hasMore, activeIndex]);

  useEffect(() => {
    // Guests fetch the same public feed (backend: optionalAuth + public,
    // active-author gate). No login wall on /reels (owner order 2026-11-29).
    const tab = activeTabRef.current;
    // Cached tab → switchTab already restored it, nothing to fetch
    if (feedCacheRef.current[tab]) return;

    // First load of this tab: raise the loading flag so the skeleton
    // shows while the feed is in flight. Without this the empty state
    // renders during the fetch and looks like an empty feed. A refresh
    // skips this — reels already on screen stay visible.
    if (!loadedTabsRef.current[tab]) setLoading(true);

    let cancelled = false;
    // First-ever load uses the full-screen loader; tab switches use a subtle spinner
    const isFirstLoad = !feedCacheRef.current.foryou && !feedCacheRef.current.following;
    if (!isFirstLoad) setTabSwitching(true);

    (async () => {
      const targetId = tab === 'foryou' ? new URLSearchParams(window.location.search).get('id') : null;

      // Offline-first: read IndexedDB before waiting for any network request.
      // This makes previously cached reels usable even when Wi-Fi/mobile data is off.
      if (user?.id && !navigator.onLine) {
        const cached = await getOfflineReels(user.id);
        if (cancelled) { setRefreshing(false); setPullY(0); return; }
        if (cached.length) {
          setReels(cached.map((item) => ({ ...item.reel, videoUrl: item.videoUrl })));
          setOfflineMode(true);
          setFeedError(false);
          setHasMore(false);
          loadedTabsRef.current[tab] = true;
          setLoading(false);
          // 3-DOTS FIX: never leave refreshing stuck on an early return.
          setRefreshing(false);
          setPullY(0);
          return;
        }
      }

      // Feed first, companions second: the reels are the critical path
      // and status/config only feed the upload button. All four are
      // fired together, but only the feed (and the deep-link reel) is
      // awaited here — awaiting all four together meant a single slow
      // companion stalled the whole render, so the feed could already
      // be back with 10 reels while the page still showed
      // "No reels yet". The companions are awaited after the reels
      // render, so they can never delay or block the feed again.
      // Upload limits need an account: guests skip the call entirely
      // instead of collecting a silent 401 on every reels load.
      // Status/config fire only AFTER the feed renders (below): fired
      // together they compete for the same backend/DB pool and slow the
      // first reel, while only feeding the upload button.
      const [targetResult, feed] = await Promise.all([
        targetId ? fetchReelById(targetId) : Promise.resolve(null),
        fetchReelFeed(0, tab),
      ]);
      if (cancelled) { setRefreshing(false); setPullY(0); return; }

      let combined: Reel[] = feed.success ? (feed.data.reels || []) : [];
      let usingOfflineReels = false;

      if (!feed.success && user?.id) {
        const cached = await getOfflineReels(user.id);
        if (cached.length) {
          combined = cached.map((item) => ({ ...item.reel, videoUrl: item.videoUrl }));
          usingOfflineReels = true;
        }
      }

      setFeedError(!feed.success && !usingOfflineReels);
      setOfflineMode(usingOfflineReels);

      if (targetId && targetResult && targetResult.success && !usingOfflineReels) {
        const targetReel: Reel = targetResult.data.reel;
        combined = [targetReel, ...combined.filter((item) => item.id !== targetReel.id)];
      }

      // Defensive: a reel can come back without a populated author (e.g. the
      // author account was deleted). Drop those before anything below
      // assumes reel.author exists, instead of crashing the whole page.
      combined = combined.filter((item) => !!item?.author?.id);

      const notInterested = getNotInterestedIds();
      combined = combined.filter((item) => !notInterested.has(item.id));

      // C3: NO follow-status fan-out here. The feed already returns
      // friendStatus per reel (backend getReelFeed), and load-more already
      // used it directly. The old Promise.all over fetchFollowStatus had
      // no timeout and no catch — one failed request threw, setReels /
      // setLoading(false) never ran, and the 3-dots loader spun forever.
      // Dropping the fan-out removes that hang entirely. Legacy 'follower'
      // (the feed's old value for a follower-only author) is normalised
      // to 'follow_back', matching the status endpoint and the Follow
      // Back button below; the backend feed now returns 'follow_back'.
      if (cancelled) { setRefreshing(false); setPullY(0); return; }

      const finalReels = combined.map((item: Reel) => item.friendStatus === 'follower' ? { ...item, friendStatus: 'follow_back' } : item);
      const finalHasMore = !usingOfflineReels && !!feed.data?.hasMore;
      // Raw offset = however many reels the server returned, before the
      // author/not-interested filtering above shrank the visible list.
      feedOffsetRef.current = feed.success ? (feed.data.reels || []).length : 0;
      setReels(finalReels);
      // First reel renders now: loading/tab-switching end with the feed,
      // never after the status/config companions below (ChatGPT review
      // 2026-12-14 — a slow companion must not hold the first reel).
      setLoading(false);
      setTabSwitching(false);
      // Wrong-poster discard: if the painted poster's reel is no longer
      // first, drop it so it can never paint again on a later load.
      if (cachedPosterRef.current && (cachedPosterRef.current.userId !== posterScope || cachedPosterRef.current.reelId !== finalReels[0]?.id)) {
        cachedPosterRef.current = null;
        setCachedPoster(null);
      }
      try {
        const first = finalReels[0];
        // Deep-link loads put the target reel first; caching that poster
        // would paint the wrong reel on the next normal feed load.
        if (tab === 'foryou' && !targetId && first?.id && first.thumbnailUrl?.startsWith('https://')) {
          localStorage.setItem(`frianzo_reels_first_poster:${posterScope}`, JSON.stringify({ reelId: first.id, userId: posterScope, url: first.thumbnailUrl, at: Date.now() }));
        }
      } catch { /* storage unavailable */ }
      setHasMore(finalHasMore);
      // Never cache an empty page-1 result: one transient empty
      // response would otherwise lock the tab on "No reels yet" for
      // the rest of the session (switchTab restores the cache without
      // refetching, and the effect early-returns on a cached entry).
      if (!cancelled && finalReels.length > 0) feedCacheRef.current[tab] = { reels: finalReels, hasMore: finalHasMore, activeIndex: 0, offset: feedOffsetRef.current };
      if (!cancelled) loadedTabsRef.current[tab] = true;
      setRefreshing(false);
      setPullY(0);

      // Upload state second: non-critical, settles on its own (both
      // calls time out now, so this cannot dangle forever). A failure
      // here only leaves the upload button in its default state; it
      // never touches the reels already on screen.
      // Independent and non-blocking: not awaited by the feed flow, and
      // a throw here can never surface as an unhandled rejection or
      // touch the reels already on screen.
      void Promise.all([user?.id ? fetchMyReelStatus() : Promise.resolve(null), fetchReelsConfig()])
        .then(([status, config]) => {
          if (cancelled) return;
          const enabled = !!(config?.success && config.data?.enabled);
          const remaining = status?.success ? Number(status.data?.remaining) : 0;
          const maxDuration = Number(config?.data?.maxDurationSec);
          setReelsEnabled(enabled);
          setUploadMaxDuration(Number.isFinite(maxDuration) && maxDuration > 0 && maxDuration <= 600 ? maxDuration : 60);
          setUploadReady(enabled && !!status?.success && Number.isFinite(remaining) && remaining > 0);
        })
        .catch(() => { /* upload button stays in its default state */ });
    })();

    return () => { cancelled = true; };
  }, [user?.id, activeTab, refreshKey]);

  useEffect(() => {
    if (!deepLinkId || handledDeepLinkRef.current === deepLinkId) return;
    if (loading || reels.length === 0) return;
    if (activeTabRef.current !== 'foryou') { switchTab('foryou'); return; }
    const idx = reels.findIndex((item) => item.id === deepLinkId);
    if (idx >= 0) {
      handledDeepLinkRef.current = deepLinkId;
      scrollToSlidePosition(idx);
      return;
    }
    if (fetchingDeepLinkRef.current === deepLinkId) return;
    fetchingDeepLinkRef.current = deepLinkId;
    void (async () => {
      const result = await fetchReelById(deepLinkId);
      fetchingDeepLinkRef.current = null;
      handledDeepLinkRef.current = deepLinkId;
      if (result.success && result.data?.reel?.author?.id) {
        const target: Reel = result.data.reel;
        setReels((items) => [target, ...items.filter((item) => item.id !== target.id)]);
        setActiveIndex(0);
      }
    })();
  }, [deepLinkId, reels, loading]);

  // Infinite scroll: fetch the next page(s) by RAW server offset. The
  // server re-sorts by popularity on every request, so consecutive pages
  // overlap heavily and a page can contain only reels already on screen.
  // The old code derived the offset from the deduped list length and only
  // fetched from an effect keyed on that length: an all-duplicate page
  // changed nothing, no new fetch ever fired, and the feed dead-ended
  // after ~100-150 reels with hasMore still true. Advance the offset by
  // the raw page size instead, and when a page adds nothing new, keep
  // fetching (bounded) until fresh reels or the real end of the feed.
  async function loadMoreReels() {
    if (loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const tab = activeTabRef.current;
    const notInterested = getNotInterestedIds();
    const seen = new Set(reels.map((item) => item.id));
    const collected: Reel[] = [];
    let more = hasMore;
    try {
      let dupPages = 0;
      while (more && dupPages < 5) {
        const result = await fetchReelFeed(0, tab, 30000, reels.map((item) => item.id));
        if (!result.success || activeTabRef.current !== tab) break;
        const raw: Reel[] = result.data.reels || [];
        /* REPEAT FIX: offset no longer pages; the server excludes shown ids, so this ref is only the shown-count for the tab cache (set after the loop). */
        more = !!result.data.hasMore;
        const fresh = raw.filter((item: Reel) => !seen.has(item.id) && !notInterested.has(item.id));
        fresh.forEach((item) => seen.add(item.id));
        if (!fresh.length) { dupPages += 1; continue; }
        collected.push(...fresh);
        break;
      }
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
    if (activeTabRef.current !== tab) return;
    feedOffsetRef.current = reels.length + collected.length;
    if (collected.length) {
      setReels((items) => {
        const ids = new Set(items.map((item) => item.id));
        const extra = collected.filter((item) => !ids.has(item.id));
        return extra.length ? [...items, ...extra] : items;
      });
    }
    setHasMore(more);
  }

  useEffect(() => { const root = document.getElementById('reels-feed'); if (!root) return; const items = Array.from(root.querySelectorAll<HTMLElement>('[data-reel-index]')); if (!items.length) return; const observer = new IntersectionObserver((entries) => { const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]; if (!visible) return; const visibleTarget = visible.target as HTMLElement; // Settle compares slide positions on both sides: a step's in-flight target is a position, and a reel's slide position is its index.
    const visibleIndex = Number(visibleTarget.dataset.reelIndex); if (navInFlightRef.current !== null && visibleIndex === navInFlightRef.current && visible.intersectionRatio >= 0.8) { navInFlightRef.current = null; window.clearTimeout(navBackstopTimerRef.current); } currentPositionRef.current = visibleIndex; setActiveIndex(visibleIndex); if (visibleIndex >= reels.length - 5 && hasMore) { void loadMoreReels(); } }, { root, threshold: [0.6, 0.8, 1] }); items.forEach((item) => observer.observe(item)); return () => observer.disconnect(); }, [reels.length, hasMore]);
  function updateLike(id: string, liked: boolean, count: number) { setReels((items) => items.map((item) => item.id === id ? { ...item, liked, likeCount: count } : item)); }
  function updateFavorite(id: string, favorited: boolean) { setReels((items) => items.map((item) => item.id === id ? { ...item, favorited } : item)); }
  function updateCommentCount(id: string, delta: number) { setReels((items) => items.map((item) => item.id === id ? { ...item, commentCount: Math.max(0, (item.commentCount || 0) + delta) } : item)); }
  function handleFollowed(userId: string) { setReels((items) => items.map((item) => item.author.id === userId ? { ...item, friendStatus: 'following' } : item)); }
  function handleDeleted(id: string) { setReels((items) => items.filter((item) => item.id !== id)); }
  function scrollToSlidePosition(position: number) {
    const root = document.getElementById('reels-feed');
    if (!root) return;
    const targetPosition = Math.max(0, Math.min(position, reels.length - 1));
    // Optimistic: the authoritative position moves NOW, before the smooth
    // scroll animates, so nothing can derive a second step from the
    // in-flight position.
    currentPositionRef.current = targetPosition;
    // Landing on a slide makes that reel active.
    setActiveIndex(targetPosition);
    root.scrollTo({ top: targetPosition * root.clientHeight, behavior: 'smooth' });
  }
  function goNext() {
    if (navInFlightRef.current !== null || !reels.length) return;
    const currentPosition = currentPositionRef.current;
    if (currentPosition >= reels.length - 1) return;
    beginStepNav(currentPosition + 1);
  }
  function goPrevious() {
    if (navInFlightRef.current !== null || !reels.length) return;
    const currentPosition = currentPositionRef.current;
    if (currentPosition <= 0) return;
    beginStepNav(currentPosition - 1);
  }
  function beginStepNav(targetPosition: number) {
    navInFlightRef.current = targetPosition;
    window.clearTimeout(navBackstopTimerRef.current);
    // Backstop: never wedge the step driver if the observer's settle
    // signal is missed (e.g. the target slide never reaches ratio 0.8)
    navBackstopTimerRef.current = window.setTimeout(() => { navInFlightRef.current = null; }, 1200);
    scrollToSlidePosition(targetPosition);
  }
  function isOverlayOrFieldEvent(e: Event): boolean {
    // Overlays rendered inside a slide (share sheet, report dialog,
    // notice) are position:fixed subtrees, and form fields need their
    // native wheel/key behavior (the report dialog has a textarea and
    // radio inputs). Events from either never belong to the feed
    // driver. (The comments modal is portaled to <body>, so its events
    // never reach these listeners at all.)
    const t = e.target as HTMLElement | null;
    if (!t || !(t instanceof HTMLElement)) return false;
    if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable) return true;
    let el: HTMLElement | null = t;
    const root = feedRef.current;
    while (el && el !== root) {
      if (window.getComputedStyle(el).position === 'fixed') return true;
      el = el.parentElement;
    }
    return false;
  }
  function handleWheelNative(e: WheelEvent) {
    if (isOverlayOrFieldEvent(e)) return;
    // Registered natively with { passive: false } in the effect below.
    // React's onWheel is passive, so its preventDefault() was ignored and
    // every wheel event ALSO scrolled the feed natively — each gesture
    // moved the feed twice (programmatic smooth scroll + native delta)
    // and snap-mandatory settled the uncontrolled sum to +1, +2, or +0.
    // Cancel FIRST and unconditionally, so every wheel event — stepped
    // or dropped — contributes zero native scroll.
    e.preventDefault();
    if (Math.abs(e.deltaY) < 8) return;
    // A step is still animating: drop the event (it moved nothing above)
    if (navInFlightRef.current !== null) return;
    if (e.deltaY > 0) goNext(); else goPrevious();
  }
  function handleKeyDownNative(e: KeyboardEvent) {
    // Only while the feed itself has focus — never hijack keys from
    // overlays or form fields inside them.
    if (isOverlayOrFieldEvent(e)) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); goNext(); }
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); goPrevious(); }
  }
  // SKIP FIX: one touch gesture must move at most ONE slide. CSS
  // scroll-snap-mandatory only guarantees settling ON a snap stop, not on
  // the NEAREST one, so a fast fling's momentum crosses 2-3 full-screen
  // stops before settling; the intermediate reels never become active,
  // never preload (only the active reel loads its video) and never record a view.
  // Clamp on 'scrollend' (fires after momentum ends, unlike the old fixed
  // 200 ms touchend check that read a mid-momentum position), with a
  // 600 ms touchend fallback for browsers without scrollend.
  useEffect(() => {
    const root = feedRef.current;
    if (!root) return;
    const clampTouchJump = () => {
      if (!touchUnsettledRef.current) return;
      touchUnsettledRef.current = false;
      if (refreshing) return;
      if (navInFlightRef.current !== null) return;
      const start = touchStartPositionRef.current;
      if (start === null || !root.clientHeight) return;
      const settled = Math.round(root.scrollTop / root.clientHeight);
      const delta = settled - start;
      if (Math.abs(delta) > 1) scrollToSlidePosition(start + Math.sign(delta));
    };
    const onScrollEnd = () => clampTouchJump();
    const onTouchEndFallback = () => { window.setTimeout(() => clampTouchJump(), 600); };
    root.addEventListener('scrollend', onScrollEnd);
    root.addEventListener('touchend', onTouchEndFallback);
    return () => { root.removeEventListener('scrollend', onScrollEnd); root.removeEventListener('touchend', onTouchEndFallback); };
  });
  // Native wheel + keyboard drivers for the feed. No dependency array on
  // purpose: the handlers close over the current reels list, and the
  // cleanup/re-register on every render keeps them fresh; the feed
  // element itself is also re-created when the loading screen unmounts.
  useEffect(() => {
    const root = feedRef.current;
    if (!root) return;
    root.addEventListener('wheel', handleWheelNative, { passive: false });
    root.addEventListener('keydown', handleKeyDownNative);
    return () => {
      root.removeEventListener('wheel', handleWheelNative);
      root.removeEventListener('keydown', handleKeyDownNative);
    };
  });
  useEffect(()=>{ if(!notice) return; const t=setTimeout(()=>setNotice(null),4000); return ()=>clearTimeout(t); },[notice]);
  async function handleUpload() {
    if (!reelsEnabled) return;
    // Reel upload needs an account (phase-1 rule): guests go straight to
    // /login and return here after signing in.
    if (!requireLogin(user)) return;
    const status = await fetchMyReelStatus();
    if (!status.success) { setNotice(status.error?.message || 'Unable to check reel upload limit. Please try again.'); return; }
    const remaining = Number(status.data?.remaining);
    if (!Number.isFinite(remaining) || remaining <= 0) { setUploadReady(false); setLimitCard(true); return; }
    router.push('/reels/camera');
  }
  function handleFilePicked(file: File) {
    if (!file.type.startsWith('video/')) { setNotice('Please select a video file.'); return; }
    const objectUrl = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => { const duration = probe.duration; URL.revokeObjectURL(objectUrl); probe.removeAttribute('src'); probe.load(); if (!Number.isFinite(duration) || duration <= 0) { setNotice('Could not read the video duration. Please choose another video.'); return; } if (duration > uploadMaxDuration) { setNotice(`Reels must be ${uploadMaxDuration} seconds or shorter.`); return; } setPendingReelVideo(file, duration); router.push('/reels/new'); };
    probe.onerror = () => { URL.revokeObjectURL(objectUrl); probe.removeAttribute('src'); probe.load(); setPendingReelVideo(file, 0); router.push('/reels/new'); };
    probe.src = objectUrl;
  }
  // No full-screen loading gate: the reels screen renders immediately and
  // the first slide shows an in-feed skeleton while the first batch loads.
  return <div className="absolute inset-0 flex flex-col bg-black"><div className="absolute left-0 right-0 top-0 z-20 flex items-center justify-center gap-6 pt-3"><button type="button" onClick={() => switchTab('following')} className={`pb-1 text-[15px] font-semibold transition ${activeTab === 'following' ? 'text-white' : 'text-white/50'}`}>Following{activeTab === 'following' && <div className="mx-auto mt-0.5 h-0.5 w-6 rounded-full bg-white" />}</button><button type="button" onClick={() => switchTab('foryou')} className={`pb-1 text-[15px] font-semibold transition ${activeTab === 'foryou' ? 'text-white' : 'text-white/50'}`}>For You{activeTab === 'foryou' && <div className="mx-auto mt-0.5 h-0.5 w-6 rounded-full bg-white" />}</button></div><div id="reels-feed" ref={feedRef} tabIndex={-1} onTouchStart={onTouchStartRefresh} onTouchMove={onTouchMoveRefresh} onTouchEnd={onTouchEndRefresh} className="mx-auto min-h-0 w-full max-w-[480px] flex-1 snap-y snap-mandatory overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y outline-none" style={{ transform: loadingMore && hasMore && activeIndex >= reels.length - 2 ? 'translateY(-64px)' : 'translateY(0px)', transition: 'transform 300ms ease' }}>{(pullY > 0) && <div className="flex items-center justify-center gap-1.5 py-3" style={{ height: Math.max(pullY, refreshing ? 48 : 0) }}><svg className="h-2 w-2 animate-bounce" style={{ animationDelay: '0ms' }} viewBox="0 0 8 8" aria-hidden="true"><circle cx="4" cy="4" r="4" fill="#ffffff" /></svg><svg className="h-2 w-2 animate-bounce" style={{ animationDelay: '150ms' }} viewBox="0 0 8 8" aria-hidden="true"><circle cx="4" cy="4" r="4" fill="#ffffff" /></svg><svg className="h-2 w-2 animate-bounce" style={{ animationDelay: '300ms' }} viewBox="0 0 8 8" aria-hidden="true"><circle cx="4" cy="4" r="4" fill="#ffffff" /></svg></div>}{loading ? (<div className="relative h-full w-full" role="status" aria-label="Loading Frianzo reels">{cachedPoster && cachedPoster.userId === posterScope && activeTab === 'foryou' && (!deepLinkId || deepLinkId === cachedPoster.reelId) && <WholeImage src={cachedPoster.url} alt="" draggable={false} onError={discardCachedPoster} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />}<div className="absolute inset-0 flex items-center justify-center"><div className="flex items-center gap-2" aria-hidden="true"><svg className="h-2.5 w-2.5 animate-bounce" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="5" fill="#ffffff" /></svg><svg className="h-2.5 w-2.5 animate-bounce [animation-delay:150ms]" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="5" fill="#ffffff" /></svg><svg className="h-2.5 w-2.5 animate-bounce [animation-delay:300ms]" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="5" fill="#ffffff" /></svg></div></div><div className="absolute bottom-28 right-3 flex flex-col items-center gap-5"><div className="relative"><div className="skeleton-shimmer h-11 w-11 rounded-full bg-white/15" /></div><div className="flex flex-col items-center gap-1.5"><div className="skeleton-shimmer h-11 w-11 rounded-full bg-white/15" /><div className="skeleton-shimmer h-2 w-7 rounded bg-white/15" /></div><div className="flex flex-col items-center gap-1.5"><div className="skeleton-shimmer h-11 w-11 rounded-full bg-white/15" /><div className="skeleton-shimmer h-2 w-7 rounded bg-white/15" /></div><div className="flex flex-col items-center gap-1.5"><div className="skeleton-shimmer h-11 w-11 rounded-full bg-white/15" /><div className="skeleton-shimmer h-2 w-7 rounded bg-white/15" /></div></div><div className="absolute bottom-24 left-3 flex max-w-[70%] flex-col gap-2.5"><div className="flex items-center gap-2"><div className="skeleton-shimmer h-8 w-8 rounded-full bg-white/15" /><div className="skeleton-shimmer h-3 w-24 rounded bg-white/15" /></div><div className="skeleton-shimmer h-3 w-48 rounded bg-white/15" /><div className="skeleton-shimmer h-3 w-36 rounded bg-white/15" /></div></div>) : reels.length ? reels.map((reel, index) => (<section key={reel.id} data-reel-index={index} className="h-full w-full snap-start overflow-hidden"><ReelItem reel={reel} index={index} active={index === activeIndex} forcePause={forcePause} preload={index === activeIndex || index === activeIndex + 1} preloadMeta={index === activeIndex + 2} feedBusy={tabSwitching} cacheUserId={user?.id} offlineMode={offlineMode} onLikeChange={updateLike} onFavoriteChange={updateFavorite} onDeleted={handleDeleted} onFollowed={handleFollowed} onCommentCountChange={updateCommentCount} onEnded={goNext} /></section>)) : feedError ? <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-white"><p>Could not load reels. Check your connection.</p><button onClick={() => window.location.reload()} className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900">Retry</button></div> : <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-white">{activeTab === 'following' ? (<><p className="font-semibold">No reels from people you follow yet</p><p className="text-sm text-white/60">Follow creators to see their reels here.</p></>) : (<p>No reels yet. Be the first to post one.</p>)}</div>}</div>{reelsEnabled&&user&&<button onClick={handleUpload} aria-label="Create reel" title="Create reel" className="absolute right-4 top-2.5 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/20 shadow-xl backdrop-blur-md transition hover:scale-105 active:scale-95"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button>}<input ref={fileInputRef} type="file" accept="video/*" className="hidden" onChange={(e)=>{const f=e.target.files&&e.target.files[0]; if(f) handleFilePicked(f); e.target.value="";}}/>{loadingMore && hasMore && activeIndex >= reels.length - 2 && (<div className="pointer-events-none absolute bottom-[calc(21px+var(--socialbar-height,0px))] left-1/2 z-30 h-[22px] w-[48px] -translate-x-1/2" role="status" aria-label="Loading more reels"><style>{`@keyframes reelDotHop{0%{transform:translate(0,0)}30%{transform:translate(14px,-11px)}50%{transform:translate(28px,0)}80%{transform:translate(14px,-11px)}100%{transform:translate(0,0)}}`}</style><svg className="absolute bottom-0 left-[10px]" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="4.5" fill="#25f4ee" /></svg><svg className="absolute bottom-0 left-[24px]" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="4.5" fill="#ffffff" /></svg><svg className="absolute bottom-0 left-[-4px]" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={{ animation: 'reelDotHop 1.1s ease-in-out infinite' }}><circle cx="5" cy="5" r="4.5" fill="#fe2c55" /></svg></div>)}{tabSwitching&&<div className="absolute inset-0 z-10 flex items-center justify-center bg-black/70"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" role="status" aria-label="Loading reels" /></div>}{notice&&<div onClick={()=>setNotice(null)} className="absolute bottom-[calc(9rem+var(--socialbar-height,0px))] left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-xl bg-slate-900/95 px-4 py-2.5 text-sm text-white shadow-xl">{notice}</div>}{limitCard&&<div onClick={()=>setLimitCard(false)} className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 px-6"><div className="w-full max-w-sm" onClick={(e)=>e.stopPropagation()}><LimitCompleteCard kind="reel" onClose={()=>setLimitCard(false)} /></div></div>}{loginGate}</div>;
}

export default function ReelsPageWithSearchParams() {
  return (
    <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center bg-black" />}>
      <ReelsPage />
    </Suspense>
  );
}
