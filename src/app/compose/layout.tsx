import type { Metadata } from 'next';
import AuthGate from '@/components/AuthGate';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function ComposeLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate title='Log in to post' message='Sign in to share a post with your friends.'>{children}</AuthGate>
  );
}
