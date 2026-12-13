import Skeleton from './Skeleton';

// Layout-matching profile skeleton (2026-12-13, item 3): shared by the
// route loading shell (src/app/u/[username]/loading.tsx) and
// ProfileClient's own loading state, so the first paint, the client
// wait, and the real profile all share one shape — cover, avatar, name,
// bio, counts, button, highlights, tabs — and content replaces it in
// place with no blank white gap and no jump. Shimmer colours, including
// dark mode, come from .skeleton-shimmer in globals.css.
export default function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-xl pb-6" role="status" aria-label="Loading profile">
      <div className="skeleton-shimmer h-32 w-full" />
      <div className="px-4">
        <div className="-mt-10 mb-2 flex items-end justify-between">
          <Skeleton className="h-20 w-20 shrink-0 rounded-full border-4 border-white" />
          <div className="flex gap-2 pb-1">
            <Skeleton className="h-9 w-9 rounded-full" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
        </div>
        <Skeleton className="h-6 w-44 max-w-[60%]" />
        <Skeleton className="mt-2 h-4 w-full max-w-sm" />
        <Skeleton className="mt-1.5 h-4 w-2/3 max-w-xs" />
        <div className="mt-4 flex border-y py-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex flex-1 flex-col items-center">
              <Skeleton className="h-5 w-8" />
              <Skeleton className="h-4 w-12" />
            </div>
          ))}
        </div>
        <Skeleton className="mt-4 h-10 w-full rounded-lg" />
      </div>
      <div className="mt-4 flex gap-4 px-4 pb-1">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex w-16 shrink-0 flex-col items-center gap-1">
            <Skeleton className="h-16 w-16 rounded-full" />
            <Skeleton className="h-3 w-10" />
          </div>
        ))}
      </div>
      <div className="mt-4 flex border-y">
        {['Posts', 'Reels', 'Photos'].map((t) => (
          <div key={t} className="flex flex-1 justify-center py-2.5">
            <Skeleton className="h-4 w-12" />
          </div>
        ))}
      </div>
      <div className="flex justify-center py-6">
        <div className="h-7 w-7 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />
      </div>
    </div>
  );
}
