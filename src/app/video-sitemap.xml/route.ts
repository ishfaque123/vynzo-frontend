import { NextResponse } from 'next/server';

// Video sitemap for Google — lists public reel watch pages (/reel/[id])
// with video:video metadata so Google indexes the videos on their
// dedicated watch pages instead of only finding the .mp4 files on
// /tag/ listing pages (GSC: 503 videos known, 0 indexed, reason
// "Video isn't on a watch page").
//
// Source: GET /api/reels/public (no login) — the backend already
// filters to public reels from active, non-private authors (shared
// predicate isReelVisibleToGuest) and returns caption, thumbnailUrl,
// videoUrl and durationSec. Pagination is OFFSET-based (limit max 100,
// pool of the newest 1000), so we page offset 0..900.
// Fail soft: any API failure answers 503 with plain text instead of
// crashing the site or serving an empty sitemap as 200.

const SITE_URL = 'https://www.frianzo.online';
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.frianzo.online';
const PAGE_LIMIT = 100;
const MAX_OFFSET = 900;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function cleanText(value: unknown, max: number): string {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function firstCaptionLine(value: unknown): string {
  const line = String(value || '')
    .split(/\r?\n/)
    .map((part) => part.trim())
    .find(Boolean);
  return (line || '').slice(0, 100);
}

function validUrl(value: unknown): boolean {
  if (typeof value !== 'string' || value.length === 0) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

type PublicReel = {
  id: string;
  caption?: string | null;
  thumbnailUrl?: string | null;
  videoUrl?: string | null;
  durationSec?: number | null;
  createdAt?: string;
};

async function fetchPublicReelsPage(offset: number): Promise<PublicReel[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `${API_URL}/api/reels/public?sort=top&limit=${PAGE_LIMIT}&offset=${offset}`,
      { signal: controller.signal, next: { revalidate: 3600 } },
    );
    if (!res.ok) throw new Error(`public reels API failed: ${res.status}`);
    const data = await res.json();
    if (data?.success !== true || !Array.isArray(data?.data?.reels)) {
      throw new Error('invalid public reels API response');
    }
    return data.data.reels as PublicReel[];
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  try {
    const reels: PublicReel[] = [];
    for (let offset = 0; offset <= MAX_OFFSET; offset += PAGE_LIMIT) {
      const page = await fetchPublicReelsPage(offset);
      reels.push(...page);
      if (page.length < PAGE_LIMIT) break;
    }

    const entries = reels
      .filter(
        (reel) =>
          reel?.id &&
          validUrl(reel.thumbnailUrl) &&
          validUrl(reel.videoUrl) &&
          reel.createdAt &&
          Number.isFinite(Date.parse(String(reel.createdAt))),
      )
      .map((reel) => {
        const pageUrl = `${SITE_URL}/reel/${encodeURIComponent(String(reel.id))}`;
        const title = firstCaptionLine(reel.caption) || 'Video on Frianzo';
        const description = cleanText(reel.caption, 2048) || 'Watch this video on Frianzo.';
        const duration =
          typeof reel.durationSec === 'number' &&
          Number.isFinite(reel.durationSec) &&
          reel.durationSec > 0
            ? `<video:duration>${Math.floor(reel.durationSec)}</video:duration>`
            : '';
        return [
          '  <url>',
          `    <loc>${escapeXml(pageUrl)}</loc>`,
          '    <video:video>',
          `      <video:thumbnail_loc>${escapeXml(String(reel.thumbnailUrl))}</video:thumbnail_loc>`,
          `      <video:title>${escapeXml(title)}</video:title>`,
          `      <video:description>${escapeXml(description)}</video:description>`,
          `      <video:content_loc>${escapeXml(String(reel.videoUrl))}</video:content_loc>`,
          duration ? `      ${duration}` : '',
          '    </video:video>',
          '  </url>',
        ]
          .filter(Boolean)
          .join('\n');
      })
      .join('\n');

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">',
      entries,
      '</urlset>',
      '',
    ].join('\n');

    return new NextResponse(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      },
    });
  } catch (error) {
    console.error('Video sitemap generation failed:', error);
    return new NextResponse('Video sitemap temporarily unavailable', {
      status: 503,
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}
