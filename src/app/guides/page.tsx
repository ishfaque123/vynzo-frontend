import Link from 'next/link';
import type { Metadata } from 'next';
import { articles } from '@/lib/blog';

const GUIDE_DESCRIPTION = 'Step-by-step Frianzo creator guides on growing followers, making reels, engagement, monetization, privacy and safety.';

export const metadata: Metadata = {
  title: 'Guides | Frianzo',
  description: GUIDE_DESCRIPTION,
  keywords: ['Frianzo guides', 'creator guides', 'grow followers', 'social media reels', 'monetization', 'online earning'],
  alternates: { canonical: 'https://www.frianzo.online/guides' },
  openGraph: {
    title: 'Guides | Frianzo',
    description: GUIDE_DESCRIPTION,
    url: 'https://www.frianzo.online/guides',
    siteName: 'Frianzo',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Guides | Frianzo',
    description: GUIDE_DESCRIPTION,
  },
};

const FEATURES = [
  { name: 'For You feed', text: 'A feed that shows fresh posts and reels from creators you follow and topics you care about.' },
  { name: 'Reels and posts', text: 'Share photos, videos and reels, and learn the hooks, captions and timing that help them get seen.' },
  { name: 'Boost', text: 'Promote a post or reel with Coins to reach more people for a short window.' },
  { name: 'Monetization and referrals', text: 'Understand earning, referrals and payouts in plain words, with no hype.' },
  { name: 'Privacy and safety', text: 'Lock profile details, control who can contact you, and keep your account safe.' },
  { name: 'Messenger', text: 'Chats with privacy controls, voice notes, reactions and group conversations.' },
];

export default function GuidesPage() {
  const related = articles.slice(0, 6);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Frianzo Creator Guides',
    description: GUIDE_DESCRIPTION,
    url: 'https://www.frianzo.online/guides',
    author: { '@type': 'Organization', name: 'Frianzo team' },
    hasPart: articles.map((a) => ({ '@type': 'Article', headline: a.title, url: `https://www.frianzo.online/blog/${a.slug}` })),
  };
  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: '48px 20px' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <h1>Creator Guides</h1>
      <p>Step-by-step guides to help you grow, post and earn on Frianzo.</p>

      <section aria-labelledby="download">
        <h2 id="download">Download Frianzo</h2>
        <p>
          Get the free Frianzo app on Google Play, create your account, and put these guides to work.{' '}
          <a href="https://play.google.com/store/apps/details?id=com.frianzo.app" target="_blank" rel="noopener noreferrer">Download Frianzo free on Google Play</a>
        </p>
      </section>

      <section aria-labelledby="features">
        <h2 id="features">Features covered in these guides</h2>
        <ul>
          {FEATURES.map((f) => (
            <li key={f.name}><strong>{f.name}:</strong> {f.text}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="author">
        <h2 id="author">About the author</h2>
        <p>Written by the <strong>Frianzo team</strong> — the people who build the app. Our guides explain how the feed, reels, Boost, earning and privacy controls actually work, in plain words and without fake tricks.</p>
      </section>

      <section aria-labelledby="related">
        <h2 id="related">Related posts</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 24, marginTop: 24 }}>
          {related.map((article) => (
            <article key={article.slug}>
              <Link href={`/blog/${article.slug}`}>
                {article.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={article.cover.src} alt={article.cover.alt} width={1200} height={675} style={{ width: '100%', height: 'auto', borderRadius: 12 }} />
                ) : null}
                <h3>{article.title}</h3>
                <p>{article.description}</p>
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="all-guides">
        <h2 id="all-guides">All guides</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 24, marginTop: 24 }}>
          {articles.map((article) => (
            <article key={article.slug}>
              <Link href={`/blog/${article.slug}`}>
                {article.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={article.cover.src} alt={article.cover.alt} width={1200} height={675} style={{ width: '100%', height: 'auto', borderRadius: 12 }} />
                ) : null}
                <h3>{article.title}</h3>
                <p>{article.description}</p>
              </Link>
            </article>
          ))}
        </div>
      </section>
      <p style={{ marginTop: 32 }}>
        <Link href="/blog">See all articles on the blog</Link>
      </p>
    </main>
  );
}
