const SITE_URL = 'https://www.frianzo.online';

export const metadata = {
  title: { absolute: 'About Frianzo – Free Worldwide Social App' },
  description: 'Learn about Frianzo — a free worldwide social app for posts, reels, chat, followers and Coins, on the web and on Android.',
  alternates: { canonical: '/about' },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/about`,
    title: { absolute: 'About Frianzo – Free Worldwide Social App' },
    description: 'Learn about Frianzo — a free worldwide social app for posts, reels, chat, followers and Coins, on the web and on Android.',
    siteName: 'Frianzo',
    images: [{ url: '/logo.png', alt: 'Frianzo logo' }],
  },
  twitter: {
    card: 'summary',
    title: { absolute: 'About Frianzo – Free Worldwide Social App' },
    description: 'Learn about Frianzo — a free worldwide social app for posts, reels, chat, followers and Coins, on the web and on Android.',
    images: ['/logo.png'],
  },
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 text-slate-700">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@id': 'https://www.frianzo.online/about',
                '@type': 'AboutPage',
                about: { '@id': 'https://www.frianzo.online/#organization' },
                description: 'Frianzo is a free worldwide social app for posts, reels, chat, followers and Coins, on the web and on Android.',
                name: 'About Frianzo',
                url: 'https://www.frianzo.online/about',
              },
              {
                '@id': 'https://www.frianzo.online/#organization',
                '@type': 'Organization',
                email: 'support@frianzo.online',
                name: 'Frianzo',
                sameAs: ['https://play.google.com/store/apps/details?id=com.frianzo.app'],
                url: 'https://www.frianzo.online',
              },
            ],
          }),
        }}
      />
      <h1 className="mb-4 text-2xl font-bold text-slate-900">About Frianzo</h1>

      <p className="mb-4">
        Frianzo is a free worldwide social app for posts, reels, stories and chat.
        People share photos and short videos, follow creators, message friends, and
        earn Coins — on the web and on Android. New here? Start with{' '}
        <a href="/blog/getting-started-with-frianzo" className="text-blue-600 underline">
          Getting Started with Frianzo
        </a>
        , watch <a href="/reels" className="text-blue-600 underline">reels</a>, or
        browse the <a href="/help" className="text-blue-600 underline">Help Center</a>.
      </p>

      <h2 className="mt-8 mb-2 text-lg font-semibold text-slate-900">Our Mission</h2>
      <p className="mb-4">
        Social media should feel personal, not noisy. Our mission is to give everyone a simple,
        respectful space to share what matters — with the people who matter. We focus on genuine
        interaction over vanity metrics: meaningful posts, real conversations, and communities
        built on trust.
      </p>

      <h2 className="mt-8 mb-2 text-lg font-semibold text-slate-900">What You Can Do on Frianzo</h2>
      <ul className="mb-4 list-disc pl-5 space-y-2">
        <li>
          <strong>Share posts &amp; photos</strong> — publish text updates and photos with your
          followers, and react and comment on what others share.
        </li>
        <li>
          <strong>Create reels</strong> — shoot or upload short vertical videos, trim them, pick a
          cover frame, apply filters, and publish to the reels feed.
        </li>
        <li>
          <strong>Post stories</strong> — share quick updates and moments that stay fresh and easy
          to discover.
        </li>
        <li>
          <strong>Build your profile</strong> — add a photo, cover image, and bio so people can
          discover who you are.
        </li>
        <li>
          <strong>Follow &amp; connect</strong> — follow accounts you care about and see their
          updates in your home feed.
        </li>
        <li>
          <strong>Message in real time</strong> — send private one-to-one messages with text,
          photos, voice notes, and emoji.
        </li>
        <li>
          <strong>Invite friends</strong> — share your personal referral link and help the
          community grow.
        </li>
        <li>
          <strong>Get verified</strong> — established accounts can apply for the blue tick, the
          badge that confirms a profile is the genuine person or brand it claims to be.
        </li>
        <li>
          <strong>Earn Coins</strong> — Daily Strike Coins, Weekly Challenge Coins and
          Welcome Back Coins for returning users.
        </li>
        <li>
          <strong>Boost a post</strong> — reach more people with your post or reel.
        </li>
        <li>
          <strong>Save your data</strong> — Data Saver mode keeps Frianzo usable on slow
          connections and small data packages, because we build for real networks, not ideal
          ones.
        </li>
        <li>
          <strong>Stay safe</strong> — block, report, and manage your privacy with built-in
          controls on every profile and post.
        </li>
      </ul>

      <h2 className="mt-8 mb-2 text-lg font-semibold text-slate-900">Worldwide, free for everyone</h2>
      <p className="mb-4">
        Frianzo is open to people in every country. Joining and using Frianzo is free.
        Share in your own language, follow creators worldwide, and connect with friends
        wherever they are.
      </p>

      <h2 className="mt-8 mb-2 text-lg font-semibold text-slate-900">Referrals &amp; Verification</h2>
      <p className="mb-4">
        Frianzo grows through the people who build its community. Every account has a
        personal referral link to invite friends to join. Verification works alongside this:
        the blue tick goes to real, established accounts — through a free route for accounts that meet the eligibility criteria, or a paid route at Rs 400 per month with the first month free — so a
        verified badge on Frianzo actually means something. Our blog explains the
        verification system in plain language, including the exact eligibility ideas behind
        the blue tick.
      </p>

      <h2 className="mt-8 mb-2 text-lg font-semibold text-slate-900">How Frianzo Works</h2>
      <p className="mb-4">
        Getting started takes less than a minute. Create a free account with your email or Google,
        set up your profile, and start sharing. Your home feed shows posts from people you follow,
        the reels tab surfaces short videos to discover, and your inbox keeps conversations
        organized. Everything runs in the browser on phone or desktop, and our Android app wraps
        the same experience natively for an app-like feel.
      </p>

      <h2 className="mt-8 mb-2 text-lg font-semibold text-slate-900">Community &amp; Safety</h2>
      <p className="mb-4">
        A healthy community needs clear rules and real enforcement. Frianzo provides tools to
        block and report users or content that violates our guidelines, and our team reviews
        reports to keep the platform safe and respectful. We also publish a dedicated{' '}
        <a href="/child-safety" className="text-blue-600 underline">Child Safety</a> policy. See
        our <a href="/terms" className="text-blue-600 underline">Terms of Service</a> and{' '}
        <a href="/privacy" className="text-blue-600 underline">Privacy Policy</a> for the full
        details on how the platform and your data are handled.
      </p>

      <h2 className="mt-8 mb-2 text-lg font-semibold text-slate-900">Creator Guides</h2>
      <p className="mb-4">
        The <a href="/blog" className="text-blue-600 underline">Frianzo blog</a> publishes
        free guides for creators everywhere, including{' '}
        <a href="/blog/how-to-become-an-influencer-from-zero-followers" className="text-blue-600 underline">
          how to grow from zero followers
        </a>
        ,{' '}
        <a href="/blog/why-social-media-posts-get-no-views" className="text-blue-600 underline">
          why social media posts get no views
        </a>
        ,{' '}
        <a href="/blog/how-to-use-hashtags-2026" className="text-blue-600 underline">
          how to use hashtags
        </a>{' '}
        and{' '}
        <a href="/blog/blue-tick-verification" className="text-blue-600 underline">
          how Blue Tick verification works
        </a>
        .
      </p>

      <h2 className="mt-8 mb-2 text-lg font-semibold text-slate-900">Official Links</h2>
      <ul className="mb-4 list-disc pl-5 space-y-2">
        <li>Website: <a href="https://www.frianzo.online" className="text-blue-600 underline">www.frianzo.online</a></li>
        <li>Android app: <a href="https://play.google.com/store/apps/details?id=com.frianzo.app" className="text-blue-600 underline">Frianzo on Google Play</a></li>
      </ul>

      <h2 className="mt-8 mb-2 text-lg font-semibold text-slate-900">Contact Us</h2>
      <p className="mb-4">
        Have questions, feedback, or a business inquiry? Email us at{' '}
        <a href="mailto:support@frianzo.online" className="text-blue-600 underline">
          support@frianzo.online
        </a>{' '}
        — we read every message and aim to reply within 2 business days. You can also visit our{' '}
        <a href="/contact" className="text-blue-600 underline">Contact page</a> or browse the{' '}
        <a href="/help" className="text-blue-600 underline">Help Center</a> for quick answers.
      </p>
      <p className="mb-4">
        Our business address is Village Haji Soof Khan, Tharimirwah, District Khairpur,
        Sindh 66150, Pakistan.
      </p>

    </div>
  );
}
