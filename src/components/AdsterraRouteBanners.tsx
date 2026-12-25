'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  AdsterraBanner,
  AdsterraNative,
  AdsterraResponsiveLeaderboard,
} from './Adsterra';

/**
 * Route-based banner placements (owner-approved 25 Dec 2026):
 * - Blog article pages (/blog/<slug>): Native Banner, once, at end of article area.
 * - Blog index (/blog) + landing (/): responsive leaderboard — 728x90 desktop, 320x50 mobile. JS-conditional single mount (no CSS-hidden duplicates).
 * - Help (/help), Reels (/reels), Profile (/u/...): 320x50, mobile only (<768px), once per view, below content (never over video controls).
 *
 * Popunder / Interstitial / SocialBar stay global in layout with their existing caps:
 * Popunder only on Daily Strike claim (never on Feed), Interstitial max 1 per 5 min / 6 per PK day,
 * SocialBar delayed. This component does not change those formats.
 */
export function AdsterraRouteBanners() {
  const pathname = usePathname();
  const [isMobile, setIsMobile] = useState<boolean | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (!pathname) return null;

  if (/^\/blog\/[^/]+$/.test(pathname)) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-6">
        <AdsterraNative className="flex justify-center" />
      </div>
    );
  }

  if (pathname === '/blog' || pathname === '/') {
    return (
      <div className="mx-auto w-full px-4 py-6">
        <AdsterraResponsiveLeaderboard />
      </div>
    );
  }

  if (
    pathname === '/help' ||
    pathname.startsWith('/help/') ||
    pathname === '/reels' ||
    pathname.startsWith('/reels/') ||
    pathname === '/u' ||
    pathname.startsWith('/u/')
  ) {
    if (!isMobile) return null;
    return (
      <div className="mx-auto w-full px-4 py-4">
        <AdsterraBanner size="320x50" />
      </div>
    );
  }

  return null;
}
