'use client';

/**
 * Adsterra ad slots (SEPARATE from Google AdSense — see AdUnit.tsx and the
 * AdSense loader in src/app/layout.tsx, which are untouched by this file).
 *
 * Every slot is driven by src/lib/adsterraSnippets.ts. While a unit's
 * snippet constant is empty, its slot renders null — no DOM node, no empty
 * box, no layout shift. Once the real Adsterra code is pasted into the
 * constant, the slot injects it and re-creates any <script> tags (scripts
 * set via innerHTML never execute on their own, so they are cloned into
 * fresh elements the browser will run).
 *
 * BANNERS (728x90 / 300x250 / 320x50) do NOT use AdsterraSlot anymore.
 * 2026-12-04 root cause, proven by deobfuscating Adsterra's 22/ script
 * and hash-matching the console errors: the 22/ script fetches the ad
 * over XHR and then renders it by executing INLINE scripts inside an
 * about:blank iframe (it writes the ad template plus an
 * atAsyncContainers setup script into the iframe). The site's CSP
 * script-src has no 'unsafe-inline' and those scripts carry no nonce,
 * so the browser blocks them and the iframe stays about:blank forever.
 * The ad server DOES serve a real creative (verified: the /24/ endpoint
 * returns a real 300x250/320x50/728x90 ad with no params, 5/5 fills),
 * so this is purely a client-side CSP block, not an Adsterra no-fill.
 * Fix: AdsterraBanner renders a plain <iframe> straight at Adsterra's
 * own iframe creative endpoint https://bicea.org/24/<key> — the same URL
 * the 22/ script itself uses as its fallback. No external script, no
 * XHR, no inline script, so nothing for CSP to block (frame-src already
 * allows bicea.org). The panel codes in adsterraSnippets.ts are kept as
 * the verbatim record; only the rendering mechanism changed.
 *
 * Placement policy (hard rule): public pages (landing, /blog, /about,
 * /help) plus — by the owner's explicit orders on 2026-10-23, because most
 * users live there — the logged-in home feed (300x250 banner), the /reels
 * page (320x50 banner), and profile pages /u/[username] (thin 320x50
 * banners between posts: after posts #1, #5, #11, then every 6 — the
 * profile column is max-w-xl, too narrow for the 728x90 unit to render
 * at full size). NEVER import these components into
 * chat/DM/messaging screens, admin, settings, or auth screens. The
 * Social Bar additionally enforces its route allowlist itself (see
 * AdsterraSocialBar below).
 */

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ADSTERRA_AT_OPTIONS, ADSTERRA_SNIPPETS } from '@/lib/adsterraSnippets';

