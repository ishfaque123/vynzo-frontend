// Instant loading shell for home-feed navigation (Next.js App Router).
// Mirrors the loaded feed top area (composer + stories) and wrapper, so
// the first posts do not jump when the real page paints.
import SkeletonFeedTop from '@/components/SkeletonFeedTop';
import SkeletonPostCard from '@/components/SkeletonPostCard';

export default function HomeLoading() {
  return (
    <div className="mx-auto w-full max-w-xl py-6 md:max-w-5xl" role="status" aria-label="Loading feed">
      <SkeletonFeedTop />
      <div className="flex flex-col gap-3 px-4">
        <SkeletonPostCard />
        <SkeletonPostCard />
        <SkeletonPostCard />
      </div>
    </div>
  );
}
