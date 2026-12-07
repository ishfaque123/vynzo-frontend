// SmartLink opened ONCE on a specific user tap — owner order Dec 7
// 2026 (11:06 PKT): "Claim aur Boost dono par" — when the user taps
// Daily Claim OR Boost, the Adsterra SmartLink opens. This replaces
// the Popunder on those taps in practice, because the Popunder itself
// does NOT serve (Adsterra-side issue, ticket #162555770, Popunder_1
// 32631302 / Social Bar 31872374 not serving since Dec 4).
//
// WHY THIS EXISTS: the Popunder trigger (src/lib/popunderOnTap.ts)
// is still wired to the same two taps, but the Popunder ad never
// opens — Adsterra is not serving it. The owner ordered the SmartLink
// instead: a direct link that opens in a new tab on the tap.
//
// THE LINK: Adsterra Smartlink_1, placement 32628651, status Active.
// URL verified from the Adsterra panel export (Dec 7 2026 10:57 PKT,
// "Codes to update" showed nothing else to update):
//   https://asiafilm.org/4/a8bb605765414c1b1603ce4ed713498b
// The panel shows no embed-code block for a Smartlink — the URL
// above IS the code. If Adsterra ever rotates the link, update
// SMARTLINK_URL here (and only here).
//
// HOW IT WORKS: window.open runs synchronously inside the tap
// handler, BEFORE the API call, so the browser still counts the open
// as part of the user's gesture (a window.open outside a gesture is
// blocked). The open uses '_blank' with noopener + noreferrer.
//
// GUARDS (all must pass, fail CLOSED — if any check fails, nothing
// opens and the tap still does its real work, the Boost or the Claim):
//   1. WEBSITE-ONLY — the Frianzo app is a pure WebView wrapper, so
//      website code runs inside the app too. The app injects
//      `window.FrianzoNative` into every page; the SmartLink NEVER
//      opens while that bridge is present. The caller passes
//      `inApp` (already resolved by useInFrianzoAppChecked — the
//      Boost page is app-gated and the Strike page checks the same
//      bridge, so the value is known at tap time, never "loading").
//      This guard is NEVER relaxed: an ad link inside the app is an
//      AdMob/AdSense review risk, and the owner was warned.
//      NOTE: /boost is app-gated (a normal browser is redirected
//      home), so inApp is ALWAYS true on the Boost tap — the
//      SmartLink call there is wired but can never fire while the
//      page stays app-gated. Only the Claim tap can open it in
//      practice. Relaxing the guard for Boost needs a separate
//      explicit owner decision (see REPORT.md).
//   2. ONCE PER TAP EVENT — a per-event key (event + content id +
//      PK calendar date) is claimed in a module-level Set AND in
//      sessionStorage BEFORE opening, so a double-tap, a React
//      StrictMode double-invoke, or a re-render can never open twice
//      for the same tap. The key is per EVENT, not per session: the
//      owner wants a SmartLink on the Boost click AND on the Claim
//      tap, which are two different events, possibly in the same
//      session. Fail CLOSED on storage errors: if the key cannot be
//      read or claimed, never open (a user with storage unavailable
//      gets no SmartLink at all, never two).
//
// ONE DELIBERATE DIFFERENCE from popunderOnTap: if window.open
// returns null (blocked, or a WebView with no popup support), the
// claim is RELEASED, so a later tap that day may retry. A blocked
// open did nothing, so releasing is safe — the synchronous Set check
// still prevents two opens inside one tap. popunderOnTap never
// releases because an injected script cannot be un-injected.
//
// RETURNS true when the link was opened, false otherwise (guard
// failed, blocked, or this tap event already opened). Callers
// ignore the return value — the Boost/Claim proceeds either way.

/** Adsterra SmartLink URL — Smartlink_1, placement 32628651 (see header). */
export const SMARTLINK_URL = 'https://asiafilm.org/4/a8bb605765414c1b1603ce4ed713498b';

/** sessionStorage key prefix for claimed tap events. */
export const SMARTLINK_TAP_KEY_PREFIX = 'frianzo_smartlink_tap:';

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

/** Tap events that may open the SmartLink (owner order Dec 7 11:06).
 * 'claim' = Daily Claim on /strike. 'boost' = the Boost submit on
 * /boost (the tap that spends 200 Coins for a 1-hour Boost). */
export type SmartLinkTapEvent =
  | { kind: 'claim' }
  | { kind: 'boost'; contentType: 'post' | 'reel'; contentId: string };

/** The per-event key for a tap (module-level + sessionStorage). */
export function smartLinkTapKey(event: SmartLinkTapEvent): string {
  if (event.kind === 'claim') return `${SMARTLINK_TAP_KEY_PREFIX}claim:${pkDate()}`;
  return `${SMARTLINK_TAP_KEY_PREFIX}boost:${event.contentType}:${event.contentId}:${pkDate()}`;
}

/** Module-level Set — the first line of defence against a double
 * open for the same tap event (a double-tap, a StrictMode
 * double-invoke, or a re-render). sessionStorage is the second line
 * (survives a navigation between the tap and the open). */
const openedTapEvents = new Set<string>();

function releaseClaim(key: string): void {
  openedTapEvents.delete(key);
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore — the in-memory release is what matters for this tap.
  }
}

/**
 * Open the SmartLink ONCE for one tap event. Call synchronously
 * inside the tap handler, BEFORE the API call, so the browser still
 * counts the open as part of the user's gesture.
 *
 * @param event — which tap fired ('claim' or 'boost' + content id).
 * @param inApp — true when running inside the Frianzo app WebView
 *   (window.FrianzoNative present). The SmartLink NEVER opens in-app.
 * @returns true when the link was opened, false otherwise.
 */
export function openSmartLinkOnTap(event: SmartLinkTapEvent, inApp: boolean): boolean {
  // SSR guard: this helper only ever runs inside a tap handler in a
  // client component, but fail CLOSED if window does not exist so an
  // SSR import or a test runner can never throw a ReferenceError.
  if (typeof window === 'undefined') return false;
  // Guard 1: WEBSITE-ONLY. Never in the app (see header).
  if (inApp) return false;

  const key = smartLinkTapKey(event);
  // Guard 2a: this tap event already opened (in-memory).
  if (openedTapEvents.has(key)) return false;
  // Guard 2b: this tap event already opened (sessionStorage — survives
  // a navigation). Fail CLOSED on storage errors.
  try {
    if (window.sessionStorage.getItem(key) === '1') return false;
  } catch {
    return false;
  }
  // Claim the key BEFORE opening, so a slow or failed open can never
  // re-fire for the same tap event.
  openedTapEvents.add(key);
  try {
    window.sessionStorage.setItem(key, '1');
  } catch {
    openedTapEvents.delete(key);
    return false;
  }
  // Synchronous open inside the tap handler — the browser counts this
  // as part of the user's gesture. Returns null when blocked (popup
  // blocker, or a WebView with no popup support).
  const popup = window.open(SMARTLINK_URL, '_blank', 'noopener,noreferrer');
  if (!popup) {
    // Nothing opened — release the claim so a later tap that day may
    // retry (see header for why this differs from popunderOnTap).
    releaseClaim(key);
    return false;
  }
  return true;
}