function AdsterraSlot({
  snippet,
  placementId,
  className,
  atOptions,
}: {
  snippet: string;
  placementId: string;
  className?: string;
  atOptions?: { key: string; format: string; height: number; width: number; params: Record<string, unknown> };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const hasCode = snippet.trim().length > 0;

  useEffect(() => {
    if (!hasCode || !ref.current) return;
    const el = ref.current;
    // The banner units used to carry their `atOptions` in an inline
    // <script> block inside the snippet. Inline scripts are blocked by the
    // site's Content-Security-Policy, so the options are set here from
    // component JS (same values, same order) just before the external
    // Adsterra script is injected — it reads window.atOptions on load.
    if (atOptions) (window as any).atOptions = atOptions;
    el.innerHTML = snippet;
    // Scripts inserted via innerHTML are inert — replace each with a fresh
    // element (same attributes and body) so the browser executes it.
    // Scripts without a src (inline blocks) are skipped: the CSP blocks
    // them, and the snippet constants no longer contain any.
    el.querySelectorAll('script').forEach((old) => {
      if (!old.getAttribute('src')) return;
      const fresh = document.createElement('script');
      Array.from(old.attributes).forEach((attr) =>
        fresh.setAttribute(attr.name, attr.value),
      );
      fresh.textContent = old.textContent;
      old.replaceWith(fresh);
    });
  }, [snippet, hasCode, atOptions]);

  if (!hasCode) return null;

  return (
    <div
      ref={ref}
      data-adsterra-placement={placementId}
      className={className ?? 'flex justify-center'}
    />
  );
}

/**
 * Banner units. `atOptions` supplies the placement key + size (the same
 * values Adsterra's 22/ script used). The snippet constants in
 * adsterraSnippets.ts are kept as the verbatim panel-code record but are
 * no longer injected for banners: AdsterraBanner renders a direct iframe
 * at the /24/ creative endpoint instead (see AdsterraBanner).
 */
const BANNERS = {
  '728x90': { placementId: '31872375', atOptions: ADSTERRA_AT_OPTIONS['31872375'] },
  '300x250': { placementId: '31872376', atOptions: ADSTERRA_AT_OPTIONS['31872376'] },
  '320x50': { placementId: '31872377', atOptions: ADSTERRA_AT_OPTIONS['31872377'] },
} as const;

/** Reusable banner slot for the three approved banner sizes.
 *
 * Renders a plain <iframe> straight at Adsterra's iframe creative
 * endpoint (https://bicea.org/24/<key>) instead of injecting the 22/
 * script tag. The 22/ script's render path is broken by the site's CSP:
 * it fetches the ad over XHR and then executes inline scripts inside an
 * about:blank iframe to write the creative in — CSP script-src has no
 * 'unsafe-inline' and those scripts carry no nonce, so the browser blocks
 * them and the iframe stays blank (verified 2026-12-04: one blocked
 * inline script is Adsterra's own atAsyncContainers setup script for the
 * 320x50 key, and the /24/ endpoint returns a real ad with no params,
 * 5/5 fills). The /24/ URL is the same endpoint the 22/ script itself
 * uses as its fallback when its XHR fails, so impressions/clicks are
 * counted by Adsterra exactly as before. No CSP change is needed:
 * frame-src already allows https://bicea.org. The iframe is a static
 * element, so it renders on the server too (no hydration dependency).
 */
export function AdsterraBanner({
  size,
  className,
}: {
  size: keyof typeof BANNERS;
  className?: string;
}) {
  const banner = BANNERS[size];
  return (
    <div
      data-adsterra-placement={banner.placementId}
      className={className ?? 'flex justify-center'}
    >
      <iframe
        src={`https://bicea.org/24/${banner.atOptions.key}`}
        width={banner.atOptions.width}
        height={banner.atOptions.height}
        title="Advertisement"
        frameBorder={0}
        loading="lazy"
        style={{ border: 0, display: 'block', overflow: 'hidden' }}
      />
    </div>
  );
}

/**
 * Client-side media-query state: null until the width has been measured
 * after mount (SSR / first paint), then true/false. Lets a slot pick its
 * size BEFORE anything is injected, so the wrong-sized iframe never loads.
 */
function useMediaQuery(query: string): boolean | null {
  const [matches, setMatches] = useState<boolean | null>(null);

  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

/**
 * Responsive leaderboard — used on the landing page and the blog index.
 * The 728x90 iframe overflows phone screens, so on viewports narrower
 * than 768px this serves the 320x50 unit instead; on desktop (>=768px) it
 * renders exactly the 728x90 slot. Only ONE slot is ever mounted: the size
 * is chosen from matchMedia before injection (no CSS-hidden second iframe),
 * and while the width is still unknown the slot renders nothing. If the
 * viewport crosses the breakpoint, the mounted slot swaps to the other
 * size (the old node unmounts, the new one injects).
 */
export function AdsterraResponsiveLeaderboard({
  className,
}: {
  className?: string;
}) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  if (isDesktop === null) return null;
  return isDesktop ? (
    <AdsterraBanner size="728x90" className={className} />
  ) : (
    <AdsterraBanner size="320x50" className={className} />
  );
}

/** Native Banner slot (placement 31872373).
 * RETIRED Dec 4 2026 (not used on any page): Adsterra returns NO ad for
 * this placement — the native creative endpoint bicea.org/19/<key> returns
 * the same empty 963-byte template (frame_width=;frame_height=;) on every
 * fetch, and bicea.org/24/<native-key> returns a Cloudflare challenge, so
 * the direct-iframe fix that works for banners cannot work for native.
 * Panel shows 0 impressions. Blog article pages now render a 300x250
 * banner (AdsterraBanner) in this slot instead. Kept here (and the
 * snippet in adsterraSnippets.ts) so native can be re-enabled with a
 * one-line change if Adsterra serves native ads later. */
export function AdsterraNative({ className }: { className?: string }) {
  return (
    <AdsterraSlot
      snippet={ADSTERRA_SNIPPETS.nativeBanner}
      placementId="31872373"
      className={className}
    />
  );
}

/**
 * Routes where the Social Bar may ever appear: the public pages, the home
 * route '/' (which is also the logged-in feed — the owner's call), and the
 * reels feed '/reels' exactly (owner's order, 2026-10-23). By the owner's
 * order on 2026-12-04 the bar also appears on profile pages
 * (/u/[username]), the notifications page (/notifications), and individual
 * reel pages (/reels/[id]). Everything else — /messages, /settings*,
 * /admin, /compose, /reels/new, /reels/camera — is excluded, so the bar
 * can never load on chat/DM or other app screens.
 */
const SOCIAL_BAR_PUBLIC_PATHS = ['/', '/about', '/help', '/reels', '/notifications'];

function isSocialBarPath(pathname: string | null): boolean {
  if (!pathname) return false;
  // Explicit exclusions first: the reel composer/camera screens stay
  // excluded even though they live under /reels/.
  if (pathname === '/reels/new' || pathname === '/reels/camera') return false;
  return (
    SOCIAL_BAR_PUBLIC_PATHS.includes(pathname) ||
    pathname.startsWith('/blog') ||
    pathname.startsWith('/u/') ||
    pathname.startsWith('/reels/')
  );
}

/**
 * Social Bar slot (placement 31872374), mounted once in the root layout.
 * Renders nothing unless (a) the current route is a public page and
 * (b) the real snippet has been pasted into ADSTERRA_SNIPPETS.socialBar.
 */
export function AdsterraSocialBar() {
  const pathname = usePathname();
  if (!isSocialBarPath(pathname)) return null;
  return (
    <AdsterraSlot
      snippet={ADSTERRA_SNIPPETS.socialBar}
      placementId="31872374"
    />
  );
}
