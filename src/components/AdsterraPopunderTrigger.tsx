'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { ADSTERRA_SNIPPETS } from '@/lib/adsterraSnippets';
import { useInFrianzoAppChecked } from '@/lib/useInFrianzoApp';
import { useAuth } from '@/lib/auth/useAuth';

/**
 * Adsterra Popunder trigger — Popunder_1, placement 32631302
 * (Mainstream, Active, site frianzo.online). Owner order 2026-12-03
 * 14:40 ("Abhai lga oo"): Popunder, WEBSITE-ONLY — extended into the
 * Frianzo app WebView by owner order 2026-12-07 22:08 PKT ("Fix kroo
 * os rok koo khatam kroo", remove the block).
 *
 * RE-ENABLED 2026-12-07 (owner order Dec 7 21:42 PKT: "No issue lga
 * doo, jab tak payments profiles wala issue fix nahi hota tab tak
 * popunder lga kar rakhna hai") — install the Popunder and keep it
 * until the Google payments-profile issue (Play Console Case
 * 4-7024000042535) is fixed. The Dec 4 firing bug is fixed by the
 * gating below; since owner order 2026-12-08 ~22:57 PKT there is ONE
 * mount (AdsterraPopunderLayoutTrigger in src/app/layout.tsx) instead
 * of the three per-page mounts from Dec 3 (own profile,
 * Notifications, Messages).
 *
 * THE DEC 4 BUG (commit 528ce88b removed the mounts): the old trigger
 * injected the unit script ON MOUNT, and Adsterra's script then opened
 * a pop on the first click after every injection — and the trigger
 * re-mounted on every navigation, so the pop fired on EVERY button
 * click. This version NEVER injects on mount. It waits for the user's
 * FIRST genuine pointer interaction (one-time `pointerdown` listener)
 * and injects synchronously inside that handler, so the pop can open
 * on that one gesture — and the once-per-day cap (guard 2) means no
 * later interaction that day can inject again, whatever page the user
 * is on.
 *
 * Guards (all must pass before the unit script loads):
 *   1. CHECK MUST RESOLVE FIRST — the in-app check
 *      (src/lib/useInFrianzoApp.ts) must resolve (checked === true)
 *      before anything fires, so nothing fires on a slow first paint
 *      or during SSR. The WEBSITE-ONLY guard is GONE: owner order
 *      2026-12-07 22:08 PKT ("Fix kroo os rok koo khatam kroo") removed
 *      the `!inApp` requirement, so the popunder now fires inside the
 *      Frianzo app WebView too (the app is a pure WebView wrapper
 *      loading https://frianzo.online, and the app injects
 *      `window.FrianzoNative` into every page). Same once-per-day cap
 *      and same first-pointerdown gating apply in the app. Two honest
 *      caveats, both from the Dec 7 in-app investigation: in the app
 *      there is no background tab, so the pop opens Chrome in the
 *      FOREGROUND and yanks the user out of the app; and the WebView
 *      navigation chain (window.open degrading to a top-level
 *      navigation → handleUrl → Chrome) is unproven until the owner's
 *      live tap test passes. Adsterra serving is not guaranteed
 *      either (14 impressions in 14 days, ticket #162555770 open).
 *   2. ONCE PER USER PER PAKISTAN CALENDAR DAY — the Adsterra panel
 *      exposes NO frequency setting for this unit, so this guard is the
 *      only frequency control: the unit script is injected at most once
 *      per user per PK calendar day (localStorage key below, claimed
 *      BEFORE injecting so a slow or failed load can never re-fire).
 *      localStorage (not sessionStorage) is deliberate: the cap must
 *      survive tab sessions, or a user opening a second tab would get
 *      a second pop the same day. Fail CLOSED on storage errors: if
 *      the day key cannot be read OR claimed, never inject — otherwise
 *      a user with storage unavailable could get multiple popunders.
 *      Adsterra's own frequency-cap cookie is a second layer, not the
 *      control this file relies on.
 *   3. TRIGGER PAGES — owner order 2026-12-23: Popunder removed
 *      from the Feed and kept on the Daily Claim section (/strike,
 *      already a trigger page since Dec 8). Since owner order
 *      2026-12-08 ~22:57 PKT
 *      ("Feed, Notifications, Messages, Reels, Profile — everywhere")
 *      plus owner order ~23:03 PKT (SmartLink removed; Popunder on
 *      the Claim and Boost pages too), ONE layout-level mount
 *      (AdsterraPopunderLayoutTrigger below, mounted in
 *      src/app/layout.tsx) gates on the route itself
 *      (isAdsterraPopunderPath): any profile (/u/* — ALL
 *      profiles now, not only the viewer's own; the old per-page
 *      mount fired only on the own profile, active={isMe}), Reels
 *      list + reel detail (/reels, /reel/*), Blog list + article
 *      (/blog, /blog/*), Notifications (/notifications), the
 *      Messages section (inbox, threads, /new, /requests — never
 *      /messages/settings), the Daily Claim section (/strike) and the
 *      Boost page (/boost, /boost/* — Coins-only since Dec 5 2026,
 *      no payment step exists on this page, so the whole page is a
 *      trigger page). The four old per-page mounts (HomeClient
 *      Feed, own-profile, Notifications, Messages layout) were
 *      REMOVED with this change — one trigger for the whole site, so
 *      exactly one popunder can ever fire per day. Never on creation
 *      flows (/reels/camera, /reels/new), and never on /login,
 *      /search, /settings*, /admin*, /compose, /profile-setup
 *      or /s/*. Signed-in users only.
 *   4. FIRST GENUINE INTERACTION ONLY — the script is injected
 *      synchronously inside the FIRST `pointerdown` handler (mouse,
 *      touch or pen), never on mount and never on a later interaction.
 *      The listener is one-time (`once: true`) and is removed on
 *      unmount, so a page the user never touches never fires.
 *
 * SMARTLINK REMOVED 2026-12-08 (owner order ~23:03 PKT): the Adsterra
 * SmartLink (Smartlink_1, 32628651) is gone from the Daily Claim and
 * Boost taps — its two call sites (StrikePage handleClaim, Boost
 * handleSubmit) and src/lib/smartLinkOnTap.ts were DELETED with this
 * change, and the Popunder now covers those pages instead (see guard
 * 3: /strike and /boost are trigger pages). One tap can never open
 * two ads now, because there is only one ad left on those taps. The
 * Claim/Boost tap itself is untouched: the Popunder injects inside
 * the first pointerdown without preventDefault or stopPropagation,
 * so the button's click handler — and the claim/boost API call —
 * always runs.
 *
 * The snippet lives in ADSTERRA_SNIPPETS.popunder (pasted verbatim
 * from the panel). While that constant is empty, this component is a
 * no-op — emptying it is the kill switch. Adsterra's instruction is to
 * paste the code before </head>; the script is injected into
 * document.head here, which is the closest equivalent for a client
 * component. Injection reuses AdsterraSlot's technique (scripts set via
 * innerHTML never execute, so each external script is cloned into a
 * fresh element); inline scripts are skipped because the site's CSP
 * blocks them.
 *
 * Placement-policy note: src/components/Adsterra.tsx says never to put
 * ads on chat/DM screens and src/lib/adsterraSnippets.ts used to say
 * "do NOT add popunders". The owner's 2026-12-03 14:40 order reverses
 * both for THIS unit only (website-only at first, trigger pages above);
 * his 2026-12-07 22:08 PKT order ("Fix kroo os rok koo khatam kroo")
 * extends it into the Frianzo app WebView too; his 2026-12-08 ~22:57
 * PKT order extends it to every signed-in content page (Feed,
 * Notifications, Messages, Reels, Profile, Blog). Do not extend it
 * further (or to other formats) without a fresh explicit order.
 */

