import { cookies } from 'next/headers';
import HomeClient from './HomeClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  // Worldwide positioning: the homepage title and copy must never frame
  // Frianzo as Pakistan-only. Title and description below are the global
  // wording suggested for the homepage (see workspace notes, 2026-11-23);
  // the previous text called it "Pakistan's free social app".
  title: { absolute: 'Frianzo – Posts, Reels & Chat Social App' },
  description:
    'Share posts, watch short reels, and chat with friends on Frianzo. Explore creator guides on frianzo.online and download the free social app for Android.',
  keywords:
    'Frianzo, Frianzo app, free social media app, share reels, share photos, chat app, download Frianzo, social network',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Frianzo – Posts, Reels & Chat Social App',
    description:
      'Free social app: posts, reels, stories, Messenger and more. Download free on Google Play.',
    type: 'website',
    url: 'https://www.frianzo.online/',
    siteName: 'Frianzo',
    images: [{ url: '/logo.png', width: 512, height: 512, alt: 'Frianzo logo' }],
  },
  twitter: {
    card: 'summary',
    title: 'Frianzo – Posts, Reels & Chat Social App',
    description:
      'Free social app: posts, reels, stories, Messenger and more. Download free on Google Play.',
    images: ['/logo.png'],
  },
};

const appStructuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'MobileApplication',
      name: 'Frianzo',
      operatingSystem: 'Android',
      applicationCategory: 'SocialNetworkingApplication',
      downloadUrl: 'https://play.google.com/store/apps/details?id=com.frianzo.app',
      installUrl: 'https://play.google.com/store/apps/details?id=com.frianzo.app',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      author: { '@type': 'Organization', name: 'Frianzo', url: 'https://www.frianzo.online' },
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Is Frianzo free?',
          acceptedAnswer: { '@type': 'Answer', text: 'Yes. Frianzo is completely free to download and use.' },
        },
        {
          '@type': 'Question',
          name: 'Where can I download the Frianzo app?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'You can download the official Frianzo app free on Google Play for Android.',
          },
        },
        {
          '@type': 'Question',
          name: 'What can I do on Frianzo?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Share posts, photos, reels and stories, chat with friends on the built-in Messenger, follow profiles, join conversations, and discover new people through the For You feed.',
          },
        },
        {
          '@type': 'Question',
          name: 'Is Frianzo available in my country?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. The Frianzo app is available on Google Play in 178 countries.',
          },
        },
      ],
    },
  ],
};

