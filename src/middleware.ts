import { NextRequest, NextResponse } from 'next/server';

// Security headers for frianzo.online (OpenNext / Cloudflare Workers).
// ---------------------------------------------------------------------
// Page responses are served by the Next.js worker, so these headers are
// set here in middleware — it is guaranteed to run on document routes.
// Static assets (public/, /_next/static/*) never reach middleware; they
// are covered by public/_headers instead. Do NOT duplicate these headers
// in next.config.js headers(): next.config.js headers() can be silently
// dropped by the OpenNext/Cloudflare adapter, and duplicating them
// produces merged, doubled header values in production.
//
// The Content-Security-Policy uses a per-request nonce (see below). A
// strict script-src without a nonce would break Next.js itself, whose
// hydration scripts are inline <script> blocks.

const R2_HOST = 'https://pub-72f9ea3dc70249cdb12b7e61642d0bb7.r2.dev';
const PROD_API_URL = 'https://api.frianzo.online';
// The API origin the app is configured against. In production this is
// the production host (so the CSP below is byte-identical there); in a
// local/test build it is the configured test API. The CSP must track it,
// or the browser blocks every API fetch (connect-src) and every profile
// image served by the API (img-src) in that build.
const API_URL = process.env.NEXT_PUBLIC_API_URL || PROD_API_URL;
// The API serves profile images in local/test builds; in production the
// images come from R2, so only add the API origin to img-src/media-src
// when it is not the production host (keeps the production CSP identical).
const IMG_API = API_URL === PROD_API_URL ? '' : ` ${API_URL}`;
// The app's real-time Socket.IO channel connects over wss:// to the same
// API host. CSP treats wss:// as a separate scheme from https://, so
// listing only https://api.frianzo.online in connect-src blocks the
// socket (owner console 2026-12-04 ~20:49 PKT: wss://api.frianzo.online/
// socket.io/ blocked). Derive the ws(s) URL from API_URL so it tracks
// the configured host in every build (production: wss://api.frianzo.online).
const WS_API_URL = API_URL.replace(/^https:\/\//, 'wss://').replace(/^http:\/\//, 'ws://');

function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    // afders.org: Adsterra Popunder script host (unit 32631302, 2026-12-03).
    // bicea.org is the Adsterra banner/native host.
    // al5sm.com REMOVED 2026-12-08 (owner order ~22:57 PKT: Monetag
    // Popunder removed, Adsterra Popunder everywhere): the Monetag
    // tag host is no longer loaded from any page, so it leaves
    // script-src, img-src and connect-src.
    // PART B (2026-12-12, Social Bar invisible fix — SEPARATE approval):
    // the three Adsterra Social Bar template CDNs below are added to
    // script-src because the loader fetches the template HTML and writes
    // it into an about:blank iframe, which inherits THIS page CSP; the
    // template then loads js/script.js from the same rotating host
    // (verified 2026-12-12: creative host rotated cdn.show-creative1.com
    // 8/12, cdn.show-sb.com 4/12; template HTML references
    // //src_domain/.../js/script.js). Without these hosts the template JS
    // is script-src-blocked, the bar stays invisible, and only the
    // bicea.org impression pixel fires. SECURITY TRADE-OFF: this lets
    // those three third-party hosts execute JavaScript on the
    // frianzo.online origin (inside the ad iframe document, which shares
    // the origin because it is written by the loader). That reverses the
    // Dec 4 decision, which was made when only connect-src violations
    // were observed; the Dec 12 investigation is the proof that was
    // missing then. No 'unsafe-inline', no wildcards.
    // 2026-12-12 deep trace: Adsterra loader fetches the Social Bar
    // template script (data-replace) via XHR and injects it as an
    // INLINE <script> (innerHTML) into an about:blank iframe that
    // inherits this CSP. Host allowlisting cannot allow inline code,
    // and 'unsafe-inline' is ignored while a nonce is present, so the
    // nonce is replaced by 'unsafe-inline'. TRADE-OFF: any inline
    // script on the page can run; nonce-based XSS protection is lost.
    // 2026-12-30 (Adsterra support, ticket 175822117): the Interstitial
    // loader was reported prevented from running by this CSP. The
    // bicea.org loader host was already allowed, but Adsterra rotates
    // its template/creative delivery across further hosts
    // (cdn.holdbitter.com, cdn.storageimagedisplay.com and the
    // m1.openfpcdn.io measurement host are observed Adsterra delivery
    // hosts); any of those missing here blocks the template script,
    // stylesheet, image, fetch or frame inside the written ad
    // document, which inherits this policy. They are added to every
    // directive the ad document loads through below. No wildcards.
    `script-src 'self' 'unsafe-inline' https://bicea.org https://bauval.org https://bancadeltempoidea.org https://afders.org https://pagead2.googlesyndication.com https://static.nresystems.com https://cdn.show-sb.com https://cdn.cloudpiko.com https://cdn.show-creative1.com https://cdn.holdbitter.com https://cdn.storageimagedisplay.com https://m1.openfpcdn.io`,
    // 99 inline style={{...}} usages in src/ — React inline styles need
    // 'unsafe-inline' for styles. Inline styles cannot run scripts, so
    // this is the standard, accepted trade-off.
    // fonts.googleapis.com ADDED Dec 4 ~20:13 (Social Bar fix) — the
    // Social Bar template loads Roboto from Google Fonts; the owner's PC
    // console shows the stylesheet
    // https://fonts.googleapis.com/css?family=Roboto:300,400,700&display=swap
    // blocked by style-src. font-src also needs fonts.gstatic.com — the
    // font FILES load from there (confirmed in the Roboto CSS itself).
    // PART B (2026-12-12, same approval as script-src above): the Social
    // Bar template also loads css/animate.css and css/style.css from the
    // same rotating CDN host (owner console Dec 4 ~20:13 showed those
    // URLs; verified HTTP 200). Inside the written iframe document they
    // are stylesheet loads governed by style-src, so the three template
    // CDNs are added here too. Styles cannot run scripts; risk is visual
    // only (CSS injection into the ad document).
    // 2026-12-30 (Adsterra support, ticket 175822117): Rina set the
    // placements on the afders.org and bicea.org custom domains and
    // asked for both hosts in script-src and the other directives the
    // ad document loads through. They were already allowed in
    // script-src, img-src, connect-src and frame-src; this change adds
    // the missing ones to style-src, media-src and font-src.
    "style-src 'self' 'unsafe-inline' https://afders.org https://bicea.org https://fonts.googleapis.com https://cdn.show-sb.com https://cdn.cloudpiko.com https://cdn.show-creative1.com https://cdn.holdbitter.com https://cdn.storageimagedisplay.com",
    // Adsterra CSP fix (Dec 4 2026, agent Jenny): the Popunder + Social
    // Bar are blocked unless the ad domains are allowed in img-src,
    // connect-src and frame-src too — script-src alone is not enough
    // (scripts load, but the Social Bar cannot fetch/show images and the
    // Popunder is blocked). static.nresystems.com ADDED Dec 4 14:59 on
    // owner order — Jenny's fallback: her console screenshot showed
    // static.nresystems.com/img.gif blocked by img-src, and the ad
    // domains alone did NOT unblock the ads (browser test 13:15-13:17
    // PKT: no Social Bar, no Popunder).
    // cdn.show-sb.com ADDED Dec 4 ~17:41 on owner order — owner's own
    // PC Chrome console screenshot (~15:54 PKT) shows the Social Bar
    // blocked: "Connecting to
    // 'https://cdn.show-sb.com/sb/notifications/utility/default/us/blog/
    // Progamer/message_redcircle2/10/index.html' violates the following
    // Content Security Policy directive: connect-src 'self'
    // https://api.frianzo.online https://bicea.org https://afders.org
    // https://static.nresystems.com". The Social Bar script (bicea.org)
    // loads, but its notification/content fetch goes to cdn.show-sb.com,
    // which was not allowed. NOT cdn.show.sb — the Adsterra watch read
    // Jenny's screenshot as "cdn.show.sb", but the owner's own console
    // clearly shows "cdn.show-sb.com"; only the owner-verified domain
    // is added here. NOTE (Gemini review, Dec 4): script-src is
    // intentionally NOT changed — the console shows only a connect-src
    // violation for an HTML fetch, with no evidence this host serves
    // executable scripts; adding it to script-src would let that
    // third-party host run scripts on our origin for no proven benefit.
    // cdn.cloudpiko.com ADDED Dec 4 ~20:13 (Social Bar fix) — the SAME
    // Social Bar template (Progamer/message_redcircle2/10) loads its
    // CSS/JS/image assets from cdn.cloudpiko.com: the owner's PC
    // console (~20:13 PKT) shows connect-src blocking
    // cdn.cloudpiko.com/.../css/animate.css, .../css/style.css and
    // .../js/script.js, and img-src blocking .../img/1.jpg. Verified
    // 2026-12-04: all four URLs return HTTP 200 (real template CSS/JS/
    // JPEG), and 8 independent sites' Adsterra audits list
    // cdn.cloudpiko.com as a Social Bar delivery host alongside
    // cdn.show-sb.com and static.nresystems.com. Same rule as
    // cdn.show-sb.com: added to img-src + connect-src only, NOT
    // script-src (the console shows fetch/connect blocks, not script
    // execution blocks).
    // AdSense ADDED Dec 4 ~20:45 (owner order) — the owner's PC console
    // shows two AdSense blocks: (1) ep1.adtrafficquality.google
    // ADDED to connect-src: the AdSense loader (show_ads_impl_fy2021.js)
    // fetches its SODAR (traffic-quality) config from
    // https://ep1.adtrafficquality.google/getconfig/sodar and connect-src
    // blocks it (verified: the endpoint returns HTTP 200, it is Google's
    // own AdSense endpoint). (2) pagead2.googlesyndication.com ADDED
    // to img-src: the AdSense tracking pixel
    // https://pagead2.googlesyndication.com/pagead/gen_204?id=ach_evt...
    // is an IMAGE load and img-src blocks it (verified: gen_204 returns
    // HTTP 204, the expected tracking-pixel response). pagead2 is
    // already in script-src (the AdSense loader itself), so adding it to
    // img-src only permits its tracking pixels, not new scripts.
    // AdSense is still under review (no ads serving yet), so this does
    // not change visible behaviour today — it unblocks the loader's
    // config + tracking so AdSense can work once approved.
    // arwf.org ADDED Dec 4 ~21:05 (Popunder fix, owner order) — the
    // Popunder script (afders.org/1/cc1ca04...) fetches its destination
    // from https://arwf.org/25 and the owner's PC console shows
    // connect-src blocking it (plus "Fetch API cannot load"). Verified
    // 2026-12-04: arwf.org/25 returns HTTP 200, and the popunder script
    // itself builds arwf.org URLs ('arwf.org'+'/pixel/ase', '/25') and
    // loads tracking pixels via new Image() from https://arwf.org/pixel/
    // — so arwf.org is added to img-src (pixels) + connect-src (fetch).
    // This is likely why the Popunder never fired: the fetch was blocked.
    // NOT added to frame-src: the popunder opens a new window
    // (window.open navigation), not an iframe, so frame-src does not apply.
    // cdn.show-creative1.com ADDED Dec 4 ~21:05 (Social Bar permanent
    // fix, owner order) — the Social Bar keeps rotating its template CDN
    // (show-sb.com, then cloudpiko.com, now show-creative1.com), so this
    // fix adds EVERY verified Social Bar template CDN at once instead of
    // one at a time. The owner's PC console shows connect-src blocking
    // https://cdn.show-creative1.com/sb/notifications/utility/default/us/
    // blog/Progamer/message_redcircle2/9/index.html. Verified 2026-12-04:
    // that URL returns HTTP 200 (1,564 B, real Social Bar template), and
    // the template itself loads its image from the same host
    // (<img src="//src_domain/.../img/1.jpg">) — so it is added to
    // img-src + connect-src, same as cdn.show-sb.com and cdn.cloudpiko.com.
    // 8+ independent Adsterra audits list show-creative1.com as a Social
    // Bar delivery host. NOT added to script-src (no script-execution
    // blocks observed; same rule as the other Social Bar CDNs).
    // NOT added (verified, deliberately excluded): cdn.holdbitter.com is
    // listed in the same audits as a Social Bar asset host, but it returns
    // NO HTTP response at all from this network (DNS + TLS connect, then
    // silence), so it cannot be verified to serve assets — if it ever
    // appears in the owner's console, it is the next one-line addition.
    // cdn.storageimagedisplay.com serves banner creative images inside
    // the bicea.org/24/ iframes (their own CSP context), not Social Bar
    // templates (404 on the template path) — not needed in the parent CSP.
    // ep1.adtrafficquality.google ADDED Dec 4 ~23:08 (AdSense SODAR fix,
    // owner order) — the owner's PC console shows img-src blocking the
    // AdSense SODAR traffic-quality IMAGE
    // https://ep1.adtrafficquality.google/pagead/sodar?id=sodar2... The
    // SODAR loader loads this as an <img> (a 1x1 tracking pixel), and
    // img-src does NOT list ep1 yet. ep1 is ALREADY in connect-src
    // (commit ff38e00) for the SODAR config fetch (/getconfig/sodar), but
    // connect-src does not cover image loads — the same host needs to be
    // in img-src too. Verified 2026-12-04: /pagead/sodar returns HTTP 204
    // (0 bytes, the expected tracking-pixel response) with Google's own
    // ad-serving headers (P3P policyref to googleadservices.com,
    // Server: cafe), and /getconfig/sodar returns HTTP 200. NOT added to
    // script-src: the console shows only an img-src block; ep1 serves no
    // executable scripts to this page.
    `img-src 'self' data: blob: ${R2_HOST}${IMG_API} https://bicea.org https://bauval.org https://bancadeltempoidea.org https://afders.org https://static.nresystems.com https://cdn.show-sb.com https://cdn.cloudpiko.com https://pagead2.googlesyndication.com https://ep1.adtrafficquality.google https://arwf.org https://cdn.show-creative1.com https://cdn.holdbitter.com https://cdn.storageimagedisplay.com https://m1.openfpcdn.io https://images.pexels.com`,
    `media-src 'self' blob: ${R2_HOST}${IMG_API} https://bicea.org https://bauval.org https://bancadeltempoidea.org https://afders.org https://cdn.show-sb.com https://cdn.cloudpiko.com https://cdn.show-creative1.com https://cdn.holdbitter.com https://cdn.storageimagedisplay.com`,
    "font-src 'self' https://afders.org https://bicea.org https://fonts.gstatic.com https://cdn.show-sb.com https://cdn.cloudpiko.com https://cdn.show-creative1.com https://cdn.holdbitter.com",
    // Popunder / WebSocket / Social Bar ADDED Dec 4 ~21:05 (owner order
    // "fix ALL Adsterra ads") — the owner's PC console (~20:49 PKT) shows
    // three connect-src blocks, all confirmed real:
    // (1) arwf.org — the Popunder script fetches https://arwf.org/25
    // (see img-src comment). Added to connect-src so the fetch succeeds.
    // (2) ${WS_API_URL} — the site's OWN Socket.IO channel (wss://). The
    // console shows wss://api.frianzo.online/socket.io/ blocked because
    // connect-src only lists the https:// API origin and CSP treats wss://
    // as a separate scheme. WS_API_URL is derived from API_URL above so it
    // tracks the configured host (production: wss://api.frianzo.online).
    // (3) cdn.show-creative1.com — Social Bar template CDN (see img-src
    // comment). Added to connect-src so the template fetch succeeds.
    `connect-src 'self' ${API_URL} https://bicea.org https://bauval.org https://bancadeltempoidea.org https://afders.org https://static.nresystems.com https://cdn.show-sb.com https://cdn.cloudpiko.com https://ep1.adtrafficquality.google https://arwf.org ${WS_API_URL} https://cdn.show-creative1.com https://cdn.holdbitter.com https://cdn.storageimagedisplay.com https://m1.openfpcdn.io`,
    // Adsterra ad iframes (bicea.org) + AdSense ad iframes
    // (googleads.g.doubleclick.net — created by the pagead2 loader).
    // AdSense SODAR ADDED Dec 4 ~21:47 (owner order) — the owner's PC
    // console shows two frame-src blocks from the AdSense SODAR loader
    // (sodar2.js): (1) https://ep2.adtrafficquality.google/ — the SODAR
    // runner frame https://ep2.adtrafficquality.google/sodar/sodar2/237/
    // runner.html. Verified 2026-12-04: sodar2.js returns HTTP 200
    // (22,418 B, text/javascript) and runner.html returns HTTP 200
    // (13,159 B, text/html), both served by Google (ASN 15169,
    // *.1e100.net). The third console line — sodar2.js:35 postMessage
    // failing because the target origin is 'null' — is a CONSEQUENCE of
    // this block (the frame never loads, so there is no window to post
    // to); it should clear once the frame is allowed. No separate fix.
    // (2) https://www.google.com/ — the SODAR loader also frames a
    // Google page: sodar2.js itself references
    // www.google.com/recaptcha/api2/aframe (the reCAPTCHA frame used by
    // the traffic-quality check). Verified: www.google.com returns HTTP
    // 200 (real Google homepage). NOT added to script-src: the console
    // shows no script-src block for either host (sodar2.js runs inside
    // the runner frame, its own CSP context), so adding them there
    // would grant script execution for no proven benefit.
    // PART A (2026-12-12, Social Bar invisible fix — low risk, separate
    // approval from Part B): cdn.show-creative1.com and
    // cdn.cloudpiko.com ADDED to frame-src. cdn.show-sb.com was already
    // here; the other two verified Social Bar template CDNs were missing,
    // so any direct iframe load from them was frame-src-blocked while the
    // bicea.org impression pixel still fired (Dec 12 investigation:
    // creative host rotated show-creative1 8/12, show-sb 4/12). Framing a
    // cross-origin document does not grant it script access to this
    // origin, so this part carries no script-execution trade-off.
    "frame-src 'self' https://bicea.org https://bauval.org https://bancadeltempoidea.org https://afders.org https://googleads.g.doubleclick.net https://static.nresystems.com https://cdn.show-sb.com https://cdn.cloudpiko.com https://cdn.show-creative1.com https://cdn.holdbitter.com https://cdn.storageimagedisplay.com https://ep2.adtrafficquality.google https://www.google.com",
    // blob: lets the ad loader start its own inline worker; without it
    // worker-src 'self' alone blocks blob workers the loader creates.
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    // PayFast hosted checkout: the Blue Tick form POSTs to the PayFast
    // gateway (host from the backend env PAYFAST_BASE_URL, default
    // ipguat.apps.net.pk, production ipg1.apps.net.pk).
    "form-action 'self' https://*.apps.net.pk",
    "frame-ancestors 'self'",
  ].join('; ');
}

