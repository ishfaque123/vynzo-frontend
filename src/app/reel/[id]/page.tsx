import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

const SITE_URL = 'https://www.frianzo.online';
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.frianzo.online';

type Props = { params: Promise<{ id: string }> };

async function fetchJson(url: string, timeoutMs = 6000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, next: { revalidate: 300 } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Only public reels from non-private authors are server-rendered, so no
// private content can leak into public HTML. Fail closed on any doubt.
async function getPublicReel(id: string) {
  const result = await fetchJson(`${API_URL}/api/reels/${encodeURIComponent(id)}`);
  const reel = result?.success ? result.data?.reel ?? null : null;
  if (!reel?.videoUrl) return null;
  if (reel.visibility && reel.visibility !== 'public') return null;
  const username = reel.author?.username;
  if (!username) return null;
  const authorResult = await fetchJson(`${API_URL}/api/users/${encodeURIComponent(username)}`);
  const author = authorResult?.success ? authorResult.data?.user ?? null : null;
  if (!author || author.isPrivate) return null;
  return reel;
}

function clean(value: unknown, max = 160): string {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function reelTitle(reel: any): string {
  const caption = clean(reel.caption, 80);
  const author = reel.author?.displayName || reel.author?.username || 'Frianzo creator';
  return caption ? `${caption} | ${author} on Frianzo` : `Reel by ${author} | Frianzo`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const reel = await getPublicReel(id);
  if (!reel) {
    return {
      title: 'Reel | Frianzo',
      description: 'Watch reels on Frianzo.',
      robots: { index: false, follow: false },
    };
  }
  const title = reelTitle(reel);
  const description =
    clean(reel.caption) ||
    `Watch this reel by ${reel.author?.displayName || reel.author?.username} on Frianzo.`;
  const thumb = reel.thumbnailUrl || reel.author?.profilePictureUrl || '/logo.png';
  return {
    title,
    description,
    alternates: { canonical: `/reel/${encodeURIComponent(id)}` },
    robots: { index: true, follow: true },
    openGraph: {
      type: 'video.other',
      url: `${SITE_URL}/reel/${encodeURIComponent(id)}`,
      title,
      description,
      siteName: 'Frianzo',
      images: [{ url: thumb, alt: title }],
      videos: [{ url: reel.videoUrl, type: 'video/mp4' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [thumb] },
  };
}

export default async function ReelPage({ params }: Props) {
  const { id } = await params;
  const reel = await getPublicReel(id);
  if (!reel) notFound();

  const title = reelTitle(reel);
  const description =
    clean(reel.caption, 300) ||
    `Watch this reel by ${reel.author?.displayName || reel.author?.username} on Frianzo.`;
  const thumb = reel.thumbnailUrl || reel.author?.profilePictureUrl || `${SITE_URL}/logo.png`;
  const username = reel.author?.username;

  const videoJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: title,
    description,
    thumbnailUrl: [thumb],
    uploadDate: reel.createdAt,
    contentUrl: reel.videoUrl,
    embedUrl: `${SITE_URL}/reel/${encodeURIComponent(id)}`,
    ...(reel.durationSec
      ? { duration: `PT${Math.max(1, Math.round(reel.durationSec))}S` }
      : {}),
    author: username
      ? { '@type': 'Person', name: reel.author?.displayName || username, url: `${SITE_URL}/u/${encodeURIComponent(username)}` }
      : undefined,
  };

  return (
    <main className="mx-auto max-w-xl px-4 py-8 text-slate-700">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(videoJsonLd) }}
      />
      
      <video
        controls
        playsInline
        preload="metadata"
        poster={reel.thumbnailUrl || undefined}
        src={reel.videoUrl}
        className="aspect-[9/16] max-h-[80vh] w-full rounded-2xl bg-black object-contain"
      />
      <h1 className="mt-4 text-xl font-bold text-slate-900">{title}</h1>
      {reel.caption ? <p className="mt-2 whitespace-pre-wrap">{reel.caption}</p> : null}
      <p className="mt-4 text-sm">
        {username ? (
          <>
            By{' '}
            <Link href={`/u/${encodeURIComponent(username)}`} className="font-medium text-sky-700 hover:underline">
              {reel.author?.displayName || username}
            </Link>{' '}
            on Frianzo.
          </>
        ) : null}
      </p>
      <p className="mt-6 flex flex-wrap gap-4 text-sm font-medium">
        <Link href="/reels" className="text-sky-700 hover:underline">Watch more reels</Link>
        <Link href="/blog/best-hashtags-for-reels" className="text-sky-700 hover:underline">
          Best hashtags for Reels
        </Link>
        <Link href="/blog/how-to-use-hashtags-2026" className="text-sky-700 hover:underline">
          How to use hashtags
        </Link>
      </p>
    </main>
  );
}
