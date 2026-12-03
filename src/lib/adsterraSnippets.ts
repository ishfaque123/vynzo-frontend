/**
 * Adsterra ad snippets for frianzo.online
 * ========================================
 * All five units below were approved by Adsterra on 2026-10-23, and the
 * REAL publisher codes were pasted in verbatim on 2026-10-23 — the slots
 * wired up in src/components/Adsterra.tsx are now LIVE (they render and
 * inject these snippets wherever the components are placed).
 *
 * Approved units:
 *   Native Banner   placement 31872373 -> nativeBanner   (blog article pages)
 *   Social Bar      placement 31872374 -> socialBar      (REMOVED — see below)
 *   Banner 728x90   placement 31872375 -> banner728x90   (landing + blog index, desktop >=768px only)
 *   Banner 300x250  placement 31872376 -> banner300x250  (blog article + about + home feed + profile pages)
 *   Banner 320x50   placement 31872377 -> banner320x50   (help page + reels page + profile pages between posts + landing/blog index below 768px)
 *   Popunder        placement 32631302 -> popunder       (Popunder_1, website-only — see below)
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
 * 2026-10-23: the Social Bar was REMOVED on the owner's order — as a
 * floating format it popped over pages and broke the UI. The `socialBar`
 * constant is therefore intentionally EMPTY (its slot renders nothing
 * anywhere), and the owner's standing rule is: no floating/pop ad formats;
 * ads only in fixed, in-design spots. Do NOT re-add the Social Bar code
 * without the owner's explicit approval.
 */
export const ADSTERRA_SNIPPETS = {
  /** Native Banner — placement 31872373. */
  nativeBanner: `<script async="async" data-cfasync="false" src="https://bicea.org/21/bd53bf64edbd2d4a41d2dce1586ecebb"></script>
<div id="container-bd53bf64edbd2d4a41d2dce1586ecebb"></div>`,

  /**
   * Social Bar — placement 31872374. INTENTIONALLY EMPTY: removed on the
   * owner's order 2026-10-23 (floating format broke the UI). An empty
   * snippet makes AdsterraSocialBar render nothing on every route.
   */
  socialBar: ``,

  /**
   * Popunder — Popunder_1, placement 32631302 (Mainstream, Active).
   * RE-ENABLED 2026-12-04 00:04 on the owner's order ("put the POPUNDER
   * on NOW, immediately" — popunder first, before Social Bar + banners).
   * Panel code restored below (it was preserved in this comment when
   * round-2 paused it Dec 3 22:54 for the AdMob review window). While
   * this constant is empty, the trigger renders nothing — emptying it is
   * the kill switch. Script host is afders.org (NOT bicea.org) — the CSP
   * in src/middleware.ts allows it in script-src. NOTE: the AdMob +
   * AdSense reviews are RUNNING (5th AdMob resubmit Dec 3 23:30, AdSense
   * review requested Dec 3 23:19); the owner was warned re-enabling ads
   * during the review window can hurt the review and ordered it anyway.
   * The Social Bar stays EMPTY in this push (separate change, follows
   * after the popunder).
   */
  popunder: `<script data-cfasync="false" src="https://afders.org/1/cc1ca04a160e82ce3416490d9b8bfd24"></script>`,

  /** Banner 728x90 — placement 31872375. */
  banner728x90: `<script src="https://bicea.org/22/d15ff7f4f39d0e5fcc7c764763540f4d"></script>`,

  /** Banner 300x250 — placement 31872376. */
  banner300x250: `<script src="https://bicea.org/22/0f8a8ecafd2aea2a640608284746f1df"></script>`,

  /** Banner 320x50 — placement 31872377. */
  banner320x50: `<script src="https://bicea.org/22/102a0e7a9a62c8ec91979d4b1c6d88e9"></script>`,
} as const;

/**
 * atOptions for the three banner units. The snippet constants used to carry
 * these as inline <script> blocks, but inline scripts are blocked by the
 * site's Content-Security-Policy, so AdsterraSlot now sets window.atOptions
 * from this map (in component JS) just before injecting the external script.
 * Same values, same order, same behaviour as the old inline blocks.
 */
export const ADSTERRA_AT_OPTIONS = {
  '31872375': {
    key: 'd15ff7f4f39d0e5fcc7c764763540f4d',
    format: 'iframe',
    height: 90,
    width: 728,
    params: {},
  },
  '31872376': {
    key: '0f8a8ecafd2aea2a640608284746f1df',
    format: 'iframe',
    height: 250,
    width: 300,
    params: {},
  },
  '31872377': {
    key: '102a0e7a9a62c8ec91979d4b1c6d88e9',
    format: 'iframe',
    height: 50,
    width: 320,
    params: {},
  },
} as const;

export type AdsterraSnippetKey = keyof typeof ADSTERRA_SNIPPETS;