// Share-link lookup for the middleware status decision below.
// Returns { path, permanent } for a confirmed-valid code, null when the
// code is confirmed invalid/expired, or undefined when the API could not
// be reached or its answer could not be trusted (unresolved — the
// caller must answer 503, never 200).
// Status matters: the share API answers a genuinely invalid code with
// HTTP 404 + JSON {success:false} — that is a CONFIRMED invalid code
// (null). Any other failure (5xx, other 4xx, or an unparseable body) is
// UNRESOLVED (undefined): a 500 body also carries success:false and
// must never be read as "invalid".
// Redirect permanence differs by target type (SEO, 2026-12-03 —
// ChatGPT pre-production check). Post/reel destinations are immutable:
// the code maps to a UUID that never changes and is never reassigned,
// and ShareLink has NO expiry column and NO update/delete code path
// (shareService.ts, schema.prisma ShareLink: code, targetType,
// targetId, createdAt only) — so 308 is correct. A profile destination
// is /u/<username>, and usernames CAN change (graduated change ladder
// with cooldown, backend userService.ts), so a cached 308 could keep
// pointing at a renamed username — or at a username later taken by
// someone else. Profile links therefore use a temporary 302.
type ShareTarget = { path: string; permanent: boolean };

async function resolveShareTarget(
  code: string,
): Promise<ShareTarget | null | undefined> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(`${API_URL}/api/share/${encodeURIComponent(code)}`, {
        signal: controller.signal,
        cache: 'no-store',
      });
      let result: any = null;
      try {
        result = await res.json();
      } catch {
        return undefined;
      }
      if (!result?.success) {
        return res.status === 404 ? null : undefined;
      }
      if (!res.ok) return undefined;
      if (result.data?.type === 'profile') {
        return { path: `/u/${result.data.username}`, permanent: false };
      }
      if (result.data?.type === 'reel') {
        return { path: `/reel/${result.data.reelId}`, permanent: true };
      }
      if (result.data?.type === 'post') {
        return { path: `/post/${result.data.postId}`, permanent: true };
      }
      return null;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return undefined;
  }
}

