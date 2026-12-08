import { notFound, permanentRedirect, redirect } from 'next/navigation';
import { cache } from 'react';

interface SharePageProps {
  params: Promise<{ code: string }>;
}

type ShareTarget =
  | { type: 'profile'; username: string }
  | { type: 'reel'; reelId: string }
  | { type: 'post'; postId: string }
  | null;

// Cached per request, so generateMetadata and the page share one lookup.
// A transport/parse failure returns null (invalid) here: this page is
// only a fallback for prefetch requests, which skip middleware — the
// middleware owns the real status decision (including 503 on failure).
const getShareTarget = cache(async (code: string): Promise<ShareTarget> => {
  const API_URL = process.env.NEXT_PUBLIC_API_URL;
  try {
    const res = await fetch(`${API_URL}/api/share/${code}`, { cache: 'no-store' });
    const result = await res.json();
    if (!result.success) return null;
    if (result.data.type === 'profile') {
      return { type: 'profile', username: result.data.username };
    }
    if (result.data.type === 'reel') {
      return { type: 'reel', reelId: result.data.reelId };
    }
    return { type: 'post', postId: result.data.postId };
  } catch {
    return null;
  }
});

export async function generateMetadata({ params }: SharePageProps) {
  const { code } = await params;
  // The 404 status must be decided here, not in the page: the root
  // loading.tsx streams the shell as 200 before the page renders, so a
  // notFound() in the page alone renders the 404 page with a 200 status
  // (SEO, 2026-12-03 — the 200 version is a soft 404 in Search Console).
  if ((await getShareTarget(code)) === null) notFound();
  return {};
}

export default async function ShareRedirectPage({ params }: SharePageProps) {
  const { code } = await params;
  const target = await getShareTarget(code);
  // generateMetadata already 404s on an invalid link; this is a guard
  // for direct renders.
  if (!target) notFound();

  // Valid links redirect. Post/reel targets are permanent (308): a
  // share code maps to a UUID that never changes and is never
  // reassigned, and ShareLink has no expiry. A profile link is
  // temporary (307): the destination is /u/<username> and usernames
  // can change, so a cached permanent redirect could point at a
  // renamed username — or at a username later taken by someone else.
  // (Mirrors the middleware decision; see src/middleware.ts.)
  if (target.type === 'profile') {
    redirect(`/u/${target.username}`);
  }
  if (target.type === 'reel') {
    permanentRedirect(`/reel/${target.reelId}`);
  }
  permanentRedirect(`/post/${target.postId}`);
}
