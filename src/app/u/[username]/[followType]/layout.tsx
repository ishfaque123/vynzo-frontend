import type { Metadata } from 'next';

// Followers/following lists are profile sub-pages: login-gated since
// 2026-11-29 (owner rule), so they are never indexed. The list page
// itself is a client component and cannot export metadata, so the
// noindex lives here in the server layout. The guest gate itself is in
// the page (LoginRequiredCard once /api/auth/me has confirmed logged
// out); this only keeps crawlers from indexing the list URLs.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function FollowListLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
