import type { Metadata } from 'next';
import { Suspense } from 'react';
import ProfileClient from './ProfileClient';
import ProfileSeoSummary from './ProfileSeoSummary';

const SITE_URL = 'https://www.frianzo.online';
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.frianzo.online';

type Props = { params: Promise<{ username: string }> };

// Sentinel for a CONFIRMED 404 from the API (SEO, 2026-12-09, Fix 3
// N1): distinct from null (request failed / private content), so the
// page can call notFound() only for a definitively missing profile.
const NOT_FOUND = Symbol('NOT_FOUND');

// Server-side fetch with a short timeout. Any failure returns null so the
// page never breaks — ProfileClient then loads the same data in the browser
// exactly as before (fail-soft). A 404 returns the NOT_FOUND sentinel.
async function fetchJson(url: string, timeoutMs = 6000, extra?: { headers?: Record<string, string>; noStore?: boolean }): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Public preview (2026-12-01): the profile endpoints are
    // optional-auth, so a server fetch without cookies returns the
    // public profile. Cookies are deliberately NOT forwarded
    // (2026-12-13 follow-up): reading cookies() made the whole route
    // dynamic and the per-viewer header defeated the shared data
    // cache, so generateMetadata waited on a cold API call before
    // anything could paint — blank white under the header for up to
    // ~15s on a slow API, loading.tsx skeleton included. Without
    // cookies the response is the public profile for everyone
    // (crawlers never had cookies anyway; a private profile falls
    // back to the generic noindex card, which is safer), and the
    // revalidate cache below is shared across visitors.
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { ...extra?.headers },
      ...(extra?.noStore ? { cache: 'no-store' } : { next: { revalidate: 300 } }),
    });
    if (res.status === 404) return NOT_FOUND;
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// 'missing' when the API positively 404s (definitively no such user),
// null when the request failed or the profile is not visible to this
// viewer (private content stays on the client path, unchanged).
async function getPublicProfile(username: string) {
  const result = await fetchJson(`${API_URL}/api/users/${encodeURIComponent(username)}`, 2500);
  if (result === NOT_FOUND) return 'missing';
  return result?.success ? result.data?.user ?? null : null;
}

function isPublicPost(post: any) {
  return !post?.visibility || post.visibility === 'public';
}

// The user's posts list, or null when the request failed. Callers fail
// open on null: an unknown post count must never change how a profile is
// indexed. A short timeout keeps metadata generation fast; the response
// is cached and shared with the streamed profile summary below.
async function getPublicUserPosts(username: string) {
  const result = await fetchJson(
    `${API_URL}/api/posts/user/${encodeURIComponent(username)}`,
    1500,
  );
  if (!result?.success) return null;
  return Array.isArray(result.data?.posts) ? result.data.posts : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;

  // Public preview (2026-12-01): guests get the same profile metadata
  // as logged-in visitors — name, bio and photo in the Open Graph card,
  // and indexable public profiles (private and thin profiles stay
  // noindex, as before). A suspended or deleted profile fetches nothing,
  // so it falls back to the generic noindex card below. The profile
  // endpoint is optional-auth, so a guest's server fetch returns the
  // public profile; no login wall is indexed under the user's name.
  const profile = await getPublicProfile(username);

  if (!profile || profile === 'missing' || profile.isPrivate) {
    // Private profiles get the generic card only (2026-12-13 blocker
    // fix): the public endpoint returns name/bio/photo even for a
    // private account, so metadata must not repeat them — no name,
    // bio or photo in title/description/OG, and noindex. The page
    // body still renders client-side for permitted viewers.
    return {
      title: 'Profile | Frianzo',
      description: 'Frianzo profile page.',
      robots: { index: false, follow: false },
    };
  }

  const displayName = profile.displayName || profile.username || username;
  const handle = profile.username || username;
  const description = profile.bio
    ? profile.bio.slice(0, 160)
    : `${displayName} (@${handle}) on Frianzo. Discover posts, photos, reels and updates.`;
  const canonical = `/u/${encodeURIComponent(handle)}`;

  let robots: Metadata['robots'] = { index: true, follow: true };

  // Thin-profile rule: a public profile with no bio and no public posts
  // gives a search engine nothing to read, so it stays out of the index
  // (its links are still followed). The check fails open — when the posts
  // request fails, the profile keeps its normal indexing instead of
  // disappearing from search on a temporary error.
  if (!String(profile.bio || '').trim()) {
    const posts = await getPublicUserPosts(username);
    if (posts && posts.filter(isPublicPost).length === 0) {
      robots = { index: false, follow: true };
    }
  }

  return {
    title: `${displayName} (@${handle})`,
    description,
    alternates: { canonical },
    robots,
    openGraph: {
      type: 'profile',
      url: `${SITE_URL}${canonical}`,
      title: `${displayName} (@${handle}) | Frianzo`,
      description,
      siteName: 'Frianzo',
      images: profile.profilePictureUrl
        ? [{ url: profile.profilePictureUrl, alt: `${displayName} profile photo` }]
        : [{ url: '/logo.png', alt: 'Frianzo logo' }],
    },
    twitter: {
      card: 'summary',
      title: `${displayName} (@${handle}) | Frianzo`,
      description,
      images: profile.profilePictureUrl ? [profile.profilePictureUrl] : ['/logo.png'],
    },
  };
}

// The page shell returns immediately — no data fetches wait here.
// Seeding the body from the server made every profile tap wait for the
// slowest API call before anything could paint (1-2s of skeleton or a
// blank screen in the app). ProfileClient now owns the paint: it shows
// the viewer's saved copy of the profile instantly (session cache, then
// the on-device copy) and refreshes quietly in the background, exactly
// like Facebook. Only the metadata above still fetches server-side, so
// shared profile links keep their proper title, description and photo.
//
// Profile gating (2026-11-29, owner rule, superseded 2026-12-01 by
// the public profile preview): the page shell renders ProfileClient
// for every visitor, guest or logged-in. A guest sees the public
// preview (photo, name, bio, counts, public posts/reels); Follow,
// Message and the followers/following lists show the in-page Login
// Required card. ProfileSeoSummary streams only public data (it
// returns nothing for a private account), so no private content can
// leak into the HTML for crawlers or guests. A WebView deep link to
// /u/[username] loads this page directly, never a redirect. Username
// and avatar taps in the feed navigate here normally with plain
// links — no JS interception anywhere — so taps, deep links, long-press
// "open in new tab" and shared links all behave identically.
export default async function ProfilePage({ params }: Props) {
  const { username } = await params;
  // No server await in the page body (2026-12-13 follow-up): the old
  // getPublicProfile() check here (prefetch 404 fallback, SEO Fix 3)
  // sat in front of ProfileClient, and together with the metadata
  // fetch it kept the loading.tsx skeleton from painting on a slow
  // API — header + blank white instead. ProfileClient already owns
  // the not-found state (USER_NOT_FOUND), and generateMetadata above
  // still returns the generic noindex card for a missing profile, so
  // dropping the body await loses no SEO behaviour and lets the
  // shell + skeleton paint immediately.
  return (
    <>
      <ProfileClient />
      <Suspense fallback={null}>
        <ProfileSeoSummary username={username} />
      </Suspense>
    </>
  );
}
