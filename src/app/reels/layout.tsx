import type { Metadata } from 'next';

// SEO, 2026-12-09, Fix 3 N3: /reels is an app feed with no stable
// content to rank (individual reels rank via their own /reel/[id]
// pages in the video sitemap), and robots.txt already disallows it —
// so the segment agrees with robots.txt instead of contradicting it
// (root layout defaults to index: true). No title here: /reels/camera
// and /reels/new share the segment, and a descriptive feed title
// would wrongly label those app pages.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default function ReelsLayout({ children }: { children: React.ReactNode }) {
  // Warm the API connection while the reels shell paints, so the first
  // feed request skips DNS/TCP/TLS setup (measured ~0.15-0.2s).
  const apiOrigin = process.env.NEXT_PUBLIC_API_URL;
  return (
    <>
      {apiOrigin ? <link rel="preconnect" href={apiOrigin} crossOrigin="use-credentials" /> : null}
      {children}
    </>
  );
}
