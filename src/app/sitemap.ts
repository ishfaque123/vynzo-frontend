import type { MetadataRoute } from 'next';
import { articles } from '@/lib/blog';

const SITE_URL = 'https://www.frianzo.online';

export default function sitemap(): MetadataRoute.Sitemap {
  // Static pages carry NO lastModified: the previous build stamped
  // `new Date()` on every URL at every fetch, telling Google that every
  // page had changed — which wastes crawl budget re-crawling unchanged
  // pages. Articles keep their real publish date.
  //
  // /post/[id] URLs were listed here (top 5 creators' recent posts, up
  // to 15, fetched live at sitemap build time) and have been REMOVED
  // (2026-12-03, SEO indexing fix). They are thin user-generated posts:
  // Google crawled them from the sitemap and declined to index most
  // ("Crawled - currently not indexed"), and the set rotated with every
  // new post, so URLs kept entering and leaving the sitemap. Post pages
  // stay public and indexable when Google finds them through links; they
  // are no longer pushed in the sitemap.
  //
  // /u/[username] profile URLs are NOT listed (removed 2026-11-29):
  // profiles are login-gated and the guest profile view is noindex.
  // /tag/[tag] pages are NOT listed either: the tag space is unbounded
  // (any string is a tag) and empty tags answer 404.
  const staticPages: Array<{
    url: string;
    changeFrequency: 'weekly' | 'monthly' | 'yearly';
    priority: number;
  }> = [
    { url: SITE_URL, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    {
      url: `${SITE_URL}/refund-policy`,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    { url: `${SITE_URL}/contact`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/help`, changeFrequency: 'monthly', priority: 0.7 },
    {
      url: `${SITE_URL}/child-safety`,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/community-guidelines`,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    { url: `${SITE_URL}/blog`, changeFrequency: 'weekly', priority: 0.7 },
    { url: SITE_URL + '/guides', changeFrequency: 'weekly', priority: 0.8 },
  ];

  return [
    ...staticPages,
    ...articles.map((a) => ({
      url: `${SITE_URL}/blog/${a.slug}`,
      lastModified: new Date(`${a.date}T00:00:00Z`),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
  ];
}
