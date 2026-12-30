/**
 * Adsterra ad snippets for frianzo.online
 * ========================================
 * All five units below were approved by Adsterra on 2026-10-23, and the
 * REAL publisher codes were pasted in verbatim on 2026-10-23 — the slots
 * wired up in src/components/Adsterra.tsx are now LIVE (they render and
 * inject these snippets wherever the components are placed).
 *
 * 2026-12-04: the three BANNER units (728x90 / 300x250 / 320x50) no
 * longer render through these snippet constants. Root cause, proven by
 * deobfuscating Adsterra's 22/ script: the script renders the ad by
 * executing inline scripts inside an about:blank iframe, and the site's
 * CSP script-src (no 'unsafe-inline', scripts carry no nonce) blocks
 * them, so the iframe stays blank. AdsterraBanner in
 * src/components/Adsterra.tsx now renders a plain <iframe> straight at
 * Adsterra's own /24/ creative endpoint (the same URL the 22/ script
 * uses as its fallback) — no CSP change needed. These snippet constants
 * are kept verbatim as the panel-code record; ADSTERRA_AT_OPTIONS below
 * still supplies the banner keys + sizes to AdsterraBanner.
 *
 * Native Banner (placement 31872373) removed 26 Dec 2026 on the
 * owner's order; its snippet is deleted, not just disabled.
 *
 * Approved units:
 *   Social Bar      placement 33186182 -> socialBar      (root layout; public routes + home feed + /reels)
 *   Popunder        placement 32631302 -> popunder       (Popunder_1, website-only — see below)
 *   Interstitial    placement 32753911 -> interstitial   (root layout; signed-in content pages, same routes as Popunder)
 *
 * 2026-12-03: the owner's order of 2026-12-03 14:40 REVERSES the old
 * "do NOT add popunders" rule for this ONE unit. Popunder_1 (ID
 * 32631302, Mainstream, Active) is wired behind the guards in
 * src/components/AdsterraPopunderTrigger.tsx: website-only (never fires
 * inside the frianzo-app WebView), once per session, own-profile page
 * only + Notifications + Messages pages. The Adsterra panel exposes NO
 * frequency setting for this unit, so the session guard in that file is
 * the only frequency control. Do NOT add any other popunder unit
 * without the owner's explicit order.
 *
 * 2026-12-03 23:59: the owner's order RE-ENABLES both the Popunder and
 * the Social Bar, plus banners wherever needed ("Adstra ka ads popunder
 * Social bar jaha Joo need hoo"). The Popunder snippet below is restored
 * from the panel code preserved in the comment; the Social Bar snippet is
 * restored from git history (commit 7f2e1fd, the real panel code live
 * before the Oct 23 removal). The Social Bar panel unit 33186182 was
 * resubmitted Dec 4 00:19 on the owner's order and is now Active, so it
 * will serve ads once this push is live. The Popunder unit 32631302
 * is Active in the panel.
 *
 * 2026-10-23: the Social Bar was REMOVED on the owner's order — as a
 * floating format it popped over pages and broke the UI. Re-added on the
 * owner's explicit Dec 3 23:59 order; the component in
 * src/components/Adsterra.tsx still restricts it to public routes
 * (/, /about, /help, /reels, /blog*), so it can never appear on
 * chat/DM, settings, admin or auth screens.
 */