// Tag-emptiness check for the middleware status decision below.
// Returns true when the API positively confirms the tag has no visible
// posts or reels, false when it has any, or null when the API could not
// be reached (unresolved — the caller must answer 503, never 200).
// A non-2xx here genuinely means API failure: the tag endpoint never
// 404s for an unknown tag, it returns 200 with empty arrays
// (backend tagService.getTagContent). The viewer's cookies are
// forwarded so a logged-in viewer sees exactly what the browser would
// show them.
async function isTagEmpty(
  tag: string,
  cookieHeader: string | null,
): Promise<boolean | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(`${API_URL}/api/tags/${encodeURIComponent(tag)}`, {
        signal: controller.signal,
        ...(cookieHeader ? { headers: { cookie: cookieHeader } } : {}),
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.success) return null;
      const posts = Array.isArray(data?.data?.posts) ? data.data.posts : [];
      const reels = Array.isArray(data?.data?.reels) ? data.data.reels : [];
      return posts.length === 0 && reels.length === 0;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

// Existence check for the middleware status decisions below (SEO,
// 2026-12-09, Fix 3 N1). Returns 'found' when the API answers 2xx,
// 'missing' when it positively answers 404, or 'error' when the lookup
// could not be resolved (other non-2xx, timeout, exception) — the
// caller must answer 503 for 'error', never 200. Cookies are
// forwarded so a logged-in viewer's check matches what the browser
// would show them.
async function fetchStatus(
  url: string,
  cookieHeader: string | null,
): Promise<'found' | 'missing' | 'error'> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        ...(cookieHeader ? { headers: { cookie: cookieHeader } } : {}),
        cache: 'no-store',
      });
      if (res.status === 404) return 'missing';
      if (!res.ok) return 'error';
      return 'found';
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return 'error';
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Minimal static 404 page for the middleware status decisions below.
// The app has no custom not-found.tsx, so this carries the same plain
// message the page used to render — now with the correct 404 status.
function staticNotFound(message: string): NextResponse {
  const res = new NextResponse(
    `<!doctype html><html><head><title>Not found | Frianzo</title><meta name="robots" content="noindex"></head><body><p style="padding:2rem;text-align:center;color:#64748b;font-family:system-ui,sans-serif">${escapeHtml(message)}</p></body></html>`,
    { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } },
  );
  res.headers.set('Strict-Transport-Security', 'max-age=31536000');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'SAMEORIGIN');
  return res;
}

