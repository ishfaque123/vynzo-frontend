import type { Metadata } from 'next';
import AuthGate from '@/components/AuthGate';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function NotificationsLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate title='Notifications need an account.' message='Sign in to see your notifications.'>{children}</AuthGate>
  );
}
