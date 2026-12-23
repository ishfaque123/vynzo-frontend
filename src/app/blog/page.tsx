import WholeImage from '@/components/WholeImage';
import Link from 'next/link';
import { articles, readingMinutesFor, type BlogArticle } from '@/lib/blog';

const SITE_URL = 'https://www.frianzo.online';

export const metadata = {
  title: 'Creator Guides: Grow Followers, Reels and Earnings',
  description:
    'Guides, tips and stories from the Frianzo team — grow your followers, make better reels, understand the feed, stay safe, and connect with people around the world on Frianzo.',
  alternates: { canonical: '/blog' },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/blog`,
    title: 'Creator Guides: Grow Followers, Reels and Earnings | Frianzo',
    description: 'Guides, tips and stories from the Frianzo team — grow your followers, make better reels, understand the feed, stay safe, and connect with people around the world on Frianzo.',
    siteName: 'Frianzo',
    images: [{ url: '/logo.png', alt: 'Frianzo logo' }],
  },
  twitter: {
    card: 'summary',
    title: 'Creator Guides: Grow Followers, Reels and Earnings | Frianzo',
    description: 'Guides, tips and stories from the Frianzo team — grow your followers, make better reels, understand the feed, stay safe, and connect with people around the world on Frianzo.',
    images: ['/logo.png'],
  },
};

function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

// Category label shown above each title, like Meta Newsroom's labels
// (Meta, WhatsApp, Threads). Derived from the article's own slug — no
// new data is stored, and a future article falls back to "Guides".
function categoryFor(article: BlogArticle): string {
  const s = article.slug;
  if (s.includes('scam')) return 'Stay safe';
  if (
    s.includes('grow') ||
    s.includes('followers') ||
    s.includes('content-calendar') ||
    s.includes('engagement') ||
    s.includes('hashtag') ||
    s.includes('best-time-to-post') ||
    s.includes('content-ideas')
  )
    return 'Grow';
  if (
    s.includes('safety') ||
    s.includes('safe') ||
    s.includes('privacy') ||
    s.includes('protect') ||
    s.includes('phishing') ||
    s.includes('misinformation') ||
    s.includes('parents') ||
    s.includes('guidelines')
  )
    return 'Stay safe';
  if (s.includes('earn') || s.includes('monetization') || s.includes('money'))
    return 'Earn';
  if (
    s.includes('reel') ||
    s.includes('video') ||
    s.includes('caption') ||
    s.includes('editing') ||
    s.includes('image-and-video-sizes')
  )
    return 'Reels';
  if (s.includes('feed') || s.includes('for-you')) return 'Feed';
  if (s.includes('apps')) return 'Apps';
  if (
    s.includes('frianzo') ||
    s.includes('boost') ||
    s.includes('blue-tick') ||
    s.includes('referral') ||
    s.includes('moderation') ||
    s.includes('messenger') ||
    s.includes('dashboard') ||
    s.includes('data-saver') ||
    s.includes('getting-started')
  )
    return 'Frianzo';
  return 'Guides';
}

// One gradient per category for the cover area. Only one article has a
// real cover photo; the rest get a branded gradient with the Frianzo
// "F" — no external images are hotlinked and no photo is faked.
const COVER_GRADIENTS: Record<string, string> = {
  Frianzo: 'from-sky-500 to-blue-600',
  Grow: 'from-emerald-500 to-teal-600',
  Earn: 'from-amber-500 to-orange-600',
  'Stay safe': 'from-indigo-500 to-violet-600',
  Reels: 'from-rose-500 to-pink-600',
  Feed: 'from-purple-500 to-fuchsia-600',
  Apps: 'from-cyan-500 to-sky-600',
  Guides: 'from-slate-500 to-slate-700',
};

function Cover({
  article,
  large = false,
}: {
  article: BlogArticle;
  large?: boolean;
}) {
  const category = categoryFor(article);
  const aspect = large ? 'aspect-[16/9] sm:aspect-[21/9]' : 'aspect-[16/9]';
  if (article.cover) {
    // Plain img: blog photos are hotlinked from images.pexels.com
    // (allowed in img-src in src/middleware.ts). Same as BlogFigure
    // on the article page. The gradient + F sit behind the photo, so
    // the card still looks finished if the photo is ever slow or
    // blocked; the photo covers them fully when it loads. alt is empty
    // here because the wrapping link already carries the title.
    return (
      <div
        className={`relative flex w-full items-center justify-center overflow-hidden bg-gradient-to-br ${COVER_GRADIENTS[category] ?? COVER_GRADIENTS.Guides} ${aspect}`}
        aria-hidden="true"
      >
        <span className="font-manrope text-6xl font-extrabold text-white/90">
          F
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <WholeImage
          src={article.cover.src}
          alt=""
          loading={large ? 'eager' : 'lazy'}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>
    );
  }
  return (
    <div
      className={`flex w-full items-center justify-center bg-gradient-to-br ${COVER_GRADIENTS[category] ?? COVER_GRADIENTS.Guides} ${aspect}`}
      aria-hidden="true"
    >
      <span
        className={`font-manrope font-extrabold text-white/90 ${large ? 'text-8xl sm:text-9xl' : 'text-6xl'}`}
      >
        F
      </span>
    </div>
  );
}

function Meta({ article }: { article: BlogArticle }) {
  const updated =
    article.updated && article.updated !== article.date
      ? ` · Updated ${formatDate(article.updated)}`
      : '';
  return (
    <p className="text-xs text-slate-500">
      {formatDate(article.date)}
      {updated} · {readingMinutesFor(article)} min read
    </p>
  );
}

// Pillar guides linked from the top of the index so the strongest
// articles always receive internal links from /blog itself.
const PILLAR_SLUGS = [
  'how-to-increase-engagement-on-social-media',
  'grow-0-to-10000-followers',
  'why-social-media-posts-get-no-views',
  'how-creators-earn-money-social-apps',
  'social-media-privacy-safety-settings-guide',
];

export default function BlogIndexPage() {
  const sorted = [...articles].sort((a, b) => (a.date < b.date ? 1 : -1));
  const [featured, ...rest] = sorted;
  const pillars = PILLAR_SLUGS.map((slug) =>
    articles.find((a) => a.slug === slug),
  ).filter((a): a is BlogArticle => Boolean(a));
  const blogSchema = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'The Frianzo Blog',
    url: `${SITE_URL}/blog`,
    inLanguage: 'en',
    blogPost: sorted.map((a) => ({
      '@type': 'BlogPosting',
      headline: a.title,
      url: `${SITE_URL}/blog/${a.slug}`,
      datePublished: a.date,
      ...(a.updated ? { dateModified: a.updated } : {}),
    })),
  };
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 text-slate-700">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogSchema) }}
      />
      <h1 className="mb-3 text-3xl font-bold text-slate-900">The Frianzo Blog</h1>
      <p className="mb-10 max-w-3xl">
        Guides and honest advice from the Frianzo team — how the feed works, how
        to grow as a creator, how referrals and verification work, and how to
        keep your account safe. Written for creators and communities around the world.
      </p>

      {pillars.length > 0 && (
        <nav aria-label="Start here" className="mb-10">
          <h2 className="mb-3 text-lg font-semibold text-slate-900">
            Start here
          </h2>
          <ul className="flex flex-wrap gap-2">
            {pillars.map((a) => (
              <li key={a.slug}>
                <Link
                  href={`/blog/${a.slug}`}
                  className="inline-block rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-sm font-medium text-sky-800 hover:underline dark:border-sky-900 dark:bg-sky-950 dark:text-sky-300"
                >
                  {a.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {/* Featured story — newest article, large on top, like Newsroom. */}
      <article className="mb-10 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <Link href={`/blog/${featured.slug}`} aria-label={featured.title}>
          <Cover article={featured} large />
        </Link>
        <div className="p-5 sm:p-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-400">
            {categoryFor(featured)}
          </p>
          <h2 className="mb-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            <Link href={`/blog/${featured.slug}`} className="hover:underline">
              {featured.title}
            </Link>
          </h2>
          <p className="mb-3">{featured.description}</p>
          <Meta article={featured} />
        </div>
      </article>

      {/* Article cards. */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {rest.map((a) => (
          <article
            key={a.slug}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
          >
            <Link href={`/blog/${a.slug}`} aria-label={a.title}>
              <Cover article={a} />
            </Link>
            <div className="p-5">
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-400">
                {categoryFor(a)}
              </p>
              <h2 className="mb-2 line-clamp-2 text-lg font-semibold leading-snug text-slate-900">
                <Link href={`/blog/${a.slug}`} className="hover:underline">
                  {a.title}
                </Link>
              </h2>
              <p className="mb-3 line-clamp-2 text-sm">{a.description}</p>
              <Meta article={a} />
            </div>
          </article>
        ))}
      </div>

      <p className="mt-10 text-sm text-slate-500">
        New here?{' '}
        <a
          href="https://play.google.com/store/apps/details?id=com.frianzo.app"
          className="font-medium text-sky-700 hover:underline"
        >
          Download Frianzo free on Google Play
        </a>{' '}
        and put these guides to work.
      </p>
    </div>
  );
}