// Minimal static 503 page for the middleware status decisions below.
// An UNRESOLVED lookup (API timeout/failure) is a temporary error, not
// a missing page and not a page at all: Google retries a 503 and does
// not index the response, while a 200 on an unvalidated page recreates
// the soft-404 problem this fix exists to remove (ChatGPT
// pre-production check, 2026-12-03). Retry-After tells crawlers and
// browsers when to come back.
function staticServiceUnavailable(message: string): NextResponse {
  const res = new NextResponse(
    `<!doctype html><html><head><title>Temporarily unavailable | Frianzo</title><meta name="robots" content="noindex"></head><body><p style="padding:2rem;text-align:center;color:#64748b;font-family:system-ui,sans-serif">${escapeHtml(message)}</p></body></html>`,
    {
      status: 503,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'Retry-After': '60',
      },
    },
  );
  res.headers.set('Strict-Transport-Security', 'max-age=31536000');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'SAMEORIGIN');
  return res;
}

// Link-preview bots (SEO, 2026-12-09, Fix 4): WhatsApp, Facebook,
// X/Twitter, LinkedIn, Telegram, Slack, Discord, Pinterest, VK,
// Skype and Reddit fetch a shared URL to build a preview card. They
// read the OG tags on the FIRST response they get and do not reliably
// follow the redirect chain a short link answers today (apex 301 ->
// www, then 308 -> target), so a shared /s/ link shows as a bare URL
// with no card (owner screenshot, WhatsApp, 2026-12-09). These bots
// therefore get a 200 HTML page carrying the TARGET's OG tags on the
// shared URL itself, plus a meta-refresh / JS redirect so a human who
// lands on it still reaches the content. Real browsers keep the direct
// 308/302 redirect below, unchanged. Matched by substring on the
// lower-cased UA: every bot here advertises a stable product token.
// Googlebot is intentionally NOT in this list — it follows the 308 to
// the target page, which is the canonical URL that should be indexed.
const LINK_PREVIEW_BOT_TOKENS = [
  'whatsapp',
  'facebookexternalhit',
  'facebookcatalog',
  'twitterbot',
  'linkedinbot',
  'telegrambot',
  'slackbot',
  'discordbot',
  'pinterestbot',
  'vkshare',
  'skypeuripreview',
  'redditbot',
];

