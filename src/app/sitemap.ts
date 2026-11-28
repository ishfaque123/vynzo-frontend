import type { MetadataRoute } from 'next';
import { articles } from '@/lib/blog';

const SITE_URL = 'https://www.frianzo.online';

async function topPublicPostIds(): Promise<string[]> {
  // Crawlable per-post permalinks (/post/[id]) for Google: the top
  // creators' recent public posts. Post pages stay public and indexable
  // to guests (owner standing default). Profile URLs (/u/[username])
  // are NOT listed: profiles are login-gated since 2026-11-29 (owner
  // rule) and the topCreatorUsernames() block that emitted them was
  // deleted outright (G23) — the leaderboard is fetched inline here
  // ONLY to source post IDs, never to emit profile URLs. Fail-soft:
  // any error means no post URLs are listed.
  try {
    let creators: string[] = ['frienzo'];
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(
        'https://api.frianzo.online/api/users/leaderboard?category=followers&limit=5',
        { signal: controller.signal },
      );
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        const names = (data?.data?.leaderboard ?? [])
          .map((u: any) => u?.username)
          .filter((u: any): u is string => typeof u === 'string' && u.length > 0);
        if (names.length > 0) creators = names;
      }
    } catch {
      // Keep the ['frienzo'] fallback as the post source.
    }
    const settled = await Promise.allSettled(
      creators.slice(0, 5).map(async (username) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const res = await fetch(
            `https://api.frianzo.online/api/posts/user/${encodeURIComponent(username)}`,
            { signal: controller.signal },
          );
          if (!res.ok) return [];
          const data = await res.json();
          const list: any[] = data?.data?.posts ?? [];
          return list
            .filter(
              (p) =>
                p?.id &&
                p?.visibility === 'public' &&
                (String(p?.content ?? '').trim().length >= 30 || p?.imageUrl),
            )
            .slice(0, 3)
            .map((p) => String(p.id));
        } catch {
          return [];
        } finally {
          clearTimeout(timer);
        }
      }),
    );
    const ids: string[] = [];
    for (const result of settled) {
      if (result.status === 'fulfilled') ids.push(...result.value);
    }
    return [...new Set(ids)].slice(0, 15);
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const postIds = await topPublicPostIds();

  return [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/terms`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/refund-policy`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/help`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/child-safety`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/community-guidelines`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/blog`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    ...articles.map((a) => ({
      url: `${SITE_URL}/blog/${a.slug}`,
      lastModified: new Date(`${a.date}T00:00:00Z`),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
    // NOTE (2026-11-29): /u/[username] profile URLs were listed here and
    // have been REMOVED — profiles are login-gated now, and the guest
    // profile view is noindex, nofollow. The matching GSC sitemap build
    // (~/workspace/gsc-fixes-2026-11-28/) needs the same removal at
    // rebase. /post/[id] URLs below stay: post pages are public.
    ...postIds.map((id) => ({
      url: `${SITE_URL}/post/${encodeURIComponent(id)}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.5,
    })),
  ];
}
