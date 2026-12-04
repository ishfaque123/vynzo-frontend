'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { ADSTERRA_SNIPPETS } from '@/lib/adsterraSnippets';
import { useInFrianzoAppChecked } from '@/lib/useInFrianzoApp';
import { useAuth } from '@/lib/auth/useAuth';

/**
 * Adsterra Popunder trigger — Popunder_1, placement 32631302
 * (Mainstream, Active, site frianzo.online). Owner order 2026-12-03
 * 14:40 ("Abhai lga oo"): Popunder, WEBSITE-ONLY.
 *
 * TEMPORARILY REMOVED 2026-12-04 (owner order): the Popunder fired on
 * every button click, so all three mounts (own profile, Notifications,
 * Messages) were removed. This component and the snippet are kept
 * intact — re-add by restoring the three mounts.
 *
 * Guards (all three must pass before the unit script loads):
 *   1. WEBSITE-ONLY — the Frianzo app is a pure WebView wrapper loading
 *      https://frianzo.online, so website code runs inside the app too.
 *      The app injects `window.FrianzoNative` into every page
 *      (see src/lib/useInFrianzoApp.ts); the popunder NEVER loads while
 *      that bridge is present. The check must RESOLVE first
 *      (checked === true) — before it resolves, nothing fires, so the
 *      popunder can never leak into the app on a slow first paint.
 *      This is the same fail-closed direction as AdUnit.tsx ("assume
 *      app until checked, so no ad flashes").
 *   2. ONCE PER SESSION — the Adsterra panel exposes NO frequency
 *      setting for this unit, so this guard is the only frequency
 *      control: the unit script is injected at most once per tab
 *      session (sessionStorage key below, claimed BEFORE injecting so
 *      a slow or failed load can never re-fire on the next navigation).
 *      Note: the guard limits SCRIPT LOADS. Whether the pop itself
 *      opens on load or on the first tap is Adsterra's behaviour
 *      (browsers block window.open without a user gesture).
 *   3. TRIGGER PAGES ONLY — mount this component on a trigger page
 *      with active=true when that page should pop:
 *        - own profile page only: active={isMe} in ProfileClient
 *          (the bottom-nav Profile button opens /u/<own username>);
 *          other users' profiles never fire.
 *        - Notifications page: active={!!user}.
 *        - Messages section: AdsterraPopunderMessagesTrigger below
 *          (inbox, threads, /new, /requests — never /messages/settings).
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
 * both for THIS unit only (website-only, trigger pages above). Do not
 * extend it to other pages or formats without a fresh explicit order.
 */

/** sessionStorage key — one popunder script load per tab session, max. */
export const POPUNDER_SESSION_KEY = 'frianzo_popunder_fired';

/**
 * Pure firing decision, exported so the guard matrix is unit-testable
 * without a browser (see the staging checks in REPORT.md).
 */
export function shouldFirePopunder(args: {
  checked: boolean;
  inApp: boolean;
  active: boolean;
  sessionFired: boolean;
}): boolean {
  return args.checked && !args.inApp && args.active && !args.sessionFired;
}

/** Inject a snippet's external <script> tags into <head>. Exported
 * for firePopunderOnTap (src/lib/popunderOnTap.ts) — the tap-triggered
 * Popunder reuses this exact injection, so the script loads the same
 * way it did for the page-mounted trigger. */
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
 * Mount on a trigger page. Renders nothing. Loads the Popunder unit
 * script at most once per tab session, and only when every guard in
 * the header passes. The effect re-runs whenever `active` flips (e.g.
 * the profile finishes loading and isMe becomes true), so a page that
 * mounts before auth resolves still fires once it qualifies.
 */
export function AdsterraPopunderTrigger({ active }: { active: boolean }) {
  const { checked, inApp } = useInFrianzoAppChecked();
  const firedRef = useRef(false);

  useEffect(() => {
    if (firedRef.current) return;
    const snippet = ADSTERRA_SNIPPETS.popunder;
    if (!snippet.trim()) return;
    // Fail CLOSED on storage errors (ChatGPT review 2026-12-03): if the
    // session key cannot be read OR claimed, never inject — otherwise a
    // user with storage unavailable could get multiple popunders.
    let sessionFired: boolean;
    try {
      sessionFired =
        window.sessionStorage.getItem(POPUNDER_SESSION_KEY) === '1';
    } catch {
      return;
    }
    if (!shouldFirePopunder({ checked, inApp, active, sessionFired }))
      return;
    try {
      window.sessionStorage.setItem(POPUNDER_SESSION_KEY, '1');
    } catch {
      return;
    }
    // Session slot claimed — a slow or failed load can never re-fire.
    firedRef.current = true;
    injectSnippetIntoHead(snippet);
  }, [checked, inApp, active]);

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
 * and the session guard stops any re-fire). Active on the inbox, a
 * thread, /new and /requests — never on /messages/settings, keeping
 * the no-ads-in-settings rule intact.
 */
export function AdsterraPopunderMessagesTrigger() {
  const pathname = usePathname();
  const { user } = useAuth();
  const active = !!user && isMessagesPopunderPath(pathname);
  return <AdsterraPopunderTrigger active={active} />;
}
