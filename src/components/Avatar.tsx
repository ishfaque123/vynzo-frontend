'use client';

import { useEffect, useRef, useState } from 'react';

// FB-style avatar: a coloured circle with the name's first letter is ALWAYS
// rendered underneath. The photo sits on top of it — while the photo loads,
// and if it fails or is broken, the letter shows instead of a blank circle.
const COLORS = ['#2563EB', '#7C3AED', '#059669', '#D97706', '#DC2626', '#0891B2', '#4F46E5', '#DB2777'];

// Avatar thumbnail (2026-11-02): the backend stores a ~96px JPEG next to
// every newly uploaded avatar, under the full avatar's R2 key with "-thumb"
// inserted before the extension (avatars/<uuid>.jpg -> avatars/<uuid>-thumb.jpg).
// Only R2 avatar URLs get a thumbnail candidate; external URLs (e.g. Google
// photos) are returned unchanged, and URLs without an extension are too.
export function avatarThumbUrl(url?: string | null): string | null {
  if (!url) return null;
  const marker = '/avatars/';
  const idx = url.indexOf(marker);
  if (idx < 0) return null;
  const after = url.slice(idx + marker.length);
  const dot = after.lastIndexOf('.');
  if (dot <= 0) return null;
  const ext = after.slice(dot);
  if (ext.includes('/') || ext.includes('?') || ext.includes('#')) return null;
  return `${url.slice(0, idx + marker.length + dot)}-thumb${ext}`;
}

export default function Avatar({ url, name, px = 40, originalOnly = false }: { url?: string | null; name?: string | null; px?: number; originalOnly?: boolean }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [useFull, setUseFull] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  // `src` is derived from `url` below, so reset `loaded` on `url`
  // (not on `src` itself — it is declared after this effect).
  useEffect(() => { setFailed(false); setLoaded(false); setUseFull(false); }, [url, originalOnly]);
  const label = (name || '?').trim();
  const initial = (label[0] || '?').toUpperCase();
  let hash = 0;
  for (let i = 0; i < label.length; i++) hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
  const bg = COLORS[hash % COLORS.length];
  // Small circles load the thumbnail first. If the thumbnail file is
  // missing (old avatars uploaded before thumbnails existed, or thumb
  // generation failed), fall back to the full profile photo once, and
  // only show the letter if that also fails. Showing the letter while
  // a real photo exists looked broken in the composer (2026-12-18);
  // the browser caches the full photo, so the extra download happens
  // once per missing-thumb user. Non-R2 URLs (e.g. Google photos) have
  // no thumbnail candidate, so they load directly as before.
  // originalOnly (owner order 2026-12-19, Status circles): show the
  // original photo itself, never request the thumbnail copy. The letter
  // shows until the original has fully downloaded, then the whole photo
  // appears at once; a failed original falls back to the letter.
  const thumb = originalOnly ? null : avatarThumbUrl(url);
  const src = useFull ? url : (thumb || url);
  // Reveal guard (2026-12-01): a cached image can fire `load` before React
  // attaches `onLoad`, so `loaded` would stay false forever and the letter
  // would show instead of the photo. The same instant-failure race can
  // swallow `onError` for a fast 404, so a finished-but-broken image is
  // treated as an error here too (same fallback as onError: letter).
  // If the image is already complete when this effect runs, settle it at
  // once; otherwise a safety timer checks again after 1.5s so a missed
  // event can never hide it forever. The timer only settles a COMPLETE image (2026-12-02 fix): revealing a still-downloading
  // image showed it rendering progressively top-to-bottom on slow
  // connections. While it downloads, the photo stays hidden (opacity-0)
  // and `onLoad` reveals it when it finishes. The timer only fires while
  // the <img> is still mounted (a real failure unmounts it via `failed`).
  // Runs again whenever `src` changes.
  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    // Same fallback as onError below: a failed thumbnail retries the
    // full photo once; only a failed full photo shows the letter.
    const fail = () => {
      if (thumb && !useFull && url) { setLoaded(false); setUseFull(true); }
      else setFailed(true);
    };
    if (img.complete) {
      if (img.naturalWidth > 0) setLoaded(true);
      else fail();
      return;
    }
    const timer = setTimeout(() => {
      const el = imgRef.current;
      if (!el) return;
      // Only settle a COMPLETE image. If it is still downloading, do
      // nothing — onLoad reveals it when it finishes. Revealing it here
      // showed it rendering progressively top-to-bottom on slow networks.
      if (el.complete) {
        if (el.naturalWidth > 0) setLoaded(true);
        else fail();
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [src, thumb, useFull, url]);
  return (
    <div
      className="relative flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-semibold text-white"
      style={{ width: px, height: px, backgroundColor: bg, fontSize: Math.max(10, Math.round(px * 0.42)) }}
      aria-hidden="true"
    >
      <span>{initial}</span>
      {src && !failed && (
        <img
          ref={imgRef}
          src={src}
          alt=""
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => {
            // Missing thumbnail: try the full profile photo once.
            // Only if that also fails does the letter show.
            if (thumb && !useFull && url) { setLoaded(false); setUseFull(true); }
            else setFailed(true);
          }}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </div>
  );
}
