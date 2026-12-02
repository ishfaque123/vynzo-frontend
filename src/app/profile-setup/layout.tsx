import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Complete Your Profile | Frianzo',
  description: 'Complete your Frianzo profile by adding your name, username and personal details. Finish setting up your account and start connecting.',
  robots: { index: false, follow: true },
};

export default function ProfileSetupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
