import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { cache } from 'react';
import TagPageClient, { type TagFeedItem } from './TagPageClient';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.frianzo.online';

type TagApiResponse = {
  success?: boolean;
  data?: { posts?: any[]; reels?: any[] };
};

// Fetch the tag's items server-side, exactly as the browser would see
// them: the viewer's own cookies are forwarded, so a logged-in viewer
// sees their friends-only posts too and a guest sees only public ones.
// Returns null on any fetch or API failure (fail soft — the client page
// then renders and fetches in the browser, exactly as before). Returns
// an empty array only when the API positively confirms the tag has no
// visible posts or reels. Cached per request: generateMetadata and the
// page share one lookup.
const fetchTagItems = cache(async (tag: string): Promise<TagFeedItem[] | null> => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const cookieHeader = (await cookies()).toString();
      const res = await fetch(`${API_URL}/api/tags/${encodeURIComponent(tag)}`, {
        signal: controller.signal,
        ...(cookieHeader ? { headers: { cookie: cookieHeader } } : {}),
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const data = (await res.json()) as TagApiResponse;
      if (!data?.success) return null;
      const merged: TagFeedItem[] = [
        ...((data.data?.posts ?? []).map((p: any) => ({
          kind: 'post' as const,
          at: new Date(p.createdAt).getTime(),
          data: p,
        })) as TagFeedItem[]),
        ...((data.data?.reels ?? []).map((r: any) => ({
          kind: 'reel' as const,
          at: new Date(r.createdAt).getTime(),
          data: r,
        })) as TagFeedItem[]),
      ].sort((a, b) => b.at - a.at);
      return merged;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tag: string }>;
}) {
  const { tag: rawTag } = await params;
  const tag = decodeURIComponent(rawTag || '').replace(/^#/, '');
  // The 404 status must be decided here, not in the page: the root
  // loading.tsx streams the shell as 200 before the page renders, so a
  // notFound() in the page alone renders the 404 page with a 200 status
  // (SEO, 2026-12-03). An empty tag has no content to index: answer a
  // real 404. Google re-checks 404s, so the tag becomes indexable on its
  // own once someone posts with it.
  const items = await fetchTagItems(tag);
  if (items !== null && items.length === 0) notFound();
  const description = `See the latest posts and reels tagged #${tag} on Frianzo, the free worldwide social app. Follow creators, join the conversation, and discover more.`;
  return {
    title: { absolute: `#${tag} – Posts and Reels | Frianzo` },
    description,
    alternates: { canonical: `/tag/${encodeURIComponent(tag)}` },
    openGraph: {
      title: `#${tag} – Posts and Reels | Frianzo`,
      description,
      type: 'website',
      url: `https://www.frianzo.online/tag/${encodeURIComponent(tag)}`,
      siteName: 'Frianzo',
    },
  };
}

export default async function TagPage({
  params,
}: {
  params: Promise<{ tag: string }>;
}) {
  const { tag: rawTag } = await params;
  const tag = decodeURIComponent(rawTag || '').replace(/^#/, '');

  // generateMetadata already 404s on an empty tag; this is a guard for
  // direct renders.
  const items = await fetchTagItems(tag);
  if (items !== null && items.length === 0) notFound();

  return <TagPageClient tag={tag} initialItems={items} />;
}
