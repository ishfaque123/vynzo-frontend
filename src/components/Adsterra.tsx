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

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {  ADSTERRA_SNIPPETS } from '@/lib/adsterraSnippets';

function AdsterraSlot({
  snippet,
  placementId,
  className,
  atOptions,
  onScriptLoad,
}: {
  snippet: string;
  placementId: string;
  className?: string;
  onScriptLoad?: () => void;
  atOptions?: { key: string; format: string; height: number; width: number; params: Record<string, unknown> };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const hasCode = snippet.trim().length > 0;

  useEffect(() => {
    if (!hasCode || !ref.current) return;
    const el = ref.current;
    // 2026-12-30 fix, the method from the Stack Overflow answer
    // Adsterra support linked: useEffect + useRef, create the script
    // element and append it into the ref div only if it has no child
    // yet. No innerHTML, no document.write, and NO cleanup removal.
    // The old code re-injected the loader on every route change and
    // removed its iframe on cleanup; the loader's own loaded-guard
    // and delay cookie then answered every later load with an empty
    // response, so Social Bar and Interstitial sat at 0 impressions
    // from 2026-12-26. The panel code is meant to be pasted once
    // above </body>; load it once per placement and leave it alone.
    const guardKey = `frianzo:adsterra-loaded:${placementId}`;
    const w = window as any;
    if (el.childElementCount > 0 || w[guardKey]) return;
    w[guardKey] = true;
    if (atOptions) w.atOptions = atOptions;
    const holder = document.createElement('div');
    holder.innerHTML = snippet;
    holder.querySelectorAll('script').forEach((old) => {
      const src = old.getAttribute('src');
      if (!src) return;
      // Adsterra serves the same placement key from rotating hosts.
      // One host can be unreachable on a visitor's connection
      // (2026-12-30: bicea.org gave ERR_CONNECTION_RESET in the
      // owner's browser while bauval.org loaded fine), so on a
      // network error retry the same key on the next host. If every
      // host fails, clear the loaded-guard so a later trigger in the
      // same session can try again instead of staying dead.
      const FALLBACK_HOSTS = [
        'bauval.org',
        'bancadeltempoidea.org',
        'bicea.org',
      ];
      const loadFrom = (url: string, tried: string[]) => {
        const fresh = document.createElement('script');
        Array.from(old.attributes).forEach((attr) =>
          fresh.setAttribute(attr.name, attr.value),
        );
        fresh.setAttribute('src', url);
        if (onScriptLoad) fresh.onload = () => onScriptLoad();
        fresh.onerror = () => {
          fresh.remove();
          let next: string | undefined;
          try {
            const u = new URL(url);
            next = FALLBACK_HOSTS.find(
              (h) => h !== u.hostname && !tried.includes(h),
            );
            if (next) {
              u.hostname = next;
              loadFrom(u.toString(), [...tried, u.hostname]);
              return;
            }
          } catch {
            // Unparseable URL: fall through to guard reset.
          }
          w[guardKey] = false;
        };
        el.appendChild(fresh);
      };
      let startHost = '';
      try {
        startHost = new URL(src).hostname;
      } catch {
        startHost = '';
      }
      loadFrom(src, startHost ? [startHost] : []);
    });
  }, [snippet, hasCode, atOptions, onScriptLoad, placementId]);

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
 * Routes where the Social Bar may appear — REDUCED 2026-12-13 on the
 * owner's order (CPM too low to justify the bar on the main surfaces,
 * and the reserved strip left empty space behind it there). KEPT:
 * Notifications, Search (/search + sub-routes), Blog index and
 * articles (/blog, /blog/*), /about, /help, and Messages INBOX ONLY
 * (/messages) with a once-per-session limit (see AdsterraSocialBar).
 * REMOVED: Feed (/), Reels (/reels, /reels/*, /reel/*), profiles
 * (/u/*), and message threads (/messages/[id], /messages/new) so the
 * bar never sits over the chat composer while chatting.
 *
 * Still excluded as before: /strike, /boost, /login, /settings*
 * (including /messages/settings), /admin, /compose, /profile-setup,
 * /s/*. Anything not listed is excluded automatically (allow-list).
 * Popunder and Interstitial use their own route lists and are not
 * affected by this change.
 */
const SOCIAL_BAR_PATHS = ['/', '/about', '/help', '/notifications', '/search', '/messages'];

function isSocialBarPath(pathname: string | null): boolean {
  if (!pathname) return false;
  // Settings screens stay excluded (including /messages/settings).
  if (pathname === '/settings' || pathname.startsWith('/settings/')) return false;
  if (pathname === '/messages/settings' || pathname.startsWith('/messages/settings/')) return false;
  // Camera / create screens stay excluded.
  if (pathname.startsWith('/reels/camera') || pathname.startsWith('/reels/new')) return false;
  // 2026-12-26 owner order: Social Bar active again on the main
  // surfaces too (Feed, Reels, profiles), guests included. The
  // Dec 13 reduction to quiet pages only is reversed; the bar was
  // getting 0 impressions because it never loaded where users are.
  return (
    SOCIAL_BAR_PATHS.includes(pathname) ||
    pathname === '/blog' ||
    pathname.startsWith('/blog/') ||
    pathname.startsWith('/search/') ||
    pathname === '/reels' ||
    pathname.startsWith('/reels/') ||
    pathname === '/reel' ||
    pathname.startsWith('/reel/') ||
    pathname === '/u' ||
    pathname.startsWith('/u/')
  );
}

/**
 * Social Bar slot (placement 33186182), mounted once in the root layout.
 * Renders nothing unless (a) the current route is a content page (see
 * isSocialBarPath above) and (b) the real snippet has been pasted into
 * ADSTERRA_SNIPPETS.socialBar.
 * Layout (owner order 2026-12-12: "Buttons nechai ad oper" — buttons
 * at the very bottom, ad above them, never overlapping): the guest
 * bottom nav is fixed at the viewport bottom and never lifts. While
 * mounted, an effect measures the guest nav and offsets the bar
 * iframe upward by exactly that height (the loader positions it
 * fixed at bottom:10px, or 28px with the "Ad" text strip, and only
 * re-applies that on window resize, which the observers below catch
 * and re-offset), so the bar renders directly above the buttons.
 * Signed-in pages have no bottom nav, so the bar stays at the bottom
 * there exactly as before. The effect also sets --socialbar-height
 * on documentElement to the distance from the viewport bottom to the
 * bar's top edge, but ONLY while a bar is actually visible on
 * screen, so page content and signed-in bottom UI (reels rail, chat
 * composer, FAB) sit above the bar instead of behind it. There is no
 * upfront fallback height: the first version reserved 150px from mount
 * and only dropped it after 10s, which left the guest bottom nav
 * floating 150px up the screen, covering article text, on every bar
 * route where Adsterra served nothing visible (owner screenshot
 * 2026-12-11). Cleanup removes the variable on unmount / route change,
 * so non-bar routes stay at 0.
 */
export function AdsterraSocialBar() {
  const pathname = usePathname();
  // Messages limit (owner order 2026-12-13: "Messages ma hoo lakin
  // limit ma"): inbox only (enforced by isSocialBarPath) and at most
  // once per browser session. The flag is written the first time the
  // inbox is entered in a session; leaving and returning to the inbox
  // in the same session does not show the bar again. Other kept pages
  // are not limited. Starts false so the bar never flashes on the
  // inbox before the session check runs.
  const [messagesAllowed, setMessagesAllowed] = useState(false);
  useEffect(() => {
    if (pathname !== '/messages') {
      setMessagesAllowed(false);
      return;
    }
    try {
      if (window.sessionStorage.getItem('frianzo:socialbar-messages-shown')) {
        setMessagesAllowed(false);
        return;
      }
      window.sessionStorage.setItem('frianzo:socialbar-messages-shown', '1');
    } catch {
      // sessionStorage unavailable (private mode etc.): allow this
      // visit rather than breaking the slot; inbox-only still applies.
    }
    setMessagesAllowed(true);
  }, [pathname]);
  const show =
    isSocialBarPath(pathname) &&
    (pathname !== '/messages' || messagesAllowed) &&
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
    // Bar-sized iframes proven blank (see hasVisibleCreative below).
    // While one is on screen its pointer events are disabled so it
    // cannot sit invisibly over the bottom strip swallowing taps;
    // restored the moment real creative content appears or it leaves.
    const blankFrames = new Set<HTMLIFrameElement>();
    // Loader-chosen bottom gap (10px, or 28px with the "Ad" text
    // strip) captured per iframe before we offset it above the guest
    // nav, so the offset preserves the loader's own spacing and the
    // original value can be restored on cleanup.
    const loaderBottomGap = new WeakMap<HTMLIFrameElement, number>();
    const offsetFrames = new Set<HTMLIFrameElement>();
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

    // Does this iframe contain creative content the user can actually
    // see? The Social Bar loader mounts a same-origin about:blank
    // iframe, writes the template HTML into its body, inlines the
    // template CSS/JS, then flips the iframe to display:block. When
    // the template JS cannot run (the site CSP has no 'unsafe-inline'
    // in script-src; verified 2026-12-12 by reading the loader and
    // the live template), the content stays display:none: a bar-sized,
    // fully "visible" iframe with nothing painted inside, which used
    // to lift the guest bottom nav mid-screen with no bar under it
    // (owner screenshots 2026-12-11 blog, 2026-12-12 app feed).
    // Because the iframe document is same-origin, the blank state is
    // directly measurable. Returns true (real content), false (proven
    // blank), or null when the document cannot be inspected
    // (cross-origin iframe, e.g. a future src-based unit) — null keeps
    // geometry-only behaviour, so an uninspectable bar is never
    // second-guessed.
    function hasVisibleCreative(f: HTMLIFrameElement): boolean | null {
      let doc: Document | null;
      try {
        doc = f.contentDocument;
        if (!doc || !doc.body) return null;
      } catch {
        return null;
      }
      const win = doc.defaultView;
      if (!win) return null;
      const els = doc.body.querySelectorAll('*');
      for (const el of els) {
        const tag = el.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'META') continue;
        const r = el.getBoundingClientRect();
        // Creative-sized, not the loader's own close (x) button or
        // "Ad" label, which it appends inside the iframe at ~28px.
        if (r.width < 80 || r.height < 30) continue;
        const cs = win.getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility !== 'visible') continue;
        if (parseFloat(cs.opacity || '1') <= 0.05) continue;
        return true;
      }
      return false;
    }

    // Height of the guest bottom nav (home / reels / search), the one
    // bottom bar the ad must sit ABOVE. Signed-in pages have no bottom
    // nav (theirs is sticky-top), so this is 0 there and the bar keeps
    // its loader position at the viewport bottom, as before.
    function guestNavHeight(): number {
      const nav = document.querySelector('nav[aria-label="Guest navigation"]');
      if (!nav) return 0;
      return Math.ceil(nav.getBoundingClientRect().height);
    }

    // Move the bar iframe up so its bottom edge sits exactly above the
    // guest nav, preserving the loader's own bottom gap. The loader
    // sets position once at mount and re-applies it on window resize
    // (verified in its source 2026-12-12); the per-iframe style
    // observer sees that reset and measure() re-applies this offset,
    // so the bar cannot drop back over the buttons. The close button
    // and click area live inside the iframe and move with it.
    function applyBarOffset(f: HTMLIFrameElement, navH: number) {
      if (!loaderBottomGap.has(f)) {
        const gap = parseFloat(getComputedStyle(f).bottom || '10');
        loaderBottomGap.set(f, Number.isFinite(gap) ? Math.min(Math.max(gap, 0), 40) : 10);
      }
      const target = `${navH + (loaderBottomGap.get(f) || 0)}px`;
      if (f.style.bottom !== target) f.style.bottom = target;
      offsetFrames.add(f);
    }

    function restoreBarOffset(f: HTMLIFrameElement) {
      if (!offsetFrames.has(f)) return;
      offsetFrames.delete(f);
      const gap = loaderBottomGap.get(f);
      f.style.bottom = gap === undefined ? '' : `${gap}px`;
    }

    // The Adsterra script injects a viewport-fixed iframe at the bottom
    // (z-index 2147483647). Find it by rendered geometry, not by key, so
    // a future placement-key change cannot break the measurement. The
    // checks are deliberately strict about VISIBILITY: an iframe that is
    // transparent (opacity 0), visibility:hidden, parked offscreen below
    // the viewport, or tracker-sized must never lift the UI, because the
    // user sees no bar there (all four cases lifted the nav before).
    function findBar(navH: number): HTMLElement | null {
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
        // Actually on screen and anchored to the bottom zone: its
        // bottom sits between the loader position (viewport bottom)
        // and the offset position above the guest nav, and a real
        // part of it is inside the viewport. The rect includes CSS
        // transforms, so a bar still slid out below the screen fails.
        if (r.bottom < window.innerHeight - navH - 40) return;
        if (r.bottom > window.innerHeight + 20) return;
        if (r.top > window.innerHeight - 20) return;
        // Geometry says "bar", but is anything painted inside? A
        // proven blank frame reserves nothing, is not offset, and must
        // not swallow taps meant for the buttons/content under it.
        // Content appearing later (poll + observers re-measure)
        // restores it as a real bar.
        if (hasVisibleCreative(f) === false) {
          if (!blankFrames.has(f)) {
            blankFrames.add(f);
            f.style.pointerEvents = 'none';
          }
          return;
        }
        if (blankFrames.delete(f)) f.style.pointerEvents = '';
        if (r.height > bestH) {
          best = f as unknown as HTMLElement;
          bestH = r.height;
        }
      });
      blankFrames.forEach((f) => {
        if (!f.isConnected) blankFrames.delete(f);
      });
      return best;
    }

    function measure() {
      syncIframeObservers();
      const navH = guestNavHeight();
      const bar = findBar(navH);
      if (bar) {
        // Buttons stay at the very bottom; the ad goes above them.
        // Offset first, then measure, so the reserved strip below
        // already includes the nav height on guest pages.
        applyBarOffset(bar as HTMLIFrameElement, navH);
        // Reserve everything from the viewport bottom up to the bar's
        // top edge, not just its height: if the bar floats a few px
        // above its anchor, height alone would still leave that strip
        // covered. Guest content padding takes max(4rem, this), so
        // the nav is never double-counted.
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
        if (barEl) restoreBarOffset(barEl as HTMLIFrameElement);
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
      // After 30s the observers alone are enough — except while a
      // blank frame is being held down: creative content appearing
      // inside it produces no parent-document mutation, so keep
      // polling (cheap: a handful of iframes) until it turns real.
      if (ticks >= 60 && blankFrames.size === 0) window.clearInterval(poll);
    }, 500);
    // Rotation/resize changes the nav height and makes the loader
    // reset the bar to the viewport bottom; re-measure (and
    // re-offset) at once instead of waiting for the next mutation.
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    measure();

    return () => {
      mo.disconnect();
      iframeObservers.forEach((obs) => obs.disconnect());
      iframeObservers.clear();
      resizeObs?.disconnect();
      window.clearInterval(poll);
      window.removeEventListener('resize', onResize);
      // Hand the iframe back exactly as the loader left it.
      offsetFrames.forEach((f) => restoreBarOffset(f));
      blankFrames.forEach((f) => {
        f.style.pointerEvents = '';
      });
      blankFrames.clear();
      root.style.removeProperty('--socialbar-height');
    };
  }, [show, pathname]);

  if (!show) return null;
  return (
    // Keyed by pathname: the root layout never reloads during SPA
    // navigation, so without this the loader script is injected only
    // on the first allowed route. If that first load is closed,
    // frequency-capped or no-fill, every later Feed/Reels/profile
    // visit in the session loads nothing. A fresh key re-injects the
    // script on each route entry; Adsterra's own server-side
    // frequency cap still decides whether an ad is served.
    <AdsterraSlot
      
      snippet={ADSTERRA_SNIPPETS.socialBar}
      placementId="33186182"
    />
  );
}

