import type { Metadata } from 'next';
import AuthGate from '@/components/AuthGate';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate title='Messages need an account.' message='Sign in to read and send messages.'>
      {/* Popunder TEMPORARILY REMOVED (owner order 2026-12-04): it fired on
          every button click. Re-add by restoring the Messages Popunder
          trigger component here. */}
      {children}
    </AuthGate>
  );
}
