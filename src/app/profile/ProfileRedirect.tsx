'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import LoginRequiredCard from '@/components/LoginRequiredCard';

// Own-profile redirect for /profile: the server page already checked for
// a session cookie, so this only resolves WHICH profile. While the
// server-confirmed auth check is running it shows a spinner — never
// Login Required, so a just-logged-in user cannot flash the card. A
// stale cookie (session ended elsewhere) resolves to the card instead of
// a redirect to a profile that would 404.
export default function ProfileRedirect() {
  const router = useRouter();
  const { user, verified } = useAuth();

  useEffect(() => {
    if (verified && user?.username) {
      router.replace(`/u/${encodeURIComponent(user.username)}`);
    }
  }, [verified, user, router]);

  if (verified && !user) {
    // Stale cookie (session ended elsewhere): Login Required with the
    // same D-G2 return target as the server guest branch (?next=/).
    return <LoginRequiredCard next="/" />;
  }

  return (
    <div className="flex items-center justify-center py-32" role="status" aria-label="Loading profile">
      <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-slate-300 border-t-blue-600" />
    </div>
  );
}
