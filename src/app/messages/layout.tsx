import type { Metadata } from 'next';
import AuthGate from '@/components/AuthGate';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate title='Messages need an account.' message='Sign in to read and send messages.'>{children}</AuthGate>
  );
}
