'use client';
import WholeImage from '@/components/WholeImage';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * FB-style full-size photo viewer (2026-11-11): feed photos stay in a
 * fixed-size box; tapping a photo opens the real-size image here.
 * Backdrop click, the X button, or the Escape key closes it.
 * Rendered through a portal so no feed container can clip it.
 *
 * BLUR-UP (2026-11-30, Option 2 — Facebook-style, no spinner): the full
 * image stays hidden until its onLoad fires, so a baseline JPEG never
 * reveals top-to-bottom. While it loads, a blurred placeholder shows
 * (the feed's tiny thumb when the caller passes one, otherwise the same
 * image blurred); the sharp image crossfades in over 300 ms.
 */
export default function PhotoViewer({ src, thumbSrc, alt, onClose }: { src: string; thumbSrc?: string | null; alt: string; onClose: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  // Fresh open (or a new src while open) starts hidden again.
  useEffect(() => { setLoaded(false); setFailed(false); setThumbFailed(false); }, [src]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
      onClick={(e) => { e.stopPropagation(); onClose(); }}
      role="dialog"
      aria-label="Photo viewer"
    >
      <button
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        aria-label="Close photo"
        className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <line x1="6" y1="6" x2="18" y2="18" /><line x1="6" y1="18" x2="18" y2="6" />
        </svg>
      </button>
      {failed ? (
        <p className="text-sm text-white/80">Photo could not be loaded.</p>
      ) : (
        <div className="relative flex items-center justify-center">
          {/* Blurred placeholder while the full image loads: the tiny thumb
              when the caller passed one (already cached from the feed), else
              the same image blurred. A failed thumb falls back to the
              blurred full image. Unmounts once the sharp image loads. */}
          {!loaded && (
            <WholeImage
              src={thumbSrc && !thumbFailed ? thumbSrc : src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="absolute inset-0 h-full w-full scale-105 object-contain blur-md"
              onError={() => setThumbFailed(true)}
            />
          )}
          <img
            src={src}
            alt={alt}
            className={`max-h-[90vh] max-w-full object-contain transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
            draggable={false}
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        </div>
      )}
    </div>,
    document.body
  );
}
