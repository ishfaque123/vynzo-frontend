import type { Metadata } from 'next';
import AuthGate from '@/components/AuthGate';
import { AdsterraPopunderMessagesTrigger } from '@/components/AdsterraPopunderTrigger';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate title='Messages need an account.' message='Sign in to read and send messages.'>
      {/* Popunder RE-ENABLED (owner order 2026-12-07): Messages-section
          trigger — inbox, threads, /new, /requests, never
          /messages/settings. AuthGate mounts children only for logged-in
          users, so guests never reach it; the trigger itself also
          checks the user. Website-only, once per user per day, first
          pointer interaction only — see AdsterraPopunderTrigger. */}
      <AdsterraPopunderMessagesTrigger />
      {children}
    </AuthGate>
  );
}
