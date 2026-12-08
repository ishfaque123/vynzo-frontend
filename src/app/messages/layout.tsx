import type { Metadata } from 'next';
import AuthGate from '@/components/AuthGate';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate title='Messages need an account.' message='Sign in to read and send messages.'>
      {/* Popunder trigger REMOVED 2026-12-08 (owner order ~22:57 PKT):
          one layout-level trigger in src/app/layout.tsx now covers
          the Messages section (inbox, threads, /new, /requests —
          never /messages/settings). */}
      {children}
    </AuthGate>
  );
}