export const ADSTERRA_SNIPPETS = {
  /**
   * Social Bar — placement 33186182.
   *
   * RE-ADDED 2026-12-08 23:02 PKT on the owner's order ("Fr lga oo na
   * socialbar ads"). Adsterra agent Tina said on Dec 8 ~17:43 PKT that
   * she updated the panel settings so the bar appears at the BOTTOM
   * CENTER of the page. That claim is NOT live-verified — the position
   * is controlled by Adsterra's server-side config for this unit, NOT
   * by this code (this file only loads the unit script; the script
   * injects a fixed iframe with the position from its config). The
   * Dec 7 bug was a fixed iframe at top:10px, z-index 2147483647,
   * covering ALL top navigation buttons on phones. Final proof must be
   * a real phone screenshot on the live site after deploy: top buttons
   * must all tap, and the bar must sit at the bottom. If the bar still
   * covers the top buttons, empty this constant again (kill switch).
   *
   * History: snippet restored from git history (commit 7f2e1fd) and
   * re-enabled Dec 3 23:59 on the owner's order; panel unit resubmitted
   * Dec 4 00:19 and is Active. Temporarily removed Dec 7 22:54 (empty
   * snippet) because the top-positioned iframe blocked navigation.
   *
   * While this constant is empty, AdsterraSlot renders nothing (it
   * returns null when snippet.trim() is empty) — no script loads, no
   * iframe is created. Emptying it is the kill switch, same pattern as
   * the Popunder.
   *
   * REMOVAL CANCELLED 2026-12-10 ~12:22 PKT: the owner changed his mind
   * the same day — the bar stays and EXPANDS to more pages (see the
   * route allow-list in src/components/Adsterra.tsx) instead of being
   * removed. The Dec 10 ~12:16 kill-switch removal (live commit
   * 88150f8) is reverted by this push; the snippet below is the
   * original panel code, unchanged.
   */
  // 2026-12-30: Social Bar restored on the owner's order for blog
  // article pages only (see isSocialBarPath in Adsterra.tsx), together
  // with the Interstitial on the same pages. This is the original unit
  // 31872374 panel code; the short-lived replacement unit 33186182 was
  // deleted the same day. Host switched to bauval.org like the
  // Interstitial, with AdsterraSlot host fallback on network error.
  // Adult ads stay OFF for this unit in the Adsterra panel.
  socialBar: `<script data-cfasync="false" src="https://bauval.org/14/08c7d5ffbc80298d685e1ff9c33e248f"></script>`,

  /**
   * Popunder — Popunder_1, placement 32631302 (Mainstream, Active).
   * RE-ENABLED 2026-12-04 00:04 on the owner's order ("put the POPUNDER
   * on NOW, immediately" — popunder first, before Social Bar + banners)
   * and already live (commit 18f8a6e). This push does not change the
   * popunder snippet; it restores the Social Bar below. While this
   * constant is empty, the trigger renders nothing — emptying it is
   * the kill switch. Script host is afders.org (NOT bicea.org) — the
   * CSP in src/middleware.ts allows it in script-src. NOTE: the AdMob +
   * AdSense reviews are RUNNING (5th AdMob resubmit Dec 3 23:30, AdSense
   * review requested Dec 3 23:19); the owner was warned re-enabling ads
   * during the review window can hurt the review and ordered it anyway.
   *
   * RE-ENABLED 2026-12-07 (owner order Dec 7 21:42 PKT: install the
   * Popunder and keep it until the Google payments-profile issue is
   * fixed — Play Console Case 4-7024000042535). The Dec 4 firing bug
   * is fixed in src/components/AdsterraPopunderTrigger.tsx: the script
   * now injects only inside the user's FIRST pointerdown on a trigger
   * page (Feed, profiles, Reels, Blog, Notifications, Messages,
   * Daily Claim, Boost), at most ONCE per user per Pakistan calendar
   * day (localStorage cap, fail closed). The old tap-fired helper
   * (src/lib/popunderOnTap.ts) was DELETED, and the SmartLink that
   * owned the Claim and Boost taps was itself REMOVED Dec 8 2026
   * (owner order ~23:03 PKT) — the Popunder now covers those pages
   * too. While this constant is
   * empty, the trigger renders nothing — emptying it is the kill switch.
   * Script host is afders.org (NOT bicea.org) — the CSP in
   * src/middleware.ts allows it in script-src. NOTE: the AdMob +
   * AdSense reviews are RUNNING (5th AdMob resubmit Dec 3 23:30, AdSense
   * review requested Dec 3 23:19); the Popunder stays WEBSITE-ONLY
   * (never in the app WebView) for exactly that reason.
   */
  popunder: `<script data-cfasync="false" src="https://afders.org/1/cc1ca04a160e82ce3416490d9b8bfd24"></script>`,

  
  /**
   * Interstitial — "Social Bar Interstitial", placement 32753911 (Active).
   *
   * INSTALLED 2026-12-10 ~12:18 PKT on the owner's urgent order
   * ("Website pr lga doo", "jaldi"). Standalone panel code, pasted
   * verbatim below — own key cb98fa18a55ff79a8a0e8114aea34e13, different
   * from the Social Bar key. Panel
   * instruction: "Insert it right above the closing </body> tag" —
   * mounted once in src/app/layout.tsx next to AdsterraSocialBar.
   * Gating (AdsterraInterstitial in src/components/Adsterra.tsx):
   * signed-in users only, same route allow-list as the Popunder
   * (isAdsterraPopunderPath). Frequency is controlled by Adsterra
   * server-side for this unit; no client-side cap (unlike the
   * Popunder's once-per-day cap). While this constant is empty,
   * AdsterraSlot renders nothing — emptying it is the kill switch.
   * CSP: bauval.org and bicea.org are allowed in script-src, img-src,
   * connect-src and frame-src (src/middleware.ts).
   * Host changed 2026-12-30: bicea.org answered the owner's browser
   * with ERR_CONNECTION_RESET, so the loader never ran and the unit
   * sat at 0 impressions. Adsterra serves the same placement key from
   * its rotating hosts; bauval.org returns the same loader (verified
   * 200, ~90 KB) and already loads on the owner's connection via
   * EarnPro. AdsterraSlot falls back to the other hosts on error.
   */
  interstitial: `<script data-cfasync="false" src="https://bauval.org/14/cb98fa18a55ff79a8a0e8114aea34e13"></script>`,
} as const;


export type AdsterraSnippetKey = keyof typeof ADSTERRA_SNIPPETS;