function isLinkPreviewBot(userAgent: string | null): boolean {
  if (!userAgent) return false;
  const ua = userAgent.toLowerCase();
  return LINK_PREVIEW_BOT_TOKENS.some((token) => ua.includes(token));
}

// The canonical site origin for OG URLs (the target pages use the
// same constant).
const SITE_URL = 'https://www.frianzo.online';

function absoluteShareUrl(value: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  return `${SITE_URL}${value.startsWith('/') ? '' : '/'}${value}`;
}

// Small copies of the target pages' metadata helpers
// (src/app/post/[id]/page.tsx, src/app/reel/[id]/page.tsx): the card
// must match the target page exactly, and middleware cannot import
// page modules (Edge runtime). Keep them in sync with the pages.
function sharePreviewDescription(value: unknown) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 160);
}

function sharePreviewDate(value: unknown) {
  const date = new Date(String(value || ''));
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function sharePreviewFirstLine(value: unknown) {
  const line = String(value || '')
    .split(/\r?\n/)
    .map((part) => part.trim())
    .find(Boolean);
  return (line || '').slice(0, 120);
}

type ShareOgCard = {
  title: string;
  description: string;
  image: string; // absolute URL
  imageAlt: string;
  type: string; // og:type
  url: string; // canonical target URL (www)
  targetPath: string;
  videoUrl?: string;
  twitterCard: 'summary' | 'summary_large_image';
};

// Builds the OG card for a /s/<code> link as a link-preview bot
// would see it — the SAME title/description/image rules the target
// page's generateMetadata uses, so the card matches the page exactly.
// Returns the card, 'not-found' when the code is confirmed invalid or
// the target is confirmed gone, or 'unavailable' when a lookup could
// not be resolved. Never returns a card for content that could not be
// positively confirmed: a failed target fetch is 'unavailable' (503),
// never a 200 with guessed tags.
// Privacy rules mirror the target pages: a non-public post gets the
// generic card (no caption, no image beyond the logo); a private
// author's reel 404s on the public endpoint, so it is 'not-found';
// a private profile keeps the name/bio/photo card the /u/ page itself
// serves (only robots change there), so the preview matches it.
async function fetchSharePreview(
  code: string,
): Promise<ShareOgCard | 'not-found' | 'unavailable'> {
  const target = await resolveShareTarget(code);
  if (target === null) return 'not-found';
  if (!target) return 'unavailable';
  const targetUrl = `${SITE_URL}${target.path}`;
  const logoUrl = `${SITE_URL}/logo.png`;

  // One shared fetch: 3 s timeout, no cookies (guest view — bots
  // carry no session, and the public endpoints return exactly what a
  // guest sees), no-store. 404 is a confirmed-gone target;
  // anything else non-2xx / timeout / unparseable is unresolved.
  const fetchTarget = async (url: string) => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (res.status === 404) return 'not-found' as const;
        if (!res.ok) return 'unavailable' as const;
        try {
          return await res.json();
        } catch {
          return 'unavailable' as const;
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      return 'unavailable' as const;
    }
  };

  if (target.path.startsWith('/post/')) {
    const id = target.path.slice('/post/'.length);
    const result = await fetchTarget(
      `${API_URL}/api/posts/${encodeURIComponent(id)}`,
    );
    if (result === 'not-found') return 'not-found';
    if (result === 'unavailable') return 'unavailable';
    const post = result?.success ? result.data?.post ?? null : null;
    if (!post) return 'unavailable';
    if (post.visibility && post.visibility !== 'public') {
      return {
        title: 'Post | Frianzo',
        description: 'View a post on Frianzo.',
        image: logoUrl,
        imageAlt: 'Frianzo logo',
        type: 'article',
        url: targetUrl,
        targetPath: target.path,
        twitterCard: 'summary',
      };
    }
    const authorName =
      post.author?.displayName || post.author?.username || 'Frianzo user';
    const title = `${sharePreviewFirstLine(post.content || post.caption).slice(0, 100) || `Post by ${authorName} on ${sharePreviewDate(post.createdAt)}`} | Frianzo`;
    return {
      title,
      description:
        sharePreviewDescription(post.content || post.caption) ||
        `A post by ${authorName} on Frianzo.`,
      image: post.imageUrl ? absoluteShareUrl(post.imageUrl) : logoUrl,
      imageAlt: `Post by ${authorName}`,
      type: 'article',
      url: targetUrl,
      targetPath: target.path,
      twitterCard: post.imageUrl ? 'summary_large_image' : 'summary',
    };
  }

  if (target.path.startsWith('/reel/')) {
    const id = target.path.slice('/reel/'.length);
    const result = await fetchTarget(
      `${API_URL}/api/reels/${encodeURIComponent(id)}/public`,
    );
    if (result === 'not-found') return 'not-found';
    if (result === 'unavailable') return 'unavailable';
    const reel = result?.success ? result.data?.reel ?? null : null;
    if (!reel) return 'unavailable';
    const authorName =
      reel.author?.displayName || reel.author?.username || 'Frianzo user';
    const title = `${sharePreviewFirstLine(reel.caption).slice(0, 100) || `Reel by ${authorName} on ${sharePreviewDate(reel.createdAt)}`} | Frianzo`;
    return {
      title,
      description:
        sharePreviewDescription(reel.caption) ||
        `Watch this reel by ${authorName} on Frianzo.`,
      image: reel.thumbnailUrl ? absoluteShareUrl(reel.thumbnailUrl) : logoUrl,
      imageAlt: `Reel by ${authorName}`,
      type: 'video.other',
      url: targetUrl,
      targetPath: target.path,
      videoUrl: reel.videoUrl ? absoluteShareUrl(reel.videoUrl) : undefined,
      twitterCard: reel.thumbnailUrl ? 'summary_large_image' : 'summary',
    };
  }

  // Profile target: /u/<username>.
  const username = target.path.slice('/u/'.length);
  const result = await fetchTarget(
    `${API_URL}/api/users/${encodeURIComponent(username)}`,
  );
  if (result === 'not-found') return 'not-found';
  if (result === 'unavailable') return 'unavailable';
  const profile = result?.success ? result.data?.user ?? null : null;
  if (!profile) return 'unavailable';
  const displayName = profile.displayName || profile.username || username;
  const handle = profile.username || username;
  return {
    title: `${displayName} (@${handle}) | Frianzo`,
    description: profile.bio
      ? String(profile.bio).slice(0, 160)
      : `${displayName} (@${handle}) on Frianzo. Discover posts, photos, reels and updates.`,
    image: profile.profilePictureUrl
      ? absoluteShareUrl(profile.profilePictureUrl)
      : logoUrl,
    imageAlt: `${displayName} profile photo`,
    type: 'profile',
    url: `${SITE_URL}/u/${encodeURIComponent(handle)}`,
    targetPath: target.path,
    twitterCard: 'summary',
  };
}

