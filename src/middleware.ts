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

function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    // afders.org: Adsterra Popunder script host (unit 32631302, 2026-12-03).
    // bicea.org is the Adsterra banner/native host.
    `script-src 'self' 'nonce-${nonce}' https://bicea.org https://afders.org https://pagead2.googlesyndication.com https://static.nresystems.com`,
    // 99 inline style={{...}} usages in src/ — React inline styles need
    // 'unsafe-inline' for styles. Inline styles cannot run scripts, so
    // this is the standard, accepted trade-off.
    // fonts.googleapis.com ADDED Dec 4 ~20:13 (Social Bar fix) — the
    // Social Bar template loads Roboto from Google Fonts; the owner's PC
    // console shows the stylesheet
    // https://fonts.googleapis.com/css?family=Roboto:300,400,700&display=swap
    // blocked by style-src. font-src also needs fonts.gstatic.com — the
    // font FILES load from there (confirmed in the Roboto CSS itself).
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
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
    `img-src 'self' blob: ${R2_HOST}${IMG_API} https://bicea.org https://afders.org https://static.nresystems.com https://cdn.show-sb.com https://cdn.cloudpiko.com https://pagead2.googlesyndication.com`,
    `media-src 'self' blob: ${R2_HOST}${IMG_API}`,
    "font-src 'self' https://fonts.gstatic.com",
    `connect-src 'self' ${API_URL} https://bicea.org https://afders.org https://static.nresystems.com https://cdn.show-sb.com https://cdn.cloudpiko.com https://ep1.adtrafficquality.google`,
    // Adsterra ad iframes (bicea.org) + AdSense ad iframes
    // (googleads.g.doubleclick.net — created by the pagead2 loader).
    "frame-src 'self' https://bicea.org https://afders.org https://googleads.g.doubleclick.net https://static.nresystems.com https://cdn.show-sb.com",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    // PayFast hosted checkout: the Blue Tick form POSTs to the PayFast
    // gateway (host from the backend env PAYFAST_BASE_URL, default
    // ipguat.apps.net.pk, production ipg1.apps.net.pk).
    "form-action 'self' https://*.apps.net.pk",
    "frame-ancestors 'self'",
  ].join('; ');
}

export function middleware(request: NextRequest) {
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
