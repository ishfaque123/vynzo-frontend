import { NextResponse } from 'next/server';

// /video/* is permanently gone — answer 410 Gone, not 404.
//
// Background (Dec 8, 2026; Search Console, last update Dec 7):
// 298 pages sit under "Duplicate without user-selected canonical" and
// 504 videos under "Video isn't on a watch page", almost all of them
// /video/<slug> URLs (drama/film titles such as /video/drama-2025 and
// /video/yaadon-ki-baraat-1973). Those pages are legacy URLs from
// before this Next.js app: no /video route exists in the repo, no code
// links to /video/*, and no sitemap lists them. Every sampled URL
// returns 404 today.
//
// A 404 tells Google "not found, try again later", so Google keeps the
// URLs in its reports for months. A 410 tells Google "removed
// permanently", which is the correct signal for removed content and
// gets the URLs dropped from the index faster. There is no legitimate
// /video/* URL in the app, so every slug under /video gets 410.
export async function GET() {
  return new NextResponse('Gone — this video page was permanently removed.', {
    status: 410,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
