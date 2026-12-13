// Instant loading shell for profile navigation (2026-12-13, item 3).
// The page shell waits on the server profile check before ProfileClient
// can mount, so returning null here left a blank white page under the
// header on first open. The shared ProfileSkeleton fills that gap with
// the same shape ProfileClient shows while loading and the real profile
// replaces in place. On a cached return the shell is replaced by the
// saved profile as soon as the page is ready — no refetch from zero.
import ProfileSkeleton from '@/components/ProfileSkeleton';

export default function ProfileLoading() {
  return <ProfileSkeleton />;
}
