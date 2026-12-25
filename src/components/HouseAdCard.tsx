'use client';

import { useEffect, useRef, useState } from 'react';
import WholeImage from '@/components/WholeImage';

// House ad (owner order 2026-12-26): AdSense-style Sponsored banner
// inside the home feed. The backend decides who sees it (target
// country only, view cap). This component only renders what the
// backend returns, and reports one view when the card is actually
// visible on screen. The backend dedups views per viewer per hour,
// so scrolling in and out or refreshing never inflates the count.

const API_URL = process.env.NEXT_PUBLIC_API_URL;

type HouseAd = {
  id: string;
  title: string;
  body: string | null;
  imageUrl: string;
  linkUrl: string;
  buttonText: string;
  sponsorName: string;
};

export default function HouseAdCard() {
  const [ad, setAd] = useState<HouseAd | null>(null);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const viewSentRef = useRef(false);
  const clickSentRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/house-ads/feed`, {
          credentials: 'include',
          cache: 'no-store',
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && json?.data?.ad) setAd(json.data.ad as HouseAd);
      } catch {
        // No ad is fine. The feed must never break for an ad.
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // The creative photo ships embedded as a data URI (see
  // houseAdCreative.ts): the SVG wrapper around the JPEG rendered as
  // a blank box on Android. Load that chunk only when an ad is
  // actually shown, and fall back to the backend imageUrl otherwise.
  useEffect(() => {
    if (!ad) return;
    let cancelled = false;
    import('./houseAdCreative')
      .then((mod) => {
        if (!cancelled) setImageSrc(mod.HOUSE_AD_CREATIVES[ad.id] ?? ad.imageUrl);
      })
      .catch(() => {
        if (!cancelled) setImageSrc(ad.imageUrl);
      });
    return () => { cancelled = true; };
  }, [ad]);

  useEffect(() => {
    if (!ad || viewSentRef.current || !cardRef.current) return;
    const node = cardRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (viewSentRef.current) return;
        if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5)) {
          viewSentRef.current = true;
          observer.disconnect();
          fetch(`${API_URL}/api/house-ads/${ad.id}/view`, {
            method: 'POST',
            credentials: 'include',
            cache: 'no-store',
          }).catch(() => {});
        }
      },
      { threshold: [0.5] },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ad]);

  // Count one click when the card / Watch Trailer button is tapped.
  // keepalive lets the request finish while the trailer opens in a
  // new tab. The backend dedups per viewer per hour and stops the
  // ad at 50 counted clicks or 1000 counted views, whichever first.
  const handleClick = () => {
    if (clickSentRef.current) return;
    clickSentRef.current = true;
    fetch(`${API_URL}/api/house-ads/${ad?.id}/click`, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      keepalive: true,
    }).catch(() => {});
  };

  if (!ad) return null;

  return (
    <div ref={cardRef} className="mx-4 mb-3 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <a href={ad.linkUrl} target="_blank" rel="noopener noreferrer sponsored" className="block" onClick={handleClick}>
        <div className="flex items-center gap-2.5 px-3 pb-2 pt-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-600 to-blue-800 text-[15px] font-extrabold text-white">
            {ad.sponsorName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[14.5px] font-bold leading-tight text-slate-900 dark:text-slate-100">{ad.sponsorName}</div>
            <div className="text-[11.5px] text-slate-500 dark:text-slate-400">Sponsored</div>
          </div>
          <div className="px-1 text-base tracking-widest text-slate-400" aria-hidden="true">•••</div>
        </div>

        {imageSrc && (
          <WholeImage
            src={imageSrc}
            alt={ad.title}
            className="block aspect-[16/9] w-full bg-slate-100 object-cover dark:bg-slate-800"
            loading="eager"
          />
        )}

        <div className="flex items-center justify-between gap-3 px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold leading-tight text-slate-900 dark:text-slate-100">{ad.title}</p>
            {ad.body && (
              <p className="mt-0.5 text-[12px] leading-snug text-slate-500 dark:text-slate-400">{ad.body}</p>
            )}
          </div>
          <span className="shrink-0 rounded-lg bg-blue-700 px-4 py-2 text-[13px] font-bold text-white">
            {ad.buttonText}
          </span>
        </div>
      </a>
    </div>
  );
}
