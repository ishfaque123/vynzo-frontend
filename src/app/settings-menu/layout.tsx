import type { Metadata } from 'next';
import AuthGate from '@/components/AuthGate';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function SettingsMenuLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate title='Settings need an account.' message='Sign in to change your settings.'>{children}</AuthGate>
  );
}
