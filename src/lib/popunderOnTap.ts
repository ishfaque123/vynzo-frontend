// Popunder fired ONCE on a specific user tap — owner order Dec 5
// 2026 (00:18 PKT): "Jesi hai Boost or click krrrei ga fr wahi
// popunder Wala ad fr jab Daily Claim krrrai ga Strike waha pr ba
// Smart Popunder ka click." The SAME Popunder ad (Popunder_1,
// placement 32631302, script afders.org/1/cc1ca04a160e82ce3416490d9b8bfd24)
// shows ONCE on the Boost click (the tap that spends 200 Coins for a
// 1-hour Boost) AND ONCE on the Daily Claim tap (the tap that collects
// the day's Coins on /strike).
//
// WHY THIS EXISTS: the Popunder was REMOVED from the live site on
// Dec 4 (commit 528ce88b) because it fired on EVERY button click.
// This helper is the fix for that bug — it fires ONLY on the two taps
// the owner named, and NEVER on a generic click handler. Do NOT wire
// it to a page-level click, a button wrapper, or any other tap: the
// only two call sites are the Boost submit handler
// (src/app/boost/page.tsx) and the Claim handler
// (src/app/strike/StrikePage.tsx). Each call site has a comment
// naming the owner order.
//
// HOW IT WORKS: the Adsterra script is injected synchronously inside
// the tap handler, BEFORE the API call. The script needs a user
// gesture to open a pop (browsers block window.open without one), so
// injecting inside the handler is what makes the pop possible at all.
// Whether the pop opens on this exact tap or on the immediately
// following interaction is the script's own behaviour — the transient
// activation from the tap is still valid when the script executes if
// it loads fast, otherwise the next click opens it. Adsterra's own
// 2-hour frequency-cap cookie further limits it (one pop per 2 hours
// per user, set by Adsterra, not by us).
//
// GUARDS (all must pass, fail CLOSED — if any check fails, nothing
// fires and the tap still does its real work, the Boost or the Claim):
//   1. WEBSITE-ONLY — the Frianzo app is a pure WebView wrapper, so
//      website code runs inside the app too. The app injects
//      `window.FrianzoNative` into every page; the popunder NEVER
//      loads while that bridge is present. The caller passes
//      `inApp` (already resolved by useInFrianzoAppChecked — the
//      Boost page is app-gated and the Strike page checks the same
//      bridge, so the value is known at tap time, never "loading").
//      This guard is NEVER relaxed: a popunder inside the app is an
//      AdMob/AdSense review risk, and the owner was warned.
//   2. ONCE PER TAP EVENT — a per-event key (event + content id +
//      PK calendar date) is claimed in a module-level Set AND in
//      sessionStorage BEFORE injecting, so a double-tap, a React
//      StrictMode double-invoke, or a re-render can never inject
//      twice for the same tap. The key is per EVENT, not per session:
//      the old session-wide key (frianzo_popunder_fired) is NOT used
//      here — the owner wants a pop on the Boost click AND on the
//      Claim tap, which are two different events, possibly in the
//      same session. Fail CLOSED on storage errors: if the key cannot
//      be read or claimed, never inject (a user with storage
//      unavailable gets no popunder at all, never two).
//   3. SNIPPET PRESENT — while ADSTERRA_SNIPPETS.popunder is empty,
//      this is a no-op (emptying it is the kill switch, same as the
//      page-mounted trigger).
//
// RETURNS true when the script was injected, false otherwise (guard
// failed, snippet empty, or this tap event already fired). Callers
// ignore the return value — the Boost/Claim proceeds either way.

import { ADSTERRA_SNIPPETS } from '@/lib/adsterraSnippets';
import { injectSnippetIntoHead } from '@/components/AdsterraPopunderTrigger';

/** sessionStorage key prefix for claimed tap events. */
export const POPUNDER_TAP_KEY_PREFIX = 'frianzo_popunder_tap:';

/** 'YYYY-MM-DD' in Asia/Karachi — one key per tap event per day, so a
 * Boost today and a Boost tomorrow are different events. */
export function pkDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Tap events that may fire the Popunder (owner order Dec 5 00:18).
 * 'claim' = Daily Claim on /strike. 'boost' = the Boost submit on
 * /boost (the tap that spends 200 Coins for a 1-hour Boost). */
export type PopunderTapEvent =
  | { kind: 'claim' }
  | { kind: 'boost'; contentType: 'post' | 'reel'; contentId: string };

/** The per-event key for a tap (module-level + sessionStorage). */
export function popunderTapKey(event: PopunderTapEvent): string {
  if (event.kind === 'claim') return `${POPUNDER_TAP_KEY_PREFIX}claim:${pkDate()}`;
  return `${POPUNDER_TAP_KEY_PREFIX}boost:${event.contentType}:${event.contentId}:${pkDate()}`;
}

/** Module-level Set — the first line of defence against a double
 * inject for the same tap event (a double-tap, a StrictMode
 * double-invoke, or a re-render). sessionStorage is the second line
 * (survives a navigation between the tap and the injection). */
const firedTapEvents = new Set<string>();

/**
 * Fire the Popunder ONCE for one tap event. Call synchronously inside
 * the tap handler, BEFORE the API call, so the browser still counts
 * the injection as part of the user's gesture.
 *
 * @param event — which tap fired ('claim' or 'boost' + content id).
 * @param inApp — true when running inside the Frianzo app WebView
 *   (window.FrianzoNative present). The popunder NEVER fires in-app.
 * @returns true when the script was injected, false otherwise.
 */
export function firePopunderOnTap(event: PopunderTapEvent, inApp: boolean): boolean {
  // Guard 1: WEBSITE-ONLY. Never in the app (see header).
  if (inApp) return false;
  // Guard 3: snippet present (kill switch).
  const snippet = ADSTERRA_SNIPPETS.popunder;
  if (!snippet.trim()) return false;

  const key = popunderTapKey(event);
  // Guard 2a: this tap event already fired (in-memory).
  if (firedTapEvents.has(key)) return false;
  // Guard 2b: this tap event already fired (sessionStorage — survives
  // a navigation). Fail CLOSED on storage errors.
  try {
    if (window.sessionStorage.getItem(key) === '1') return false;
  } catch {
    return false;
  }
  // Claim the key BEFORE injecting, so a slow or failed load can never
  // re-fire for the same tap event.
  firedTapEvents.add(key);
  try {
    window.sessionStorage.setItem(key, '1');
  } catch {
    firedTapEvents.delete(key);
    return false;
  }
  injectSnippetIntoHead(snippet);
  return true;
}
