import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import HomeClient from './HomeClient';
import PublicLanding from '@/components/PublicLanding';
import CommunityPosts from '@/components/CommunityPosts';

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
  if (loggedIn) return <HomeClient />;
  // Logged-out loads inside the Android app's WebView must go to /login,
  // never the marketing page: the marketing page has no login button, so
  // an app user landing on it is stuck with no way to sign in. The native
  // side only forces /login at app start; any later cookieless load of /
  // used to get the marketing page (the marketing/login indecision).
  // Android WebViews carry the "; wv" UA marker; regular browsers don't.
  const ua = (await headers()).get('user-agent') || '';
  if (ua.includes('; wv')) redirect('/login');
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(appStructuredData) }}
      />
      <PublicLanding />
      {/* CommunityPosts is awaited directly (not inside <Suspense>): the
      real posts must be in the FIRST HTML a logged-out visitor or a
      crawler receives. Inside Suspense it streams in afterwards, and the
      text fetch Google's reviewer sees showed marketing copy only. */}
      <CommunityPosts />
    </>
  );
}
