'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useInFrianzoAppChecked } from '@/lib/useInFrianzoApp';
import { useAuth } from '@/lib/auth/useAuth';
import { pkDate } from '@/components/AdsterraPopunderTrigger';

/**
 * Monetag Popunder trigger — OnClick (Popunder), zone 12445553
 * ("Beautiful tag"), site frianzo.online (site ID 3611830).
 * Owner order 2026-12-08: install Monetag AND keep Adsterra running
 * ("Frianzo.online pr ads lga tee hai or adestra ka ba lgai Rahi or
 * montage ka ba lgai Rahi"), bots stay on.
 *
 * NO DOUBLE-FIRE WITH ADSTERRA: the two networks NEVER share a page.
 * Adsterra Popunder triggers on /, /u/* (own profile), /notifications
 * and /messages. This component loads the Monetag tag ONLY on Reels
 * and Blog pages (see isMonetagPopunderPath), where Adsterra Popunder
 * does not trigger — so one tap can never fire both networks.
 * It also NEVER fires on /strike or /boost: the SmartLink
 * (src/lib/smartLinkOnTap.ts) owns the Daily Claim and Boost taps,
 * and a popunder there would double-fire with the SmartLink.
 *
 * Same firing model as src/components/AdsterraPopunderTrigger.tsx:
 * the tag is NEVER injected on mount. It is injected synchronously
 * inside the FIRST genuine pointerdown handler, at most once per user
 * per Pakistan calendar day (guard 2), so a page the user never
 * touches never fires. The pop itself opens on a LATER tap (the tag
 * script loads asynchronously and registers its own listeners after
 * the injection gesture ends) — same behaviour as the Adsterra
 * trigger (see the Dec 8 click investigation: the injection tap's
 * button action always registers first).
 *
 * Guards (all must pass before the tag loads):
 *   1. CHECK MUST RESOLVE FIRST — the in-app check
 *      (src/lib/useInFrianzoApp.ts) must resolve (checked === true)
 *      before anything fires, so nothing fires on a slow first paint
 *      or during SSR. Same as the Adsterra trigger; the Monetag tag
 *      fires in the Frianzo app WebView too (the app is a pure WebView
 *      wrapper loading https://frianzo.online). In-app the pop opens
 *      Chrome in the FOREGROUND (no multi-window support in the
 *      WebView) — same honest caveat as Adsterra, unproven until the
 *      owner's live tap test passes.
 *   2. ONCE PER USER PER PAKISTAN CALENDAR DAY — Monetag's panel has
 *      its own frequency cap (default 1 per 24h) as a second layer,
 *      but this guard is the control this file relies on: the tag is
 *      injected at most once per user per PK calendar day
 *      (localStorage key below, claimed BEFORE injecting so a slow or
 *      failed load can never re-fire). localStorage (not
 *      sessionStorage) is deliberate: the cap must survive tab
 *      sessions. Fail CLOSED on storage errors: if the day key cannot
 *      be read OR claimed, never inject.
 *   3. TRIGGER PAGES ONLY — mounted ONCE in src/app/layout.tsx (next
 *      to AdsterraSocialBar); the component itself gates on the route
 *      (see isMonetagPopunderPath): Reels list + individual reel
 *      detail + Blog list + Blog article. Creation flows never fire
 *      (/reels/camera, /reels/new — same rule as /messages/settings
 *      in the Adsterra trigger). Signed-in users only (active =
 *      !!user), same as every Adsterra Popunder mount.
 *   4. FIRST GENUINE INTERACTION ONLY — one-time `pointerdown`
 *      listener (capture, once: true), removed on unmount.
 *
 * The tag code below is the EXACT code from the Monetag panel
 * (zone 12445553, "Get tag", verified Dec 8 ~12:53 PKT). It is
 * reproduced as first-party DOM code instead of pasted as an inline
 * <script>: the site's CSP blocks inline scripts, and scripts set
 * via innerHTML never execute — so the component creates the element,
 * sets dataset.zone + src, and appends it to document.body, which is
 * exactly what the panel snippet does. While MONETAG_TAG_SNIPPET is
 * empty, this component is a no-op — emptying it is the kill switch.
 *
 * CSP: the tag host https://al5sm.com MUST be in script-src (else the
 * browser blocks tag.min.js and nothing fires), img-src and
 * connect-src (the tag fetches its config and fires tracking pixels
 * from its own host) — see src/middleware.ts. NOT in frame-src: the
 * popunder opens a new window (window.open navigation), not an
 * iframe — same documented reason as arwf.org in middleware.ts.
 */

/** Monetag zone ID for the frianzo.online OnClick (Popunder) zone. */
export const MONETAG_ZONE_ID = '12445553';

/** Monetag tag host — the panel snippet loads tag.min.js from here. */
export const MONETAG_TAG_SRC = 'https://al5sm.com/tag.min.js';

/**
 * The panel snippet, verbatim (zone 12445553, obtained Dec 8 ~12:53
 * PKT). Kept as the kill switch: empty this string and the component
 * never injects. The component does NOT execute this string — it
 * reproduces its behaviour in injectMonetagTag() (see header).
 */
export const MONETAG_TAG_SNIPPET =
  `<script>(function(s){s.dataset.zone='12445553',s.src='https://al5sm.com/tag.min.js'})([document.documentElement,document.body].filter(Boolean).pop().appendChild(document.createElement('script')))</script>`;

