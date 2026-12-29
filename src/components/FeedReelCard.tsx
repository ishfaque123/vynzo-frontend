'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ShareModal from './ShareModal';
import { toggleReelLike, recordReelView } from '@/lib/api/reelApi';
import { useLoginGate } from '@/components/LoginGateOverlay';
import Avatar from './Avatar';
import { useInFrianzoApp } from '@/lib/useInFrianzoApp';
import { BoostCtaButton, boostHref } from './BoostBits';

function MuteIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  );
}
function UnmuteIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.5 8.5a5 5 0 010 7" /><path d="M18.5 5.5a9 9 0 010 13" />
    </svg>
  );
}

// Professional caption row: sits below the author header and above the video
// (same convention as post cards), with selectable text, long-press-to-copy,
// clickable @mentions, highlighted #hashtags, and a smart more/less expander
// for long captions.
function ReelCaption({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  const pRef = useRef<HTMLParagraphElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const copiedRef = useRef(false);

  const handleCopy = async () => {
    if (copiedRef.current) return;
    copiedRef.current = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for older browsers
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    // Reset guard after a short delay so a new long-press can copy again
    setTimeout(() => { copiedRef.current = false; }, 1000);
  };

  const startPress = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    copiedRef.current = false;
    timerRef.current = setTimeout(handleCopy, 500);
  };

  const endPress = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  // Detect whether the caption is actually being truncated, so the
  // more/less toggle only appears when it is needed.
  useEffect(() => {
    const el = pRef.current;
    if (el && !expanded) {
      setClamped(el.scrollHeight > el.clientHeight + 1);
    } else {
      setClamped(false);
    }
  }, [text, expanded]);

  const parts = text.split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_.]+)/g);

  return (
    <div className="px-3 pb-2">
      <p
        ref={pRef}
        className={`select-text whitespace-pre-wrap text-[15px] leading-snug text-slate-900 ${expanded ? '' : 'line-clamp-3'}`}
        onTouchStart={startPress}
        onTouchEnd={endPress}
        onTouchMove={endPress}
        onContextMenu={(e) => e.preventDefault()}
      >
        {parts.map((part, i) => {
          if (/^#[a-zA-Z0-9_]+$/.test(part)) {
            const tag = part.slice(1);
            return (
              <Link
                key={i}
                href={`/tag/${tag}`}
                className="font-medium text-blue-600"
                onClick={(e: React.MouseEvent) => e.stopPropagation()}
              >
                {part}
              </Link>
            );
          }
          if (/^@[a-zA-Z0-9_.]+$/.test(part)) {
            const username = part.slice(1);
            return (
              <Link
                key={i}
                href={`/u/${username}`}
                className="font-medium text-blue-600"
                onClick={(e: React.MouseEvent) => e.stopPropagation()}
              >
                {part}
              </Link>
            );
          }
          return <span key={i}>{part}</span>;
        })}
      </p>
      {(clamped || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-0.5 text-sm font-semibold text-slate-500"
        >
          {expanded ? 'less' : 'more'}
        </button>
      )}
    </div>
  );
}