// Escape a value for a double-quoted JavaScript string (the redirect
// script below). escapeHtml alone is not enough: a backslash or a
// quote would break out of the string.
function escapeJs(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r');
}

// Minimal static 200 page carrying a share target's OG tags for
// link-preview bots (see isLinkPreviewBot). The bot reads the tags
// from this FIRST response; a human who lands here is sent on to the
// target by meta refresh + JS, with a plain link as the last resort.
// Canonical + noindex point crawlers at the target page: the /s/ URL
// itself must never be indexed. Security headers match the static
// 404/503 pages; no CSP is set because this page has no external
// resources and its one inline script must run.
function staticSharePreview(card: ShareOgCard): NextResponse {
  const title = escapeHtml(card.title);
  const description = escapeHtml(card.description);
  const image = escapeHtml(card.image);
  const imageAlt = escapeHtml(card.imageAlt);
  const url = escapeHtml(card.url);
  const type = escapeHtml(card.type);
  const video = card.videoUrl
    ? `<meta property="og:video" content="${escapeHtml(card.videoUrl)}"><meta property="og:video:type" content="video/mp4">`
    : '';
  const res = new NextResponse(
    `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>` +
      `<meta name="description" content="${description}">` +
      `<link rel="canonical" href="${url}">` +
      `<meta name="robots" content="noindex">` +
      `<meta property="og:type" content="${type}">` +
      `<meta property="og:url" content="${url}">` +
      `<meta property="og:title" content="${title}">` +
      `<meta property="og:description" content="${description}">` +
      `<meta property="og:site_name" content="Frianzo">` +
      `<meta property="og:image" content="${image}">` +
      `<meta property="og:image:alt" content="${imageAlt}">${video}` +
      `<meta name="twitter:card" content="${card.twitterCard}">` +
      `<meta name="twitter:title" content="${title}">` +
      `<meta name="twitter:description" content="${description}">` +
      `<meta name="twitter:image" content="${image}">` +
      `<meta http-equiv="refresh" content="0; url=${url}">` +
      `<script>location.replace("${escapeJs(card.url)}");</script>` +
      `</head><body><p style="padding:2rem;text-align:center;color:#64748b;font-family:system-ui,sans-serif">Continue to <a href="${url}">${title}</a></p></body></html>`,
    { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } },
  );
  res.headers.set('Strict-Transport-Security', 'max-age=31536000');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'SAMEORIGIN');
  return res;
}

