import Link from 'next/link';
import type { Metadata } from 'next';
import { articles } from '@/lib/blog';

export const metadata: Metadata = {
  title: 'Guides | Frianzo',
  description: 'Step-by-step creator guides on growing, monetizing and succeeding on Frianzo and social platforms.',
};

export default function GuidesPage() {
  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: '48px 20px' }}>
      <h1>Creator Guides</h1>
      <p>Step-by-step guides to help you grow, post and earn on Frianzo.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 24, marginTop: 32 }}>
        {articles.map((article) => (
          <article key={article.slug}>
            <Link href={`/blog/${article.slug}`}>
              {article.cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={article.cover.src} alt={article.cover.alt} width={1200} height={675} style={{ width: '100%', height: 'auto', borderRadius: 12 }} />
              ) : null}
              <h2>{article.title}</h2>
              <p>{article.description}</p>
            </Link>
          </article>
        ))}
      </div>
      <p style={{ marginTop: 32 }}>
        <Link href="/blog">See all articles on the blog</Link>
      </p>
    </main>
  );
}
