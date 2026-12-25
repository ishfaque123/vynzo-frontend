'use client';

import { usePathname } from 'next/navigation';
import { AdsterraNative } from './Adsterra';

/**
 * Route-based placements:
 * - Blog article pages (/blog/<slug>): Native Banner, once, at end of article area.
 *
 * Banner units removed 25 Dec 2026 - no earning from them.
 * Popunder / Interstitial / SocialBar stay global in layout with their existing caps.
 */
export function AdsterraRouteBanners() {
  const pathname = usePathname();

  if (!pathname) return null;

  if (/^\/blog\/[^/]+$/.test(pathname)) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-6">
        <AdsterraNative className="flex justify-center" />
      </div>
    );
  }

  return null;
}
