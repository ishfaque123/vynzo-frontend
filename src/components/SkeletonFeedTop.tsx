import Skeleton from './Skeleton';

// Reserved-space skeleton for the feed top area (composer + stories).
// Heights mirror the real components so nothing moves when they arrive:
// composer row is 46px (py-2.5 pill) with mb-3; a story item is a 56px
// circle, a 4px gap and a ~17px label line, in a mb-3 / pb-1 row.
export default function SkeletonFeedTop() {
  return (
    <div aria-hidden="true">
      <div className="mb-3 flex w-full items-center gap-2 px-4">
        <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
        <Skeleton className="h-[46px] flex-1 rounded-full" />
        <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
      </div>
      <div className="px-4">
        <div className="mb-3 flex gap-3 overflow-hidden pb-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex flex-shrink-0 flex-col items-center gap-1">
              <Skeleton className="h-14 w-14 rounded-full" />
              <Skeleton className="h-[17px] w-10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
