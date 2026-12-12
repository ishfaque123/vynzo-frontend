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
import { useAuth } from '@/lib/auth/useAuth';
import { isAdsterraPopunderPath } from './AdsterraPopunderTrigger';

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
 * Routes where the Social Bar may appear — EXPANDED 2026-12-10 on the
 * owner's order (he cancelled the Dec 10 ~12:16 removal the same day
 * and wants the bar on MORE pages, not gone). Content pages: Feed (/),
 * Reels (/reels + /reel/[id]), Blog, profiles (/u/*), Notifications,
 * Search (/search) and Messages (/messages, inbox + threads), plus the
 * public pages /about and /help.
 *
 * EXCLUDED for now: /strike and /boost — the bar is still bottom-center
 * until Adsterra moves it to the top, and there it would cover the
 * Claim/payment buttons. Also excluded: /login, /settings* (including
 * /messages/settings), /admin, /compose, /profile-setup, /s/*, and the
 * reel composer/camera (/reels/new, /reels/camera). Anything not listed
 * is excluded automatically (allow-list).
 */
const SOCIAL_BAR_PATHS = ['/', '/about', '/help', '/reels', '/notifications', '/search', '/messages'];

function isSocialBarPath(pathname: string | null): boolean {
  if (!pathname) return false;
  // Creation flows stay excluded even though they live under /reels/.
  if (pathname === '/reels/new' || pathname === '/reels/camera') return false;
  // Settings screens stay excluded (including /messages/settings).
  if (pathname === '/settings' || pathname.startsWith('/settings/')) return false;
  if (pathname === '/messages/settings' || pathname.startsWith('/messages/settings/')) return false;
  return (
    SOCIAL_BAR_PATHS.includes(pathname) ||
    pathname.startsWith('/messages/') ||
    pathname.startsWith('/blog') ||
    pathname.startsWith('/u/') ||
    pathname.startsWith('/reels/') ||
    pathname.startsWith('/reel/') ||
    pathname.startsWith('/search/')
  );
}

/**
 * Social Bar slot (placement 31872374), mounted once in the root layout.
 * Renders nothing unless (a) the current route is a content page (see
 * isSocialBarPath above) and (b) the real snippet has been pasted into
 * ADSTERRA_SNIPPETS.socialBar.
 * Spacer: while mounted, an effect sets --socialbar-height on
 * documentElement to the bar iframe's real measured height, but ONLY
 * while a bar is actually visible on screen, so bottom buttons/content
 * on bar routes sit above the bar instead of behind it. There is no
 * upfront fallback height: the first version reserved 150px from mount
 * and only dropped it after 10s, which left the guest bottom nav
 * floating 150px up the screen, covering article text, on every bar
 * route where Adsterra served nothing visible (owner screenshot
 * 2026-12-11). Cleanup removes the variable on unmount / route change,
 * so non-bar routes stay at 0.
 */
export function AdsterraSocialBar() {
  const pathname = usePathname();
  const show =
    isSocialBarPath(pathname) &&
    ADSTERRA_SNIPPETS.socialBar.trim().length > 0;

  useEffect(() => {
    if (!show) return;
    const root = document.documentElement;
    // Start at 0 and only lift the UI for a bar that is really on screen.
    // The MutationObserver below fires in a microtask when the ad script
    // injects or restyles its iframe, so a real bar is measured in the
    // same frame it appears; no upfront space needs reserving.
    root.style.setProperty('--socialbar-height', '0px');

    let barEl: HTMLElement | null = null;
    let resizeObs: ResizeObserver | null = null;
    // One style/class observer per discovered iframe (see
    // syncIframeObservers below), so attribute watching never covers the
    // whole document.
    const iframeObservers = new Map<HTMLIFrameElement, MutationObserver>();
    // Upper bound on what counts as the Social Bar. The real bar measured
    // 410x150px live (Dec 7, 2026); 220px allows a creative 70px (about
    // 47%) taller than that, while rejecting the signed-in Interstitial
    // (placement 32753911, mounted in the same layout on overlapping
    // routes) and any other full-screen or tall bottom sheet, which must
    // never be mistaken for the bar and reserve most of the viewport.
    // With the bottom-edge checks below (bar bottom within 30px of the
    // viewport bottom), the reserved strip can never exceed 250px.
    const MAX_BAR_HEIGHT = 220;

    // Keep exactly one style/class observer on each iframe currently in
    // the document, and disconnect observers for iframes that left it.
    // Ad scripts often inject the bar iframe hidden and show it later (or
    // hide it on close) with only a style/class change, so those changes
    // must be seen — but only on iframes. Watching style/class across
    // document.body would run a callback for every unrelated UI update in
    // the app (reels progress, drag transforms, upload bars), which is
    // avoidable work on low-end phones. Called from measure(), which the
    // body childList observer triggers whenever an iframe arrives or
    // leaves, so a new iframe is watched from the moment it is discovered
    // and a removed one is unwatched at once.
    function syncIframeObservers() {
      const current = new Set(document.querySelectorAll('iframe'));
      iframeObservers.forEach((obs, f) => {
        if (!current.has(f)) {
          obs.disconnect();
          iframeObservers.delete(f);
        }
      });
      current.forEach((f) => {
        if (iframeObservers.has(f)) return;
        const obs = new MutationObserver(() => measure());
        obs.observe(f, { attributes: true, attributeFilter: ['style', 'class'] });
        iframeObservers.set(f, obs);
      });
    }

    // The Adsterra script injects a viewport-fixed iframe at the bottom
    // (z-index 2147483647). Find it by rendered geometry, not by key, so
    // a future placement-key change cannot break the measurement. The
    // checks are deliberately strict about VISIBILITY: an iframe that is
    // transparent (opacity 0), visibility:hidden, parked offscreen below
    // the viewport, or tracker-sized must never lift the UI, because the
    // user sees no bar there (all four cases lifted the nav before).
    function findBar(): HTMLElement | null {
      let best: HTMLElement | null = null;
      let bestH = 0;
      document.querySelectorAll('iframe').forEach((f) => {
        const cs = getComputedStyle(f);
        if (cs.position !== 'fixed') return;
        if (cs.display === 'none' || cs.visibility !== 'visible') return;
        if (parseFloat(cs.opacity || '1') <= 0.05) return;
        const r = f.getBoundingClientRect();
        // Bar-sized: not a tracker pixel, and not a full-screen/tall
        // interstitial (live bar measured 410x150px; see MAX_BAR_HEIGHT).
        if (r.height < 40 || r.height > MAX_BAR_HEIGHT || r.width < 120) return;
        // Actually on screen and anchored to the bottom edge: its bottom
        // sits at (or within 30px of) the viewport bottom, and a real
        // part of it is inside the viewport. The rect includes CSS
        // transforms, so a bar still slid out below the screen fails.
        if (r.bottom < window.innerHeight - 30) return;
        if (r.bottom > window.innerHeight + 20) return;
        if (r.top > window.innerHeight - 20) return;
        if (r.height > bestH) {
          best = f as unknown as HTMLElement;
          bestH = r.height;
        }
      });
      return best;
    }

    function measure() {
      syncIframeObservers();
      const bar = findBar();
      if (bar) {
        // Reserve everything from the viewport bottom up to the bar's
        // top edge, not just its height: if the bar floats a few px above
        // the bottom, height alone would still leave that strip covered.
        const h = Math.ceil(window.innerHeight - bar.getBoundingClientRect().top);
        root.style.setProperty('--socialbar-height', `${h}px`);
        if (bar !== barEl) {
          barEl = bar;
          resizeObs?.disconnect();
          resizeObs = new ResizeObserver(() => measure());
          resizeObs.observe(bar);
        }
      } else {
        // No visible bar: never served, closed with its X button, hidden
        // by the ad script, or removed. The UI belongs at the bottom.
        barEl = null;
        resizeObs?.disconnect();
        resizeObs = null;
        root.style.setProperty('--socialbar-height', '0px');
      }
    }

    // Body observation covers iframe insertion/removal ONLY. Style/class
    // changes are watched per iframe by syncIframeObservers above, never
    // across the whole document.
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        const nodes = [...m.addedNodes, ...m.removedNodes];
        if (nodes.some((n) => n instanceof Element && (n.tagName === 'IFRAME' || n.querySelector?.('iframe')))) {
          measure();
          return;
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    // Short poll for the first 30s as a safety net: a bar that slides in
    // with a CSS transition produces no mutations while it moves, and a
    // slow connection can answer very late. Querying the page's iframes
    // twice a second is cheap, and the observer above keeps watching
    // after the poll stops, so a later injection is still caught.
    let ticks = 0;
    const poll = window.setInterval(() => {
      measure();
      ticks += 1;
      if (ticks >= 60) window.clearInterval(poll);
    }, 500);
    measure();

    return () => {
      mo.disconnect();
      iframeObservers.forEach((obs) => obs.disconnect());
      iframeObservers.clear();
      resizeObs?.disconnect();
      window.clearInterval(poll);
      root.style.removeProperty('--socialbar-height');
    };
  }, [show]);

  if (!show) return null;
  return (
    <AdsterraSlot
      snippet={ADSTERRA_SNIPPETS.socialBar}
      placementId="31872374"
    />
  );
}

/**
 * Interstitial slot (placement 32753911, "Social Bar Interstitial"),
 * mounted once in the root layout next to AdsterraSocialBar.
 * INSTALLED 2026-12-10 on the owner's urgent order ("Website pr lga
 * doo", "jaldi"). Standalone panel code (own key
 * cb98fa18a55ff79a8a0e8114aea34e13) — it does NOT need the Social Bar
 * code; the two units are independent. Panel instruction: insert the
 * script right above the closing </body> tag — this layout-level mount
 * is that spot. Renders nothing unless (a) the viewer is signed in
 * and (b) the route is a Popunder route (same allow-list as the
 * Popunder: Feed, profiles, Reels, Blog, Notifications, Messages,
 * Daily Claim, Boost — never creation flows, login, search, settings,
 * admin, compose, profile-setup or /s/*). Frequency is controlled by
 * Adsterra server-side for this unit; there is no client-side cap, so
 * if it ever shows too often, add one here (same once-per-day pattern
 * as the Popunder) instead of changing the panel code.
 */
export function AdsterraInterstitial() {
  const pathname = usePathname();
  const { user } = useAuth();
  if (!user || !isAdsterraPopunderPath(pathname)) return null;
  return (
    <AdsterraSlot
      snippet={ADSTERRA_SNIPPETS.interstitial}
      placementId="32753911"
    />
  );
}