// Android WebView detection (2026-12-03, ChatGPT round-3 check): the
// default Android WebView UA carries "wv" as a STANDALONE token, e.g.
// "(Linux; Android 13; TECNO SPARK 20 Pro+ Build/TP1A.220624.014; wv)
// AppleWebKit/537.36 ...". Match it as a token, not a substring: "wv"
// must be bounded on both sides by a non-alphanumeric character (or
// the start/end of the string), so "SomeWvToken" or "wvxyz" in some
// other product token does NOT exempt a request. Case-insensitive.
// (JS regex: with the /i flag, [^a-z0-9] also excludes A-Z.) A false
// positive only keeps traffic on the apex (harmless); a false negative
// would redirect the app.
const WEBVIEW_UA_TOKEN = /(?:^|[^a-z0-9])wv(?:[^a-z0-9]|$)/i;

function isAndroidWebView(userAgent: string | null): boolean {
  if (!userAgent) return false;
  return WEBVIEW_UA_TOKEN.test(userAgent);
}

export async function middleware(request: NextRequest) {
  // Canonical host (SEO, 2026-12-03): the apex domain frianzo.online
  // serves the same site as www with no redirect, so Google sees every
  // page twice with self-referencing relative canonicals — GSC "Duplicate
  // without user-selected canonical" (279 URLs, the biggest exclusion
  // group). Redirect the apex to www permanently, preserving path and
  // query. Only the exact apex host is redirected (localhost and preview
  // hosts are untouched). This runs before the nonce/CSP work below.
  //
  // WebView exemption (2026-12-03, zero-risk): the native Android app
  // loads the apex origin in a WebView, and localStorage / IndexedDB /
  // service-worker caches are scoped per origin — they do NOT move to
  // www. Redirecting the app would reset its cached feed, cached reel
  // videos, theme, chat wallpapers and other on-device state (login
  // itself is safe: the session cookie is Domain=.frianzo.online, so
  // it is sent to both hosts). The app's WebView always sends the
  // default UA, which contains the "wv" token — Chrome for Android
  // never does, and the app never sets a custom UA (verified in
  // MainActivity.kt; minSdk 24 = Android 7+, so every supported device
  // sends "wv", and Android 16 UA reduction preserves it). The match
  // is boundary-aware and case-insensitive (see isAndroidWebView
  // below): "wv" must appear as a standalone token, so "SomeWvToken"
  // or "wvxyz" in some other product token does NOT exempt a request.
  // A false positive only keeps some non-Google traffic on the apex
  // (harmless), while a false negative would redirect the app.
  // Googlebot's UA has no "wv", so the SEO fix is unaffected — Google
  // still gets the 301 and consolidates on www. (X-Requested-With is
  // NOT used as a signal: Google deprecated it for WebView in 2023
  // and it is no longer sent unless the app opts in.)
  const host =
    request.headers.get('host')?.split(':')[0] ?? request.nextUrl.hostname;
  const isWebView = isAndroidWebView(request.headers.get('user-agent'));
  // Android App Links verification fetches
  // https://frianzo.online/.well-known/assetlinks.json from the exact
  // host the manifest declares (apex) — a 301 to www would break
  // re-verification for new installs, so /.well-known/ is never
  // redirected. The file is served by this same deployment on both
  // hosts and carries no indexed content, so the SEO fix is
  // unaffected. (2026-12-03, ChatGPT round-3 deep-link check.)
  const isWellKnown = request.nextUrl.pathname.startsWith('/.well-known/');
  const { pathname } = request.nextUrl;
  // Link-preview cards for /s/ short links (SEO, 2026-12-09, Fix 4):
  // a bot asking for /s/<code> gets the target's OG tags on the FIRST
  // response (see fetchSharePreview / staticSharePreview above).
  // Runs FIRST, before the trailing-slash strip and the apex -> www
  // 301 below, so the bot never has to follow the redirect chain to
  // reach the tags — that chain is exactly why WhatsApp showed no card
  // (owner screenshot, 2026-12-09). Real browsers fall through to the
  // 308/302 redirect below, unchanged. Dead codes still 404 and
  // unresolved lookups still 503, never a 200 with wrong tags.
  if (
    pathname.startsWith('/s/') &&
    pathname.length > 3 &&
    isLinkPreviewBot(request.headers.get('user-agent'))
  ) {
    let code = '';
    try {
      code = decodeURIComponent(pathname.slice(3).split('/')[0]);
    } catch {
      code = '';
    }
    if (code) {
      const preview = await fetchSharePreview(code);
      if (preview === 'not-found') {
        return staticNotFound('This link is invalid or has expired.');
      }
      if (preview === 'unavailable') {
        return staticServiceUnavailable(
          'This link is temporarily unavailable. Please try again in a moment.',
        );
      }
      return staticSharePreview(preview);
    }
  }
  // Trailing-slash normalisation (SEO, 2026-12-08 — ChatGPT review of
  // Fix 1). next.config.js sets skipTrailingSlashRedirect, so the
  // built-in 308 (/:path+/ -> /:path+) no longer runs before middleware;
  // the slash is stripped here instead, combined with the apex -> www
  // redirect into ONE hop: apex /blog/ -> 301
  // https://www.frianzo.online/blog (slash stripped, query preserved).
  // www / localhost / WebView keep the same 308 to the slash-less path
  // on the same host they had from the built-in redirect. The root "/"
  // is never stripped. The WebView and /.well-known/ exemptions still
  // apply: a WebView request stays on the apex host (308 to the
  // slash-less apex path), and /.well-known/ is never redirected to www.
  if (pathname.length > 1 && pathname.endsWith('/')) {
    const cleanPath = pathname.replace(/\/+$/, '') || '/';
    // Build the target with the plain WHATWG URL, NOT
    // request.nextUrl.clone(): NextURL re-adds a trailing slash in
    // toString() when the ORIGINAL url had one (its internal
    // trailingSlash flag, parsed in analyze(), survives a pathname
    // assignment — formatNextPathnameInfo re-appends '/'), so a cloned
    // NextURL would redirect back to the slashed URL and loop.
    const url = new URL(request.url);
    url.pathname = cleanPath;
    if (host === 'frianzo.online' && !isWebView && !isWellKnown) {
      url.hostname = 'www.frianzo.online';
      url.protocol = 'https:';
      url.port = '';
      return NextResponse.redirect(url, 301);
    }
    return NextResponse.redirect(url, 308);
  }
  if (host === 'frianzo.online' && !isWebView && !isWellKnown) {
    const url = request.nextUrl.clone();
    url.hostname = 'www.frianzo.online';
    url.protocol = 'https:';
    url.port = '';
    return NextResponse.redirect(url, 301);
  }

  // Dead marketing routes (SEO, 2026-12-09, Fix 3 N5): /monetization
  // and /explore both 404 today. /monetization moves to its real
  // settings page; /explore has no page (the home feed is the discovery
  // surface) and goes home.
  if (pathname === '/monetization') {
    return NextResponse.redirect(new URL('/settings-menu/monetization', request.url), 301);
  }
  if (pathname === '/explore') {
    return NextResponse.redirect(new URL('/', request.url), 301);
  }

  // 404 / redirect / 503 statuses for /s/ and /tag/ (SEO, 2026-12-03): the
  // root loading.tsx streams every dynamic page as 200 before the page
  // renders, so notFound() and redirect() inside a page can only change
  // the streamed CONTENT, never the status — Google would keep seeing
  // soft 404s (verified in staging: 404 page content served as 200).
  // These two routes therefore decide their status here, before any
  // rendering. A CONFIRMED invalid code / CONFIRMED empty tag returns
  // 404; an UNRESOLVED lookup (API timeout/failure) returns 503 with
  // Retry-After — never a 200 page, which would recreate the soft-404
  // problem. The pages keep their own notFound()/redirect() as a
  // fallback for prefetch requests (which skip middleware).
  if (pathname.startsWith('/s/') && pathname.length > 3) {
    const code = decodeURIComponent(pathname.slice(3).split('/')[0]);
    if (code) {
      const target = await resolveShareTarget(code);
      if (target) {
        return NextResponse.redirect(
          new URL(target.path, request.url),
          target.permanent ? 308 : 302,
        );
      }
      if (target === null) {
        return staticNotFound('This link is invalid or has expired.');
      }
      return staticServiceUnavailable(
        'This link is temporarily unavailable. Please try again in a moment.',
      );
    }
  }
  if (pathname.startsWith('/tag/') && pathname.length > 5) {
    const tag = decodeURIComponent(pathname.slice(5).split('/')[0]).replace(/^#/, '');
    if (tag) {
      const empty = await isTagEmpty(tag, request.headers.get('cookie'));
      if (empty === true) {
        return staticNotFound(`No posts yet for #${tag}.`);
      }
      if (empty === null) {
        return staticServiceUnavailable(
          'Tags are temporarily unavailable. Please try again in a moment.',
        );
      }
    }
  }

  // 404 / 503 statuses for dead /u/, /reel/ and /post/ URLs (SEO,
  // 2026-12-09, Fix 3 N1): the same soft-404 problem as /s/ and /tag/
  // above — dead profiles, reels and posts stream an empty shell as
  // 200. The check runs ONLY when no session cookie is present: a
  // logged-in viewer may legitimately see a private author's reel or
  // post, and Googlebot never carries a session, so crawlers are
  // always checked. A CONFIRMED missing target returns 404; an
  // UNRESOLVED lookup returns 503 with Retry-After — never a 200.
  // The pages keep their own notFound() as a fallback for prefetch
  // requests (which skip middleware).
  const hasSessionCookie = !!(
    request.cookies.get('vynzo_auth_token') || request.cookies.get('vynzo_token')
  );
  if (!hasSessionCookie) {
    if (pathname.startsWith('/u/') && pathname.length > 3) {
      const username = decodeURIComponent(pathname.slice(3).split('/')[0]);
      if (username) {
        const status = await fetchStatus(
          `${API_URL}/api/users/${encodeURIComponent(username)}`,
          request.headers.get('cookie'),
        );
        if (status === 'missing') {
          return staticNotFound('This profile does not exist.');
        }
        if (status === 'error') {
          return staticServiceUnavailable(
            'Profiles are temporarily unavailable. Please try again in a moment.',
          );
        }
      }
    }
    if (pathname.startsWith('/reel/') && pathname.length > 6) {
      const id = decodeURIComponent(pathname.slice(6).split('/')[0]);
      if (id) {
        const status = await fetchStatus(
          `${API_URL}/api/reels/${encodeURIComponent(id)}/public`,
          request.headers.get('cookie'),
        );
        if (status === 'missing') {
          return staticNotFound('This reel does not exist.');
        }
        if (status === 'error') {
          return staticServiceUnavailable(
            'Reels are temporarily unavailable. Please try again in a moment.',
          );
        }
      }
    }
    if (pathname.startsWith('/post/') && pathname.length > 6) {
      const id = decodeURIComponent(pathname.slice(6).split('/')[0]);
      if (id) {
        const status = await fetchStatus(
          `${API_URL}/api/posts/${encodeURIComponent(id)}`,
          request.headers.get('cookie'),
        );
        if (status === 'missing') {
          return staticNotFound('This post does not exist.');
        }
        if (status === 'error') {
          return staticServiceUnavailable(
            'Posts are temporarily unavailable. Please try again in a moment.',
          );
        }
      }
    }
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');

  const requestHeaders = new Headers(request.headers);
  // Next.js reads this header and adds the nonce to its own inline
  // hydration scripts. src/app/layout.tsx reads the same value and puts
  // it on the two inline scripts there (theme init + boot watchdog).
  requestHeaders.set('x-nonce', nonce);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', buildCsp(nonce));
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('Strict-Transport-Security', 'max-age=31536000');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  // camera/microphone stay (self) so the /reels/camera page keeps working;
  // cross-origin ad iframes get nothing. No browser geolocation is used.
  response.headers.set('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  return response;
}

export const config = {
  matcher: [
    {
      source:
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map)$).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
