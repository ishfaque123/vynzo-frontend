import Link from 'next/link';
import { notFound } from 'next/navigation';
import { articles, getArticle, type BlogImage } from '@/lib/blog';
import { AdsterraBanner } from '@/components/Adsterra';

const SITE_URL = 'https://www.frianzo.online';

export function generateStaticParams() {
  return articles.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) return {};
  const url = `${SITE_URL}/blog/${article.slug}`;
  return {
    title: { absolute: `${article.title} | Frianzo Blog` },
    description: article.description,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: {
      type: 'article',
      url,
      title: article.title,
      description: article.description,
      siteName: 'Frianzo',
      publishedTime: article.date,
      images: article.cover
        ? [{ url: article.cover.src, alt: article.cover.alt }]
        : [{ url: '/logo.png', alt: 'Frianzo logo' }],
    },
    twitter: {
      card: article.cover ? 'summary_large_image' : 'summary',
      title: article.title,
      description: article.description,
      images: [article.cover ? article.cover.src : '/logo.png'],
    },
  };
}

function BlogFigure({ image, eager = false }: { image: BlogImage; eager?: boolean }) {
  return (
    <figure className="mb-6 mt-2">
      {/* Plain <img>: blog photos are hotlinked from images.pexels.com
          (allowed in img-src in src/middleware.ts). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.src}
        alt={image.alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className="w-full rounded-lg object-cover"
        style={{ aspectRatio: '16 / 9' }}
      />
      {image.credit && (
        <figcaption className="mt-1 text-xs text-slate-400">{image.credit}</figcaption>
      )}
    </figure>
  );
}

function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();

  const others = articles.filter((a) => a.slug !== article.slug).slice(0, 3);

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.description,
    datePublished: article.date,
    mainEntityOfPage: `${SITE_URL}/blog/${article.slug}`,
    image: article.cover ? article.cover.src : `${SITE_URL}/logo.png`,
    author: { '@type': 'Organization', name: 'Frianzo', url: SITE_URL },
    publisher: {
      '@type': 'Organization',
      name: 'Frianzo',
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png` },
    },
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 text-slate-700">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <p className="mb-4 text-sm">
        <Link href="/blog" className="text-sky-700 hover:underline">
          ← All articles
        </Link>
      </p>

      <h1 className="mb-2 text-3xl font-bold leading-tight text-slate-900">
        {article.title}
      </h1>
      <p className="mb-8 text-xs uppercase tracking-wide text-slate-400">
        {formatDate(article.date)} · {article.readingMinutes} min read · By the
        Frianzo team
      </p>

      {article.cover && <BlogFigure image={article.cover} eager />}

      {article.sections.map((section, i) => (
        <section key={i}>
          {section.heading && (
            <h2 className="mb-2 mt-8 text-lg font-semibold text-slate-900">
              {section.heading}
            </h2>
          )}
          {section.image && <BlogFigure image={section.image} />}
          {section.paragraphs.map((p, j) => (
            <p key={j} className="mb-4">
              {p}
            </p>
          ))}
        </section>
      ))}

      {/* Adsterra banner slot (300x250, placement 31872376), end of article.
          REPLACED Dec 4 2026: this slot used to render the Native Banner
          (placement 31872373, AdsterraNative), but Adsterra returns NO ad
          for that placement — verified 2026-12-04: the native creative
          endpoint bicea.org/19/bd53bf64edbd2d4a41d2dce1586ecebb returns the
          SAME empty 963-byte template (frame_width=;frame_height=;) on
          every fetch, and bicea.org/24/<native-key> returns a Cloudflare
          challenge instead of a creative, so the direct-iframe fix that
          works for banners cannot work for native. Panel shows 0
          impressions for 31872373. The slot now renders the proven-working
          300x250 banner (direct /24/ iframe, commit 8e832c07) so the
          article shows a real ad. The Native Banner component + snippet
          are kept in the codebase in case Adsterra serves native ads later;
          re-adding it here is a one-line change. */}
      <AdsterraBanner size="300x250" className="mt-10 flex justify-center" />

      <div className="mt-12 rounded-lg bg-slate-950 px-6 py-6 text-white">
        <p className="mb-1 text-lg font-bold">Try Frianzo today</p>
        <p className="mb-4 text-sm text-slate-300">
          Posts, reels, stories and real conversations — Pakistan&apos;s own
          social app, free on Google Play.
        </p>
        <a
          href="https://play.google.com/store/apps/details?id=com.frianzo.app"
          className="inline-block rounded-md bg-white px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-slate-200"
        >
          Get the app
        </a>
      </div>

      {/* Adsterra banner slot (300x250, placement 31872376). Renders nothing
          until the real snippet is pasted into src/lib/adsterraSnippets.ts. */}
      <AdsterraBanner size="300x250" className="mt-10 flex justify-center" />

      <h2 className="mb-3 mt-12 text-lg font-semibold text-slate-900">
        More from the blog
      </h2>
      <ul className="list-disc space-y-2 pl-5">
        {others.map((a) => (
          <li key={a.slug}>
            <Link href={`/blog/${a.slug}`} className="text-sky-700 hover:underline">
              {a.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
