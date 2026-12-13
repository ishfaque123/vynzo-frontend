// Instant loading shell for notifications navigation (Next.js App Router).
// Uses the same reserved-space shell as the page loading state, heading
// and filters included, so navigation never shows a heading-less list
// that jumps when the real page paints.
import NotificationsSkeleton from '@/components/NotificationsSkeleton';

export default function NotificationsLoading() {
  return <NotificationsSkeleton />;
}
