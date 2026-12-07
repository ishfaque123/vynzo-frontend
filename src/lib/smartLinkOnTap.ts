// SmartLink opened ONCE on a specific user tap — owner order Dec 7
// 2026 (11:06 PKT): "Claim aur Boost dono par" — when the user taps
// Daily Claim OR Boost, the Adsterra SmartLink opens. This replaces
// the Popunder on those taps in practice, because the Popunder itself
// does NOT serve (Adsterra-side issue, ticket #162555770, Popunder_1
// 32631302 / Social Bar 31872374 not serving since Dec 4).
//
// WHY THIS EXISTS: the Popunder ad never opened on these taps —
// Adsterra was not serving it (Adsterra-side issue, ticket #162555770,
// Popunder_1 32631302 / Social Bar 31872374 not serving since Dec 4).
// The owner ordered the SmartLink instead: a direct link that opens on
// the tap. Since Dec 7 2026 the SmartLink is the SOLE ad on the Claim
// and Boost taps (the old tap-fired Popunder helper was deleted with
// the Popunder reinstall — the Popunder now fires separately, at most
// once per user per day, on the trigger pages only; see
// AdsterraPopunderTrigger). One tap can never open both.
//
// THE LINK: Adsterra Smartlink_1, placement 32628651, status Active.
// URL verified from the Adsterra panel export (Dec 7 2026 10:57 PKT,
// "Codes to update" showed nothing else to update):
//   https://asiafilm.org/4/a8bb605765414c1b1603ce4ed713498b
// The panel shows no embed-code block for a Smartlink — the URL
// above IS the code. If Adsterra ever rotates the link, update
// SMARTLINK_URL here (and only here).
//
// HOW IT WORKS — TWO MECHANISMS, ONE PER ENVIRONMENT:
//   * BROWSER (inApp false): window.open runs synchronously inside
//     the tap handler, BEFORE the API call, so the browser still
//     counts the open as part of the user's gesture (a window.open
//     outside a gesture is blocked). The open uses '_blank' with
//     noopener + noreferrer, so the site stays open in its own tab.
//   * FRIANZO APP (inApp true): a top-level navigation —
//     window.location.href = SMARTLINK_URL — synchronously inside
//     the tap handler, BEFORE the API call. The app's MainActivity
//     intercepts every non-Frianzo https navigation in
//     shouldOverrideUrlLoading → handleUrl, which opens it in the
//     external browser (ACTION_VIEW) and returns true, so the WebView
//     never loads the URL and stays on the Claim/Boost page. This is
//     the same path every external link in the app already takes.
//
// WHY NOT window.open IN THE APP: the app's WebView has no popup
// support — MainActivity (frianzo-app, HEAD fc5f8b8) never calls
// setSupportMultipleWindows, never sets
// javaScriptCanOpenWindowsAutomatically, and never overrides
// WebChromeClient.onCreateWindow. A window.open there cannot create
// a window (and the bridge has no open-external-URL method — see
// below). A top-level navigation is the mechanism the app DOES
// support: handleUrl opens any non-Frianzo https URL externally.
// (Per the official Android docs, a window.open with multi-window
// support disabled degrades to a top-level navigation anyway, so a
// plain guard-relax would likely also have worked — but the
// navigation is the certain mechanism, not a fallback behaviour.)
//
// THE BRIDGE (frianzo-app MainActivity.NativeBridge, injected as
// window.FrianzoNative on every page): getPushToken,
// getInstallReferrer, flushCookies, setAppTheme,
// isBiometricAvailable / isBiometricEnabled / setBiometricEnabled /
// authenticateWithBiometric, startReelDownload, requestReview,
// onFeedRefreshDone. There is NO method that opens an external URL —
// adding one would need an Android app change (new APK + Play
// release). This fix deliberately needs none: it works with the
// current Play build (v24, fc5f8b8) as shipped.
//
// DECISION RECORD — GUARD RELAXED BY OWNER ORDER: the first version
// of this helper (commit ed2e9d8, Dec 7 2026) was WEBSITE-ONLY: it
// returned false whenever inApp was true, because an ad link opening
// inside the app is an AdMob/AdSense review risk and the owner had
// been warned. The owner tested it, saw the link does NOT open on
// the Claim tap in the app (the guard working as written), and on
// Dec 7 ~15:01 PKT ordered "Haan, app mein bhi kholo" — open it in
// the app too — after being told again that the guard existed because
// of the AdMob review risk. This change implements that order: the
// inApp flag now selects the mechanism instead of blocking the open.
// The Popunder tap calls were removed with the Dec 7 2026 Popunder
// reinstall (the SmartLink owns Claim and Boost taps now); the Popunder
// itself stays website-only (never in the app) via
// AdsterraPopunderTrigger.
//
// CONSEQUENCE THE OWNER SHOULD KNOW: because the guard lived in this
// shared helper, relaxing it opens the SmartLink on BOTH taps
// in-app — Claim AND Boost. That matches the owner's original
// Dec 7 11:06 order ("Claim aur Boost dono par"); his later
// "Claim par hi theek hai" (11:14 PKT) accepted Claim-only only
// because Boost could not fire while the guard stood. /boost is
// app-gated, so every Boost tap is in-app — Boost now opens the
// SmartLink too, via the external browser.
//
// GUARDS (all must pass, fail CLOSED — if any check fails, nothing
// opens and the tap still does its real work, the Boost or the Claim):
//   1. ONCE PER TAP EVENT — a per-event key (event + content id +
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
// ONE DELIBERATE DIFFERENCE from the old tap-fired Popunder
// (src/lib/popunderOnTap.ts, deleted Dec 7 2026 — the SmartLink owns
// the Claim and Boost taps now): in a BROWSER, if window.open returns
// null (blocked, or a WebView with no popup support), the claim is
// RELEASED, so a later tap that day may retry. A blocked open did
// nothing, so releasing is safe — the synchronous Set check still
// prevents two opens inside one tap. The old Popunder helper never
// released because an injected script cannot be un-injected.
// In the APP there is no return value to check (a navigation has no
// result), so the claim is KEPT — fail closed, one attempt per tap
// event per day, even if no browser was available to open it. (No
// browser at all is near-impossible on a real phone; if it happened,
// handleUrl would return false and the WebView would load the ad
// page in place — the Claim would still proceed.)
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
 *   (window.FrianzoNative present). Selects the mechanism, it does
 *   NOT block the open: in-app the link opens via a top-level
 *   navigation that MainActivity.handleUrl sends to the external
 *   browser; in a browser it opens in a new tab.
 * @returns true when the link was opened, false otherwise.
 */