/** localStorage key prefix — one popunder script load per user per PK day, max. */
export const POPUNDER_DAY_KEY_PREFIX = 'frianzo_popunder_day:';

/** 'YYYY-MM-DD' in Asia/Karachi — one key per user per day, so a
 * popunder today and a popunder tomorrow are different days. */
export function pkDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** The once-per-day key for today (PK calendar date). */
export function popunderDayKey(date: Date = new Date()): string {
  return `${POPUNDER_DAY_KEY_PREFIX}${pkDate(date)}`;
}

/**
 * Pure firing decision, exported so the guard matrix is unit-testable
 * without a browser (see the staging checks in REPORT.md).
 */
export function shouldFirePopunder(args: {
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
export function popunderDayUsed(date: Date = new Date()): boolean {
  try {
    return window.localStorage.getItem(popunderDayKey(date)) === '1';
  } catch {
    return true;
  }
}

/** Module-level Set — first line of defence against two
 * simultaneously-mounted triggers injecting on the same first
 * pointerdown (both listeners fire for the same event; the first
 * claims the day key synchronously in localStorage, and this Set
 * stops the second before it even reads storage). */
function popunderCookieUsed(date: Date = new Date()): boolean {
  try {
    const name = `frianzo_popunder_${pkDate(date)}=1`;
    return document.cookie.split(';').some((c) => c.trim() === name);
  } catch {
    return true;
  }
}

function claimPopunderCookie(date: Date = new Date()): void {
  try {
    document.cookie = `frianzo_popunder_${pkDate(date)}=1; path=/; max-age=172800; SameSite=Lax`;
  } catch {
    // localStorage claim already succeeded; cookie is a second layer.
  }
}

const injectedDayKeys = new Set<string>();

/**
 * Claim today's once-per-day cap and inject the snippet, synchronously
 * inside the user's first pointerdown handler (so the pop can open on
 * that gesture). Returns true when the script was injected.
 * Fail CLOSED: any storage failure means no injection.
 */
export function firePopunderForToday(snippet: string): boolean {
  const key = popunderDayKey();
  if (injectedDayKeys.has(key)) return false;
  try {
    if (window.localStorage.getItem(key) === '1') return false;
  } catch {
    return false;
  }
  if (popunderCookieUsed()) return false;
  injectedDayKeys.add(key);
  try {
    window.localStorage.setItem(key, '1');
    claimPopunderCookie();
  } catch {
    injectedDayKeys.delete(key);
    return false;
  }
  injectSnippetIntoHead(snippet);
  return true;
}

/** Inject a snippet's external <script> tags into <head>. Injection
 * reuses AdsterraSlot's technique (scripts set via innerHTML never
 * execute, so each external script is cloned into a fresh element). */
export function injectSnippetIntoHead(snippet: string): void {
  const holder = document.createElement('div');
  holder.innerHTML = snippet;
  holder.querySelectorAll('script').forEach((old) => {
    if (!old.getAttribute('src')) return;
    const fresh = document.createElement('script');
    Array.from(old.attributes).forEach((attr) =>
      fresh.setAttribute(attr.name, attr.value),
    );
    fresh.textContent = old.textContent;
    document.head.appendChild(fresh);
  });
}

/**
 * Mount on a trigger page. Renders nothing. Arms a one-time
 * first-pointerdown listener when every guard in the header passes,
 * and injects the Popunder unit script at most once per user per PK
 * day. The listener is attached only after the in-app check resolves
 * (fail closed), and is removed on unmount. A page the user never
 * touches never fires; a tap on the Claim or Boost button never fires
 * (the SmartLink owns those taps — see header).
 */
export function AdsterraPopunderTrigger({ active }: { active: boolean }) {
  const { checked } = useInFrianzoAppChecked();

  useEffect(() => {
    const snippet = ADSTERRA_SNIPPETS.popunder;
    if (!snippet.trim()) return;
    if (
      !shouldFirePopunder({
        checked,
        active,
        dayAlreadyUsed: popunderDayUsed(),
      })
    )
      return;
    // First genuine pointer interaction only: the handler injects
    // synchronously (so the pop can open on this gesture) and the
    // once-per-day cap inside firePopunderForToday stops every later
    // interaction that day from injecting again.
    // 2026-12-29 owner order: Popunder only on the Daily Strike
    // Claim button tap, once per day. Any other tap on the page
    // must never inject the script, so it cannot open on later
    // clicks in the session either.
    const onClaimTap = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest?.('[data-strike-claim="1"]')) return;
      if (firePopunderForToday(snippet)) {
        window.removeEventListener('pointerdown', onClaimTap, {
          capture: true,
        });
      }
    };
    window.addEventListener('pointerdown', onClaimTap, { capture: true });
    return () =>
      window.removeEventListener('pointerdown', onClaimTap, {
        capture: true,
      });
  }, [checked, active]);

  return null;
}