/** localStorage key prefix — one Monetag tag load per user per PK day, max. */
export const MONETAG_POPUNDER_DAY_KEY_PREFIX =
  'frianzo_monetag_popunder_day:';

/** The once-per-day key for today (PK calendar date). */
export function monetagPopunderDayKey(date: Date = new Date()): string {
  return `${MONETAG_POPUNDER_DAY_KEY_PREFIX}${pkDate(date)}`;
}

/**
 * Pure firing decision, exported so the guard matrix is unit-testable
 * without a browser.
 */
export function shouldFireMonetag(args: {
  checked: boolean;
  active: boolean;
  dayAlreadyUsed: boolean;
}): boolean {
  return args.checked && args.active && !args.dayAlreadyUsed;
}

/**
 * True when today's once-per-day cap is already used. Fail CLOSED:
 * a storage error reads as "used", so a user with storage unavailable
 * never gets a popunder at all (never two).
 */
export function monetagDayUsed(date: Date = new Date()): boolean {
  try {
    return window.localStorage.getItem(monetagPopunderDayKey(date)) === '1';
  } catch {
    return true;
  }
}

/** Module-level Set — first line of defence against two
 * simultaneously-mounted triggers injecting on the same first
 * pointerdown (both listeners fire for the same event; the first
 * claims the day key synchronously in localStorage, and this Set
 * stops the second before it even reads storage). */
const injectedDayKeys = new Set<string>();

/**
 * Reproduce the panel snippet's behaviour as first-party DOM code:
 * create a <script>, set dataset.zone + src, append to document.body
 * (documentElement if body does not exist yet — the snippet appends
 * to the last truthy of [documentElement, body]). The browser then
 * fetches tag.min.js from al5sm.com (allowed by script-src in
 * src/middleware.ts); the tag registers its own click listeners and
 * opens the popunder on a later tap.
 */
export function injectMonetagTag(): void {
  const s = document.createElement('script');
  s.dataset.zone = MONETAG_ZONE_ID;
  s.src = MONETAG_TAG_SRC;
  const parent = document.body ?? document.documentElement;
  parent.appendChild(s);
}

/**
 * Claim today's once-per-day cap and inject the tag, synchronously
 * inside the user's first pointerdown handler. Returns true when the
 * tag was injected. Fail CLOSED: any storage failure means no
 * injection.
 */
export function fireMonetagForToday(): boolean {
  const key = monetagPopunderDayKey();
  if (injectedDayKeys.has(key)) return false;
  try {
    if (window.localStorage.getItem(key) === '1') return false;
  } catch {
    return false;
  }
  injectedDayKeys.add(key);
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    injectedDayKeys.delete(key);
    return false;
  }
  injectMonetagTag();
  return true;
}

/**
 * Pure route predicate, exported so it is unit-testable without a
 * browser. Active ONLY where Adsterra Popunder does NOT trigger:
 *   - Reels list (/reels) and individual reel detail (/reel/[id] —
 *     singular; reel detail does NOT live under /reels/[id]).
 *   - Blog list (/blog) and Blog article (/blog/[slug]).
 * Never on creation flows (/reels/camera, /reels/new — same rule as
 * /messages/settings in the Adsterra trigger) and never on /strike
 * or /boost (SmartLink owns those taps).
 */
export function isMonetagPopunderPath(pathname: string | null): boolean {
  if (pathname === null) return false;
  if (pathname === '/blog' || pathname.startsWith('/blog/')) return true;
  if (pathname === '/reel' || pathname.startsWith('/reel/')) return true;
  if (pathname === '/reels' || pathname.startsWith('/reels/')) {
    if (
      pathname === '/reels/camera' ||
      pathname.startsWith('/reels/camera/') ||
      pathname === '/reels/new' ||
      pathname.startsWith('/reels/new/')
    ) {
      return false;
    }
    return true;
  }
  return false;
}

/**
 * Mount ONCE in src/app/layout.tsx (it survives navigation between
 * Reels / reel detail / Blog pages, and the once-per-day cap stops
 * any re-fire). Renders nothing. Arms a one-time first-pointerdown
 * listener when every guard in the header passes, and injects the
 * Monetag tag at most once per user per PK day. Signed-in users
 * only, Reels + Blog pages only. A page the user never touches never
 * fires; a tap on the Claim or Boost button never fires (the
 * SmartLink owns those taps — and this component never mounts there
 * anyway).
 */
export function MonetagPopunderTrigger() {
  const pathname = usePathname();
  const { checked } = useInFrianzoAppChecked();
  const { user } = useAuth();
  const active = !!user && isMonetagPopunderPath(pathname);

  useEffect(() => {
    if (!MONETAG_TAG_SNIPPET.trim()) return;
    if (
      !shouldFireMonetag({
        checked,
        active,
        dayAlreadyUsed: monetagDayUsed(),
      })
    )
      return;
    // First genuine pointer interaction only: the handler injects
    // synchronously (so the tag loads in this gesture's context) and
    // the once-per-day cap inside fireMonetagForToday stops every
    // later interaction that day from injecting again.
    const onFirstInteraction = () => {
      fireMonetagForToday();
    };
    window.addEventListener('pointerdown', onFirstInteraction, {
      capture: true,
      once: true,
    });
    return () =>
      window.removeEventListener('pointerdown', onFirstInteraction, {
        capture: true,
      });
  }, [checked, active]);

  return null;
}
