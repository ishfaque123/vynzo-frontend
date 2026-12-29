const SITE_URL = 'https://www.frianzo.online';
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.frianzo.online';

// Video sitemap for Google video indexing. robots.txt already pointed
// here, but the route did not exist (503), and reels had no permalink
// pages at all — only the robots-blocked /reels feed. This lists a
// bounded set of public reels that have a caption and a thumbnail, so
// Google gets quality VideoObject pages (/reel/[id]) instead of thin
// empty ones. Fail-soft: any API error returns an empty valid sitemap.

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function fetchJson(url: string, timeoutMs = 20000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, next: { revalidate: 3600 } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  const seen = new Set<string>();
  const candidates: any[] = [];

  // The reels API returns 10 per page. Stepping by 20 skipped half of
  // all reels, so the sitemap only listed ~22 videos and Google found
  // the rest on non-watch pages. Walk every page up to 1000 reels.
  const offsets = Array.from({ length: 100 }, (_, i) => i * 10);
  for (let i = 0; i < offsets.length; i += 20) {
    const batch = await Promise.all(
      offsets.slice(i, i + 20).map((offset) =>
        fetchJson(`${API_URL}/api/reels?offset=${offset}&feed=foryou`)
      )
    );
    let any = false;
    for (const data of batch) {
      const list: any[] = data?.success ? data.data?.reels ?? [] : [];
      if (list.length) any = true;
      for (const reel of list) {
        if (!reel?.id || seen.has(reel.id)) continue;
        seen.add(reel.id);
        if (!reel.thumbnailUrl || !reel.videoUrl) continue;
        if (reel.visibility && reel.visibility !== 'public') continue;
        if (!reel.author?.username) continue;
        candidates.push(reel);
      }
    }
    if (!any) break;
  }

  // Never list reels from private accounts.
  const usernames = [...new Set(candidates.map((r) => r.author.username))];
  const publicAuthors = new Set<string>();
  for (let i = 0; i < usernames.length; i += 20) {
    const batch = await Promise.all(
      usernames.slice(i, i + 20).map(async (username) => {
        const result = await fetchJson(`${API_URL}/api/users/${encodeURIComponent(username)}`);
        const user = result?.success ? result.data?.user ?? null : null;
        return user && !user.isPrivate ? username : null;
      })
    );
    for (const username of batch) if (username) publicAuthors.add(username);
  }
  const reels = candidates.filter((r) => publicAuthors.has(r.author.username));

  const urls = reels
    .map((reel) => {
      const captionText = String(reel.caption ?? '').replace(/\s+/g, ' ').trim();
      const authorName = reel.author?.displayName || reel.author?.username || 'Frianzo creator';
      const title = esc((captionText || `Reel by ${authorName}`).slice(0, 100));
      const description = esc((captionText || `Watch this reel by ${authorName} on Frianzo.`).slice(0, 300));
      const duration = reel.durationSec
        ? `\n      <video:duration>${Math.max(1, Math.round(reel.durationSec))}</video:duration>`
        : '';
      const date = reel.createdAt
        ? `\n      <video:publication_date>${esc(String(reel.createdAt))}</video:publication_date>`
        : '';
      return `  <url>
    <loc>${SITE_URL}/reel/${encodeURIComponent(reel.id)}</loc>
    <video:video>
      <video:thumbnail_loc>${esc(reel.thumbnailUrl)}</video:thumbnail_loc>
      <video:title>${title}</video:title>
      <video:description>${description}</video:description>
      <video:content_loc>${esc(reel.videoUrl)}</video:content_loc>${duration}${date}
      <video:family_friendly>yes</video:family_friendly>
    </video:video>
  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
