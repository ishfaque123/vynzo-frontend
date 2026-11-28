'use client';

import { useAuth } from '@/lib/auth/useAuth';
import GuestGate from '@/components/GuestGate';

// Layout-level login gate for pages that need an account (messages,
// notifications, compose, settings-menu/*). While the session check is
// running it shows a spinner; once the check confirms the visitor is
// logged out it shows the shared "Log in to continue" state instead of
// the page's own (often misleading) empty or error state.
export default function AuthGate({
  children,
  title,
  message,
}: {
  children: React.ReactNode;
  title?: string;
  message?: string;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex justify-center py-10" role="status" aria-label="Loading">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />
      </div>
    );
  }
  if (!user) return <GuestGate title={title} message={message} />;
  return <>{children}</>;
}