/**
 * Interstitial slot (placement 32753911, "Social Bar Interstitial"),
 * mounted once in the root layout next to AdsterraSocialBar.
 * Owner-approved placement plan 2026-12-24:
 * - Feed (/) OFF. Message threads OFF (inbox only).
 * - Daily Strike: only after a successful Claim (event below), never
 *   on page entry.
 * - Reels: after every 5th reel viewed in the session, max 3/session.
 * - Profile, Blog, Notifications, Messages inbox, Boost: only after
 *   15 seconds on the page, never on entry.
 * - Global client cap: max 1 per 5 minutes, max 6 per Pakistan day.
 *   The cap is claimed only after a visible creative appears and
 *   fails closed on storage errors, so a broken store can never
 *   cause extra ads and a no-fill load never burns the day.
 * Guests: same routes and caps as signed-in users (owner order
 * 2026-12-26; before that guests were Blog-only).
 */
export const INTERSTITIAL_EVENT = 'frianzo:interstitial';
const INTERSTITIAL_KEY = 'frianzo_interstitial_cap';
const INTERSTITIAL_GAP_MS = 5 * 60 * 1000;
const INTERSTITIAL_DAY_MAX = 6;

export function shouldShowInterstitial(args: {
  countToday: number;
  lastShownAt: number;
  now: number;
}): boolean {
  if (args.countToday >= INTERSTITIAL_DAY_MAX) return false;
  if (args.lastShownAt > 0 && args.now - args.lastShownAt < INTERSTITIAL_GAP_MS)
    return false;
  return true;
}

