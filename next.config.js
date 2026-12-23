/** @type {import('next').NextConfig} */
const nextConfig = {
  // Do not send the X-Powered-By: Next.js header (the live scan shows it
  // present; it advertises the framework to attackers).
  poweredByHeader: false,
  // Trailing-slash normalisation is done in src/middleware.ts, NOT by the
  // built-in redirect (SEO, 2026-12-08 — ChatGPT review of Fix 1).
  // Next.js adds its own 308 (/:path+/ -> /:path+) as a redirect route
  // that runs BEFORE middleware (load-custom-routes.js unshifts it into
  // fsChecker.redirects, and resolve-routes.js runs redirects before the
  // middleware route), so apex /blog/ 308'd to apex /blog and only then
  // got middleware's 301 to www — a two-hop redirect for every
  // trailing-slash apex URL. With skipTrailingSlashRedirect the built-in
  // 308 is gone and middleware strips the slash itself, combining it
  // with the apex -> www redirect into ONE hop (301 to the slash-less
  // www URL). www/localhost/WebView requests keep the same 308 to the
  // slash-less path on the same host. The root "/" is never stripped.
  skipTrailingSlashRedirect: true,
  // Browsers request /favicon.ico directly; the real icon is
  // /icon.png, so serve it there instead of returning a 404.
  async rewrites() {
    return [{ source: '/favicon.ico', destination: '/icon.png' }];
  },
  experimental: {
    // Router cache: revisiting a page within 5 minutes reuses its
    // payload instead of waiting on a fresh server round trip, so
    // back-and-forth navigation (Home <-> Profile) no longer flashes
    // the route loading skeleton on every tap.
    staleTimes: { dynamic: 300, static: 180 },
  },
};

module.exports = nextConfig;
