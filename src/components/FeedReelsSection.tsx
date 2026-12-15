'use client';

import { useState } from 'react';
import Link from 'next/link';
import Avatar from './Avatar';

// Facebook-style Reels section for the home feed (owner pick 2026-12-14):
// one white section headed "Reels" with "See all", then a horizontal row
// of tall portrait cards. Cards are poster-only (no autoplay video in the
// feed, so scrolling stays light on low-end phones): poster, creator
// avatar top-left, creator name and play-icon views on a bottom gradient.
// Tapping a card opens that exact reel in the full-screen viewer
// (/reels?id=<id>, the existing deep link). No like/share/caption and no
// big centre play button on the card, matching the approved example:
// mobile cards 132x235 (about two full cards plus part of the third),
// desktop cards 168x299 inside the feed column (about three full cards
// plus part of the fourth), 12px radius on both.

export const REELS_SECTION_MIN = 3;
export const REELS_SECTION_CHUNK = 10;

function formatViews(value: unknown): string {
  const n = Number(value || 0);
  if (!Number.isFinite(n) || n < 1000) return String(Math.max(0, Math.floor(n || 0)));
  if (n < 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  if (n < 1000000) return `${Math.floor(n / 1000)}K`;
  return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
}

function PlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="white" aria-hidden="true" className="shrink-0">
      <polygon points="6 3 20 12 6 21 6 3" />
    </svg>
  );
}

const CARD_SIZE = 'h-[235px] w-[132px] lg:h-[299px] lg:w-[168px]';

// Capture the exact feed scroll position at tap time so Back from the
// reel viewer restores this spot (HomeClient listens for this event
// and ignores the router's scroll-to-top that follows navigation).
function saveFeedScroll() {
  try {
    window.dispatchEvent(new CustomEvent('frianzo:feed-save-scroll', {
      detail: { scrollY: window.scrollY },
    }));
  } catch { /* best-effort: navigation must never break */ }
}

function ReelCard({ reel }: { reel: any }) {
  const [posterBroken, setPosterBroken] = useState(false);
  // Owner order 2026-12-15: until the poster image (or the fallback
  // video frame) is ready, the card is a plain black screen — no
  // native oversized play overlay, and the small play icon in the
  // views row appears only after the image is ready.
  const [imageReady, setImageReady] = useState(false);
  const name = reel.author?.displayName || reel.author?.username || 'Frianzo user';
  return (
    <Link
      href={`/reels?id=${encodeURIComponent(reel.id)}`}
      onClick={saveFeedScroll}
      aria-label={`Watch reel by ${name}`}
      className={`relative block shrink-0 overflow-hidden rounded-xl bg-black ${CARD_SIZE}`}
    >
      {reel.thumbnailUrl && !posterBroken ? (
        // Poster only. Plain img (not next/image) matches the rest of the
        // feed and keeps the fixed card box, so there is no layout shift
        // while posters load.
        <img
          ref={(el) => { if (el && el.complete && el.naturalWidth > 0 && !imageReady) setImageReady(true); }}
          src={reel.thumbnailUrl}
          alt=""
          loading="lazy"
          draggable={false}
          onLoad={() => setImageReady(true)}
          onError={() => setPosterBroken(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : reel.videoUrl ? (
        // Missing/broken thumbnail: show the actual video frame at 0.5s
        // as the poster. Metadata-only, muted, never plays. Until that
        // frame is ready the black layer below covers the card, so no
        // native oversized play overlay can show.
        <video
          src={`${reel.videoUrl}#t=0.5`}
          muted
          playsInline
          preload="metadata"
          aria-hidden="true"
          onLoadedData={() => setImageReady(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
      {!imageReady && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black" />
      )}
      {imageReady && (
        <>
          <div className="absolute left-2 top-2 rounded-full ring-2 ring-white">
            <Avatar url={reel.author?.profilePictureUrl} name={name} px={36} />
          </div>
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent px-2.5 pb-2.5 pt-10">
            <p className="truncate text-[15px] font-semibold leading-tight text-white">{name}</p>
            <p className="mt-0.5 flex items-center gap-1 text-sm leading-tight text-white">
              <PlayIcon />
              <span>{formatViews(reel.viewCount)}</span>
            </p>
          </div>
        </>
      )}
    </Link>
  );
}

// Fixed-size skeleton: exactly the loaded section's height, so the feed
// does not jump when the reels arrive (Facebook-style reserve space).
export function FeedReelsSectionSkeleton() {
  return (
    <section aria-hidden="true" className="my-4 bg-white py-3 shadow-sm lg:rounded-xl">
      <div className="flex items-center justify-between px-4">
        <h2 className="text-lg font-bold text-slate-900">Reels</h2>
        <span className="text-[15px] font-medium text-blue-600">See all</span>
      </div>
      <div className="mt-3 flex gap-2 overflow-hidden px-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`shrink-0 animate-pulse rounded-xl bg-slate-200 ${CARD_SIZE}`} />
        ))}
      </div>
    </section>
  );
}

export default function FeedReelsSection({ reels }: { reels: any[] }) {
  const visible = (reels || []).filter((r) => r && typeof r.id === 'string' && r.id.length > 0);
  // Never show a near-empty section: fewer than 3 reels hides it entirely.
  if (visible.length < REELS_SECTION_MIN) return null;
  return (
    <section aria-label="Reels" className="my-4 bg-white py-3 shadow-sm lg:rounded-xl">
      <div className="flex items-center justify-between px-4">
        <h2 className="text-lg font-bold text-slate-900">Reels</h2>
        <Link href="/reels" onClick={saveFeedScroll} className="text-[15px] font-medium text-blue-600">
          See all
        </Link>
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {visible.map((reel) => (
          <ReelCard key={reel.id} reel={reel} />
        ))}
      </div>
    </section>
  );
}
