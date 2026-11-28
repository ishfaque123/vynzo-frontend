import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import LoginRequiredCard from '@/components/LoginRequiredCard';
import ProfileRedirect from './ProfileRedirect';

// /profile is the Profile tab's destination (see Shell). There is no
// profile content of its own here: a signed-in visitor is sent to their
// own /u/[username] page, and a guest sees Login Required — the same
// card as /u/[username]. The Log in button uses ?next=/ (decision D-G2,
// analysis recommendation): the site cannot know the guest's username
// pre-login, so the return target cannot be their profile; after login
// the Profile tab resolves to /u/<username> by itself. D-G2 is still
// OPEN — the owner may instead want the tap remembered so login lands
// directly on the own profile. It is noindex: an account page must
// never be indexed.
export const metadata: Metadata = {
  title: 'Your Profile | Frianzo',
  description: 'View your Frianzo profile.',
  robots: { index: false, follow: false },
};

export default async function ProfilePage() {
  const store = await cookies();
  const loggedIn = !!(store.get('vynzo_auth_token') || store.get('vynzo_token'));
  // Guest: Login Required screen, NOT an instant redirect to /login —
  // the tab tap must land on a real page with a Log in button (owner
  // rule 2026-11-29). No profile data is fetched or rendered.
  if (!loggedIn) {
    return <LoginRequiredCard next="/" />;
  }
  // A session cookie is present but may be stale (signed out elsewhere):
  // ProfileRedirect waits for the server-confirmed auth check before
  // choosing between the own-profile redirect and Login Required, so a
  // just-logged-in user never flashes the card.
  return <ProfileRedirect />;
}