export default async function Page() {
  const store = await cookies();
  const loggedIn = !!(store.get('vynzo_auth_token') || store.get('vynzo_token'));
  // SEO, 2026-12-09, Fix 3 N6a: the homepage had no H1. Screen-reader
  // only — no visual change.
  if (loggedIn)
    return (
      <>
        <h1 className="sr-only">Frianzo – Posts, Reels &amp; Chat Social App</h1>
        <HomeClient />
      </>
    );
  // Guest feed, v24 (2026-11-29): the Android app's WebView gets the guest
  // feed like any browser now. The old "; wv" redirect to /login was
  // removed — the v24 shell (frianzo-app) is guest-ready (it starts at the
  // feed and gates prompts on a session), so the app no longer needs the
  // website to send it to /login on cold start.
  // Guest feed, phase 1 (posts only, 2026-11-29): a logged-out browser
  // sees the real feed instead of the marketing landing page. The first
  // page is fetched server-side from the public GET /api/posts endpoint
  // (optionalAuth, no login needed) and passed to HomeClient, so the
  // real posts are in the FIRST HTML a logged-out visitor, a crawler or
  // the AdSense reviewer receives — the same reason CommunityPosts used
  // to be awaited directly here. If that fetch fails, HomeClient loads
  // the feed client-side instead; the page never breaks on it.
  const guestFeed = await getGuestFeedPage();
  // LCP preload (speed fix, 2026-12-06 — step 2a): the first post's
  // photo IS the LCP element (verified live Dec 6 with headless Chrome,
  // Slow 4G: final LCP entry was the first post's medium image). Its URL
  // is preloaded here so the browser starts downloading it with the
  // first HTML instead of after JS hydration. The URL MUST match the
  // <img> SmartImage renders exactly (medium, else full — same rule as
  // feedSrc in PostCard.tsx), or the browser downloads it twice.
  const firstPost = guestFeed?.posts?.[0];
  const firstImageUrl = firstPost?.imageMediumUrl || firstPost?.imageUrl || null;
  return (
    <>
      <h1 className="sr-only">Frianzo – Posts, Reels &amp; Chat Social App</h1>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(appStructuredData) }}
      />
      {firstImageUrl && (
        <link rel="preload" as="image" href={firstImageUrl} fetchPriority="high" />
      )}
      <HomeClient initialPosts={guestFeed?.posts} initialHasMore={guestFeed?.hasMore} />
      {/* Guest intro (SEO refresh, 2026-12-21): server-rendered text and
          internal links below the feed so crawlers and new visitors can
          reach About, Help, Reels and the creator guides from the
          homepage. Signed-in users never see this section. */}
      <section className="mx-auto w-full max-w-xl px-4 pb-10 md:max-w-5xl">
        <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
          What is Frianzo?
        </h2>
        <p className="mb-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
          Frianzo is a free worldwide social app for posts, reels, stories and
          chat. Share photos and short videos, follow creators, message
          friends, and discover new people on the web or in the Android app.
          Read more <a href="/about" className="text-blue-600 underline">about Frianzo</a>,
          watch <a href="/reels" className="text-blue-600 underline">reels</a>, or
          get answers in the <a href="/help" className="text-blue-600 underline">Help Center</a>.
        </p>
        <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
          New creator? Start with our guides on{' '}
          <a href="/blog/how-to-become-an-influencer-from-zero-followers" className="text-blue-600 underline">
            growing from zero followers
          </a>
          ,{' '}
          <a href="/blog/why-social-media-posts-get-no-views" className="text-blue-600 underline">
            why posts get no views
          </a>{' '}
          and{' '}
          <a href="/blog/how-to-use-hashtags-2026" className="text-blue-600 underline">
            how to use hashtags
          </a>
          . More guides are on the{' '}
          <a href="/blog" className="text-blue-600 underline">Frianzo blog</a>.
        </p>
      </section>
    </>
  );
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.frianzo.online';

// Guest-feed cache (speed fix, 2026-12-06 — steps 1a + R2 incremental
// cache): the first page is public and unpersonalised, so it is cached
// for 60 s in the Next.js Data Cache. REQUIREMENT: the Data Cache only
// persists when the adapter has a real backend — here the R2
// incremental cache (open-next.config.ts + the NEXT_INC_CACHE_R2_BUCKET
// binding in wrangler.jsonc). With the default "dummy" cache this
// revalidate would silently do nothing (verified in the adapter source,
// @opennextjs/cloudflare 1.20.6: defineCloudflareConfig() with no
// overrides resolves incrementalCache to "dummy"). The R2 bucket
// `vynzo-frontend-opennext-cache` must exist before deploy.
// Safety: a failed/empty API response is NEVER cached — getGuestFeedPage
// returns null on !res.ok / !success / exception, and HomeClient then
// loads the feed client-side (the pre-existing behaviour). A backend
// outage can therefore never poison the cache with an empty feed.
// Staleness: at most 60 s; one request per minute pays the API wait
// while all others are served from R2.
async function getGuestFeedPage(): Promise<{ posts: any[]; hasMore: boolean } | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(`${API_URL}/api/posts?offset=0`, {
        next: { revalidate: 60 },
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (!json?.success) return null;
      return { posts: json.data?.posts || [], hasMore: !!json.data?.hasMore };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}