function pkDayKey(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Read-only cap check before mounting. Fail closed. */
function canShowInterstitial(): boolean {
  try {
    const now = Date.now();
    const day = pkDayKey(new Date(now));
    const raw = window.localStorage.getItem(INTERSTITIAL_KEY);
    let count = 0;
    let last = 0;
    if (raw) {
      const parsed = JSON.parse(raw) as { day?: string; count?: number; last?: number };
      if (parsed.day === day) {
        count = typeof parsed.count === 'number' ? parsed.count : 0;
        last = typeof parsed.last === 'number' ? parsed.last : 0;
      }
    }
    return shouldShowInterstitial({ countToday: count, lastShownAt: last, now });
  } catch {
    return false;
  }
}

/** Claim one interstitial slot against the global cap. Fail closed. */
function claimInterstitialSlot(): boolean {
  try {
    const now = Date.now();
    const day = pkDayKey(new Date(now));
    const raw = window.localStorage.getItem(INTERSTITIAL_KEY);
    let count = 0;
    let last = 0;
    if (raw) {
      const parsed = JSON.parse(raw) as { day?: string; count?: number; last?: number };
      if (parsed.day === day) {
        count = typeof parsed.count === 'number' ? parsed.count : 0;
        last = typeof parsed.last === 'number' ? parsed.last : 0;
      }
    }
    if (!shouldShowInterstitial({ countToday: count, lastShownAt: last, now }))
      return false;
    window.localStorage.setItem(
      INTERSTITIAL_KEY,
      JSON.stringify({ day, count: count + 1, last: now }),
    );
    return true;
  } catch {
    return false;
  }
}

/** Fire the interstitial at a natural break (e.g. after Claim success). */
export function requestInterstitial(): void {
  try {
    window.dispatchEvent(new Event(INTERSTITIAL_EVENT));
  } catch {
    // No window / dispatch failure: simply no ad.
  }
}

function isInterstitialAutoPath(pathname: string | null): boolean {
  if (!pathname) return false;
  if (pathname === '/messages') return true; // inbox only, never a thread
  if (pathname.startsWith('/messages/')) return false;
  if (pathname === '/notifications') return true;
  if (pathname === '/u' || pathname.startsWith('/u/')) return true;
  if (pathname === '/blog' || pathname.startsWith('/blog/')) return true;
  if (pathname === '/boost' || pathname.startsWith('/boost/')) return true;
  return false;
}

export function AdsterraInterstitial() {
  const pathname = usePathname();
  const [mountKey, setMountKey] = useState(0);
  // 2026-12-26 owner order: guests get the Interstitial too, on the
  // same routes and with the same caps as signed-in users. Before
  // this, guests were allowed on Blog only, so guest Reels/profile
  // visits never loaded the unit and impressions stayed at 0.
  // Feed (/) stays OFF per the 2026-12-24 placement plan.
  const allowed =
    !!pathname &&
    pathname !== '/' &&
    (isInterstitialAutoPath(pathname) ||
      pathname === '/strike' ||
      pathname.startsWith('/strike/') ||
      pathname === '/reels' ||
      pathname.startsWith('/reels/') ||
      pathname === '/reel' ||
      pathname.startsWith('/reel/')) &&
    !pathname.startsWith('/reels/camera') &&
    !pathname.startsWith('/reels/new');

  useEffect(() => {
    if (!allowed) return;
    const tryShow = () => {
      // Do not burn the daily cap yet. The old code claimed the slot
      // before the script mounted, so six no-fill loads used up the
      // whole Pakistan day with no ad ever shown. The cap is now
      // claimed in onScriptLoad below, only after a visible creative
      // iframe appears.
      if (canShowInterstitial()) setMountKey((k) => k + 1);
    };

    // Daily Strike (and any natural break): event-driven only.
    const onEvent = () => tryShow();
    window.addEventListener(INTERSTITIAL_EVENT, onEvent);

    let timer: number | undefined;
    let observer: IntersectionObserver | undefined;
    let mutation: MutationObserver | undefined;

    if (isInterstitialAutoPath(pathname)) {
      // Never on entry: only if the user stays 15 seconds.
      timer = window.setTimeout(tryShow, 15000);
    } else if (
      pathname === '/reels' ||
      pathname?.startsWith('/reels/') ||
      pathname === '/reel' ||
      pathname?.startsWith('/reel/')
    ) {
      // Count each reel video that becomes mostly visible once;
      // trigger after every 5th, max 3 triggers per session.
      const seen = new WeakSet<Element>();
      let viewed = 0;
      let triggered = 0;
      try {
        triggered = Number(
          window.sessionStorage.getItem('frianzo_interstitial_reels') || '0',
        );
      } catch {
        triggered = 0;
      }
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting || entry.intersectionRatio < 0.6) continue;
            if (seen.has(entry.target)) continue;
            seen.add(entry.target);
            viewed += 1;
            if (viewed % 5 === 0 && triggered < 3) {
              triggered += 1;
              try {
                window.sessionStorage.setItem(
                  'frianzo_interstitial_reels',
                  String(triggered),
                );
              } catch {
                // Session cap is best-effort; global cap still applies.
              }
              tryShow();
            }
          }
        },
        { threshold: [0.6] },
      );
      const observeVideos = () => {
        document.querySelectorAll('video').forEach((v) => observer?.observe(v));
      };
      observeVideos();
      mutation = new MutationObserver(observeVideos);
      mutation.observe(document.body, { childList: true, subtree: true });
    }

    return () => {
      window.removeEventListener(INTERSTITIAL_EVENT, onEvent);
      if (timer) window.clearTimeout(timer);
      observer?.disconnect();
      mutation?.disconnect();
    };
  }, [allowed, pathname]);

  const onInterstitialScriptLoad = useCallback(() => {
    // Claim the cap only when a real creative is on screen: a
    // fixed, tall iframe with visible content inside. The height
    // floor sits above the Social Bar's 220px maximum so the bar
    // (mounted in the same layout on overlapping routes) is never
    // mistaken for the Interstitial. A script that loads empty,
    // is frequency-capped server-side, or paints a blank frame
    // must not use up the daily cap.
    let ticks = 0;
    const poll = window.setInterval(() => {
      ticks += 1;
      let shown = false;
      document.querySelectorAll('iframe').forEach((f) => {
        const cs = getComputedStyle(f);
        if (cs.position !== 'fixed' || cs.display === 'none') return;
        const r = f.getBoundingClientRect();
        if (r.height <= 220 || r.width < 120) return;
        try {
          const doc = f.contentDocument;
          if (!doc || !doc.body) {
            shown = true;
            return;
          }
          const win = doc.defaultView;
          if (!win) return;
          doc.body.querySelectorAll('*').forEach((el) => {
            const er = el.getBoundingClientRect();
            if (er.width < 80 || er.height < 30) return;
            const ecs = win.getComputedStyle(el);
            if (ecs.display !== 'none' && ecs.visibility === 'visible')
              shown = true;
          });
        } catch {
          shown = true; // Cross-origin creative: cannot inspect.
        }
      });
      if (shown) {
        window.clearInterval(poll);
        claimInterstitialSlot();
      } else if (ticks >= 20) {
        window.clearInterval(poll);
      }
    }, 500);
  }, []);
  if (!allowed || mountKey === 0) return null;
  return (
    <AdsterraSlot
      key={mountKey}
      snippet={ADSTERRA_SNIPPETS.interstitial}
      placementId="32753911"
      onScriptLoad={onInterstitialScriptLoad}
    />
  );
}