export default function FeedReelCard({ reel, currentUser }: { reel: any; currentUser?: any }) {
  // Boost (app-only): the blue Boost button shows only inside the
  // frianzo-app WebView, on the signed-in user's OWN reels. The Coins
  // Boost is for ALL countries (owner Dec 5 00:10), so there is NO
  // Pakistan (PK) gate — the old isBoostCountryPk gate was removed
  // with the 1-hour Coins Boost. (No "Ad" badge: owner order Dec 5
  // 00:11 — a boosted reel looks like a normal reel.) Call sites
  // that do not pass currentUser simply never show the button.
  const inApp = useInFrianzoApp();
  const isMine = !!currentUser && !!reel.author?.username && currentUser.username === reel.author.username;
  const showBoost = inApp && isMine;
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [liked, setLiked] = useState(!!reel.liked);
  const [likeCount, setLikeCount] = useState(Number(reel.likeCount || 0));
  const [liking, setLiking] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [posterBroken, setPosterBroken] = useState(false);
  // Owner order 2026-12-15: until the poster image (or, when there is
  // no thumbnail, the video frame) is actually ready, the video area
  // is a plain black screen — no oversized native play overlay and
  // not even our small play button. The small play appears only
  // after the image is ready.
  const [imageReady, setImageReady] = useState(false);

  useEffect(() => {
    setPosterBroken(false);
    setImageReady(false);
    setIsPlaying(false);
  }, [reel.id]);
  const { showLoginGate, loginGate } = useLoginGate();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries[0].isIntersecting),
      { threshold: 0.6 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (inView) {
      video.currentTime = 0;
      video.play().catch(() => {});
    } else {
      video.pause();
      // Reset to muted once it's scrolled away, so the next reel that
      // scrolls into view always starts muted (required for autoplay).
      video.muted = true;
      setIsMuted(true);
    }
  }, [inView]);

  // REEL REPEAT FIX (2026-11-10): record a view when a home-feed reel is
  // watched, mirroring the full /reels viewer (reels/page.tsx). Without
  // this the backend never learns the reel was seen, so its NO-REPEAT
  // logic cannot exclude it. Best-effort only: recordReelView never
  // throws and never surfaces an error; playback is untouched.
  useEffect(() => {
    // Guest views are NOT counted in phase 1: skip the view calls
    // for guests (the endpoint is auth-only).
    if (!inView || !currentUser) return;
    const startTime = Date.now();
    void recordReelView(reel.id, 0);
    return () => {
      const watchSec = (Date.now() - startTime) / 1000;
      if (watchSec >= 1) {
        void recordReelView(reel.id, watchSec);
      }
    };
  }, [inView, reel.id, currentUser?.id]);

  async function handleLike(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    // Guest gate: show the Login Required card before the optimistic
    // like, so it never flashes on and reverts (owner correction
    // 2026-11-29). No redirect happens here.
    if (!currentUser) { showLoginGate('like'); return; }
    if (liking) return;
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikeCount((count) => Math.max(0, count + (nextLiked ? 1 : -1)));
    setLiking(true);
    const result = await toggleReelLike(reel.id);
    setLiking(false);
    if (result.success) {
      setLiked(!!result.data.liked);
      setLikeCount(Number(result.data.likeCount || 0));
    } else {
      setLiked(!nextLiked);
      setLikeCount((count) => Math.max(0, count + (nextLiked ? -1 : 1)));
    }
  }

  function openComments(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    window.location.href = '/reels?id=' + encodeURIComponent(reel.id);
  }

  function openShare(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    // Share is login-gated for guests (owner correction 2026-11-29):
    // the Login Required card appears first, before any share sheet
    // opens. After login the guest returns here and can share.
    if (!currentUser) { showLoginGate('share'); return; }
    setShareOpen(true);
  }

  function toggleMute(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  }

  return (
    <>
    <div className="relative left-1/2 w-[min(100vw,36rem)] -translate-x-1/2 overflow-hidden border-b-[8px] border-slate-100 bg-white">
      <div className="flex items-center gap-2 px-3 py-2">
        <Avatar url={reel.author?.profilePictureUrl} name={reel.author?.displayName} px={32} />
        <span className="text-sm font-semibold text-slate-800">{reel.author?.displayName}</span>{showBoost && (<><span className="text-slate-400">·</span><Link href={boostHref('reel', reel.id)} className="text-sm font-semibold text-blue-600">Boost</Link></>)}
      </div>
      {reel.caption && <ReelCaption text={reel.caption} />}
      <div ref={containerRef} className="relative aspect-[4/5] max-h-[560px] w-full bg-black">
        <video
          ref={videoRef}
          src={`${reel.videoUrl}#t=0.5`}
          poster={reel.thumbnailUrl || undefined}
          muted={isMuted}
          loop
          playsInline
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onLoadedData={() => { if (!reel.thumbnailUrl || posterBroken) setImageReady(true); }}
          className="h-full w-full object-cover"
        />
        {/* Poster layer: the real thumbnail stays visible until playback
            starts. Until that image is ready (or, with no thumbnail,
            until the video frame at 0.5s is ready) a plain black layer
            covers the whole video area, so Android WebView's native
            oversized play overlay can never show. Our small play
            button appears only after the image is ready. */}
        {!isPlaying && reel.thumbnailUrl && !posterBroken && (
          <img
            ref={(el) => { if (el && el.complete && el.naturalWidth > 0 && !imageReady) setImageReady(true); }}
            src={reel.thumbnailUrl}
            alt=""
            loading="lazy"
            draggable={false}
            onLoad={() => setImageReady(true)}
            onError={() => setPosterBroken(true)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        )}
        {!isPlaying && !imageReady && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black" />
        )}
        {!isPlaying && imageReady && (
          <button
            type="button"
            aria-label="Play reel"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); videoRef.current?.play().catch(() => {}); }}
            className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/55"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="white" aria-hidden="true"><polygon points="7 4 20 12 7 20 7 4" /></svg>
          </button>
        )}
        {(imageReady || isPlaying) && (
          <>
            <div className="absolute right-3 top-2">
              <span className="rounded-full bg-black/60 px-2 py-0.5 text-xs font-medium text-white">Reel</span>
            </div>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60"
            >
              {isMuted ? <MuteIcon /> : <UnmuteIcon />}
            </button>
          </>
        )}
      </div>
      {reel.isBoosted && inApp && reel.boostButton && !isMine && (
        <div className="border-t border-slate-100 pt-2.5">
          <BoostCtaButton button={reel.boostButton} />
        </div>
      )}
      <div className="flex items-center border-t border-slate-100 px-2 py-1">
        <button type="button" onClick={handleLike} disabled={liking} className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium active:bg-slate-100 ${liked ? 'text-rose-500' : 'text-slate-600'}`}>
          <svg width="21" height="21" viewBox="0 0 24 24" fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z" /></svg>
          {likeCount > 0 && <span>{likeCount}</span>}
        </button>
        <button type="button" onClick={openComments} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium text-slate-600 active:bg-slate-100">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-4.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" /></svg>
          {Number(reel.commentCount || 0) > 0 && <span>{reel.commentCount}</span>}
        </button>
        <button type="button" onClick={openShare} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium text-slate-600 active:bg-slate-100">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><line x1="8.3" y1="10.7" x2="15.7" y2="6.3" /><line x1="8.3" y1="13.3" x2="15.7" y2="17.7" /></svg>
          Share
        </button>
      </div>
    </div>
    {shareOpen && <ShareModal onClose={() => setShareOpen(false)} reelId={reel.id} initialShareCode={reel.shareCode ?? null} />}
    {loginGate}
    </>
  );
}