/**
 * Pure route predicate for the Messages section, exported so it is
 * unit-testable without a browser. Active on the inbox, a thread, /new
 * and /requests — never on /messages/settings, keeping the
 * no-ads-in-settings rule intact.
 */
export function isMessagesPopunderPath(pathname: string | null): boolean {
  return (
    pathname !== null &&
    (pathname === '/messages' ||
      (pathname.startsWith('/messages/') &&
        !pathname.startsWith('/messages/settings')))
  );
}

/**
 * Messages-section variant. Mount ONCE in src/app/messages/layout.tsx
 * (it survives navigation between inbox / threads / new / requests,
 * and the once-per-day cap stops any re-fire). Active on the inbox, a
 * thread, /new and /requests — never on /messages/settings, keeping
 * the no-ads-in-settings rule intact.
 *
 * REMOVED 2026-12-08 (owner order ~22:57 PKT: Popunder everywhere) —
 * replaced by the layout-level AdsterraPopunderLayoutTrigger below.
 * isMessagesPopunderPath is KEPT: the new route predicate reuses it.
 */

/**
 * Pure route predicate for the layout-level trigger, exported so it is
 * unit-testable without a browser. Active on every signed-in content
 * page (owner order 2026-12-08 ~22:57 PKT: Popunder everywhere;
 * owner order 2026-12-23: removed from the Feed, kept on the
 * Daily Claim section):
 *   - any profile (/u/* — ALL profiles, not only the viewer's own)
 *   - Reels list (/reels) and individual reel detail (/reel/[id])
 *   - Blog list (/blog) and Blog article (/blog/[slug])
 *   - Notifications (/notifications)
 *   - Messages section (inbox, threads, /new, /requests — never
 *     /messages/settings, via isMessagesPopunderPath)
 *   - Daily Claim section (/strike) and Boost page (/boost, /boost/*)
 *     — SmartLink removed Dec 8 ~23:03 PKT, Popunder covers them now.
 *     /boost is Coins-only (no payment step), so the whole page fires.
 * Never on the Feed (/), creation flows (/reels/camera,
 * /reels/new), and never on /login, /search, /settings*, /admin*,
 * /compose, /profile-setup
 * or /s/* — the predicate is an allow-list, so anything not listed
 * above is excluded automatically.
 */
