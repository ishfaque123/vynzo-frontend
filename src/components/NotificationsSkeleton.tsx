import Skeleton from './Skeleton';
import SkeletonNotificationRow from './SkeletonNotificationRow';

const FILTER_LABELS = ['All', 'Likes', 'Comments', 'Follows'];

// Reserved-space loading shell for notifications. The heading and filter
// pills are present from the first frame (same classes as the loaded
// page), so the list does not jump down when the data arrives. The
// header action buttons are not known yet, so their space is reserved
// with skeleton bars instead of appearing late and pushing the heading.
export default function NotificationsSkeleton() {
  return (
    <div className="mx-auto max-w-xl px-2 py-2 pb-20" role="status" aria-label="Loading notifications">
      <div className="flex items-center justify-between px-2 py-2">
        <h1 className="text-lg font-semibold">Notifications</h1>
        <div className="flex items-center gap-3" aria-hidden="true">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-5 w-14" />
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto px-2 py-1" aria-hidden="true">
        {FILTER_LABELS.map((label, i) => (
          <span
            key={label}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium ${
              i === 0 ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {label}
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-0.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <SkeletonNotificationRow key={i} />
        ))}
      </div>
    </div>
  );
}