export function openSmartLinkOnTap(event: SmartLinkTapEvent, inApp: boolean): boolean {
  // SSR guard: this helper only ever runs inside a tap handler in a
  // client component, but fail CLOSED if window does not exist so an
  // SSR import or a test runner can never throw a ReferenceError.
  if (typeof window === 'undefined') return false;

  const key = smartLinkTapKey(event);
  // Guard 1a: this tap event already opened (in-memory).
  if (openedTapEvents.has(key)) return false;
  // Guard 1b: this tap event already opened (sessionStorage — survives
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

  if (inApp) {
    // IN THE FRIANZO APP: a top-level navigation. MainActivity
    // (frianzo-app) intercepts every non-Frianzo https navigation in
    // shouldOverrideUrlLoading → handleUrl, which opens it in the
    // external browser (ACTION_VIEW) and returns true, so the WebView
    // never loads the URL and stays on the Claim/Boost page — the
    // Claim/Boost API call below the tap proceeds untouched. No
    // return value to check, so the claim stays claimed (fail
    // closed — see header).
    window.location.href = SMARTLINK_URL;
    return true;
  }

  // BROWSER: synchronous open inside the tap handler — the browser
  // counts this as part of the user's gesture. Returns null when
  // blocked (popup blocker, or a WebView with no popup support).
  const popup = window.open(SMARTLINK_URL, '_blank', 'noopener,noreferrer');
  if (!popup) {
    // Nothing opened — release the claim so a later tap that day may
    // retry (see header for why this differs from the old tap-fired
    // Popunder, which never released a claim).
    releaseClaim(key);
    return false;
  }
  return true;
}