/** Blog index + article pages — public pages where most traffic is
 * guests (search/Facebook). Owner order 2026-12-14: Popunder and
 * Interstitial must also run for guests on these pages, where the
 * 9k+ views land. Everywhere else stays signed-in only. */
export function isAdsterraBlogPath(pathname: string | null): boolean {
  return pathname === '/blog' || (pathname?.startsWith('/blog/') ?? false);
}

export function isAdsterraPopunderPath(pathname: string | null): boolean {
  // Owner order 2026-12-29: Popunder only on the Daily Strike page.
  // Removed from Profile, Notifications, Reels, Blog, Messages and Boost.
  return pathname === '/strike' || (pathname?.startsWith('/strike/') ?? false);
}

/**
 * Layout-level variant. Mount ONCE in src/app/layout.tsx (it survives
 * navigation between Profile / Reels / Blog / Notifications /
 * Messages / Daily Claim pages, and the once-per-day cap stops
 * any re-fire). The Feed (/) is not a trigger page.
 * Signed-in users only; renders nothing. Replaces the four per-page
 * mounts (HomeClient Feed, own-profile, Notifications, Messages
 * layout) — one trigger for the whole site, so exactly one popunder
 * can ever fire per day.
 */
export function AdsterraPopunderLayoutTrigger() {
  const pathname = usePathname();
  const { checked } = useInFrianzoAppChecked();
  const { user } = useAuth();
  const active =
    isAdsterraPopunderPath(pathname) && (!!user || isAdsterraBlogPath(pathname));
  return <AdsterraPopunderTrigger active={active} />;
}
