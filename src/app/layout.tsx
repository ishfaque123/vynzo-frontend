import './globals.css';
import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import Shell from '@/components/Shell';
import ThemeProvider from '@/components/ThemeProvider';
import { FollowProvider } from '@/contexts/FollowContext';
import OfflineServiceWorker from '@/components/OfflineServiceWorker';
import { AdsterraSocialBar, AdsterraInterstitial } from '@/components/Adsterra';
import { AdsterraPopunderLayoutTrigger } from '@/components/AdsterraPopunderTrigger';
import AppReadySignal from '@/components/AppReadySignal';
import { fetchSeoSettings } from '@/lib/api/settingsApi';

const SITE_URL = 'https://www.frianzo.online';
const SITE_NAME = 'Frianzo';
const DEFAULT_TITLE = 'Frianzo - Social Network to Connect, Share & Discover';
const DEFAULT_DESCRIPTION =
  'Frianzo is a social network for sharing posts, photos, stories and reels, discovering people, following profiles, and connecting through comments and messages.';
const DEFAULT_KEYWORDS =
  'Frianzo, social network, social media, share photos, share posts, stories, reels, connect with friends, discover people';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchSeoSettings();

  const title = settings?.seoTitle || DEFAULT_TITLE;
  const description = settings?.seoDescription || DEFAULT_DESCRIPTION;
  const keywords = settings?.seoKeywords || DEFAULT_KEYWORDS;

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: title,
      template: '%s | Frianzo',
    },
    description,
    keywords,
    applicationName: SITE_NAME,
    authors: [{ name: SITE_NAME, url: SITE_URL }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    alternates: {
      canonical: './',
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
    icons: {
      icon: [{ url: '/icon.png', type: 'image/png' }],
      apple: [{ url: '/icon.png' }],
    },
    openGraph: {
      type: 'website',
      url: SITE_URL,
      siteName: SITE_NAME,
      title,
      description,
      locale: 'en_US',
      images: [
        {
          url: '/logo.png',
          width: 512,
          height: 512,
          alt: 'Frianzo logo',
        },
      ],
    },
    twitter: {
      card: 'summary',
      title,
      description,
      images: ['/logo.png'],
    },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: '#2563eb',
};

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/logo.png`,
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      publisher: { '@id': `${SITE_URL}/#organization` },
      inLanguage: 'en',
    },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // CSP nonce (set by src/middleware.ts as the x-nonce request header).
  // The two inline scripts below carry it so they still run under the
  // strict Content-Security-Policy; Next.js also applies it to its own
  // hydration scripts.
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html lang="en">
      <head>
        <script
          nonce={nonce}
          // Render-blocking theme init: applies the `dark` class before first
          // paint so cold starts never flash a white page. Mirrors
          // ThemeProvider's logic (localStorage `vynzo_theme`, else the OS
          // color-scheme preference). ThemeProvider's own effect is
          // idempotent with this.
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('vynzo_theme');var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();",
          }}
        />
        <script
          nonce={nonce}
          // Boot watchdog (2026-11-18 blank-screen fix): if the app bundle
          // fails to boot — e.g. a phone WebView still holds a stale cached
          // shell whose script chunks no longer exist after a deploy — the
          // page renders as an empty dark screen and never recovers (the
          // native app's load-error page only covers network failures, and
          // its loading overlay hides on onPageFinished). This inline script
          // is not part of the bundle, so it still runs in that state: after
          // 12s, if the body has no text and almost no elements, it clears
          // the service worker + caches and reloads ONCE per session.
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{setTimeout(function(){try{var KEY='frianzo_boot_heal';if(sessionStorage.getItem(KEY))return;var text=document.body?(document.body.innerText||'').trim():'';if(text.length>0)return;if(document.querySelectorAll('body *').length>10)return;sessionStorage.setItem(KEY,'1');var done=false;var go=function(){if(done)return;done=true;try{location.reload();}catch(e){}};var tasks=[];if('serviceWorker' in navigator){tasks.push(navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.map(function(r){return r.unregister();}));}).catch(function(){}));}if(window.caches&&caches.keys){tasks.push(caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k);}));}).catch(function(){}));}if(tasks.length){Promise.all(tasks).then(go,go);setTimeout(go,1500);}else{go();}}catch(e){}},12000);}catch(e){}})();",
          }}
        />
        <script
          nonce={nonce}
          // Chunk/CSS self-heal (2026-12-22): if the app is already open
          // and a deploy replaces the hashed chunk files, opening a page
          // that was not loaded yet fails with ChunkLoadError / "Failed to
          // fetch dynamically imported module" and the page stays white
          // until the user reopens the app. Same for the hashed CSS file:
          // if it 404s or the network drops, the page renders completely
          // unstyled (huge serif text, no design) and stays that way.
          // The boot watchdog above cannot see either case (the body
          // already has text). This inline listener is not part of the
          // bundle, matches ONLY chunk-load signatures and our own
          // stylesheet failures (never a generic API "Failed to fetch"),
          // and reloads at most once per 60 seconds so a broken deploy
          // or offline state can never cause a reload loop. The CSS
          // link sits before this script in <head>, so its error event
          // can fire before the listener exists; the DOMContentLoaded
          // probe covers that: Tailwind preflight zeroes the body
          // margin, so a non-zero margin means the CSS never applied.
          // DOMContentLoaded only fires after stylesheets settle
          // (applied or failed), so a merely slow CSS cannot trip it.
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var KEY='frianzo_chunk_reload_at';var SIG=['ChunkLoadError','Loading chunk','Failed to fetch dynamically imported module','Importing a module script failed','error loading dynamically imported module'];function isChunk(m){if(!m)return false;m=String(m);for(var i=0;i<SIG.length;i++){if(m.indexOf(SIG[i])!==-1)return true;}return false;}function heal(){try{var now=Date.now();var last=0;try{last=parseInt(sessionStorage.getItem(KEY)||'0',10)||0;}catch(e){}if(now-last<60000)return;try{sessionStorage.setItem(KEY,String(now));}catch(e){}location.reload();}catch(e){}}window.addEventListener('error',function(ev){try{var t=ev&&ev.target;if(t&&t.tagName==='SCRIPT'&&t.src&&t.src.indexOf('/_next/static/chunks/')!==-1){heal();return;}if(t&&t.tagName==='LINK'&&t.rel==='stylesheet'&&t.href&&t.href.indexOf('/_next/static/css/')!==-1){heal();return;}var m=(ev&&(ev.message||(ev.error&&(ev.error.name+' '+ev.error.message))))||'';if(isChunk(m))heal();}catch(e){}},true);window.addEventListener('unhandledrejection',function(ev){try{var r=ev&&ev.reason;var m=r?((r.name||'')+' '+(r.message||r)):'';if(isChunk(m))heal();}catch(e){}});function probe(){try{if(!document.body)return;var m=window.getComputedStyle(document.body).marginTop;if(m&&m!=='0px')heal();}catch(e){}}if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',probe);}else{probe();}}catch(e){}})();",
          }}
        />
        <script
          // Google AdSense site-verification / loader script. This MUST live
          // in the root layout <head> so it is present in the served HTML of
          // every page (including the homepage). It previously existed only
          // inside <AdUnit>, which loads it client-side via next/script and
          // renders only inside the logged-in feed — so Google's review
          // crawler never found the code in the site's HTML and rejected the
          // site. Do not move this back into a component.
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8689135580842158"
          crossOrigin="anonymous"
        />
        {/*
          Monetag site-ownership verification meta tag (2026-12-08, site ID
          3611830). Verification ONLY — no Monetag ad code is installed and
          no Monetag format is enabled. File verification was not possible:
          Monetag's file is named sw.js, which is already the site's own
          service worker (frianzo-shell-v4); overwriting it would break
          offline shell caching and the black-screen boot watchdog.
        */}
        <meta name="monetag" content="a42b1c9014b1d051b8d7787415a91e1c" />
      </head>
      <body>
        <OfflineServiceWorker />
        <AppReadySignal />
        <ThemeProvider>
          <FollowProvider>
            <Shell>{children}</Shell>
          </FollowProvider>
        </ThemeProvider>
        {/* Adsterra Social Bar slot (placement 31872374) — SEPARATE from the
            AdSense loader in <head> above; do not merge the two. Mounted
            once here (re-enabled 2026-12-03 23:59 on the owner's order);
            the component itself restricts the bar to public routes
            (/, /blog, /about, /help, /reels) so it can never appear on
            chat/DM, settings, admin or auth screens. Renders nothing
            until the real snippet is in src/lib/adsterraSnippets.ts and
            the panel unit is Active. */}
        <AdsterraSocialBar />
        {/* Adsterra Interstitial (placement 32753911, "Social Bar
            Interstitial") — installed 2026-12-10 on the owner's urgent
            order ("Website pr lga doo"). Standalone panel code; mounted
            once here right above </body>, as the panel instructs. The
            component itself gates on signed-in users and the same route
            allow-list as the Popunder. Renders nothing until the real
            snippet is in src/lib/adsterraSnippets.ts and the panel unit
            is Active. */}
        <AdsterraInterstitial />
        {/* Adsterra Popunder trigger (Popunder_1, placement 32631302,
            owner order 2026-12-08 ~22:57 PKT: Popunder on Feed,
            Notifications, Messages, Reels and Profile — everywhere).
            Mounted once here; the component itself gates on the route
            (Feed, any profile, Reels, Blog, Notifications, Messages,
            Daily Claim, Boost — never creation flows, login, search,
            settings, admin, compose, profile-setup or /s/*), and
            fires only for signed-in users, once per user per Pakistan
            day, on the first genuine pointerdown. Replaces the four
            old per-page mounts and the Monetag Popunder trigger
            (removed with this change — Monetag Popunder is gone). */}
        <AdsterraPopunderLayoutTrigger />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </body>
    </html>
  );
}
