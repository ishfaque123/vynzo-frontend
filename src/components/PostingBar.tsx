'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import {
  discardPendingPostUpload,
  getPendingPostUpload,
  retryPendingPostUpload,
  subscribePendingPostUpload,
} from '@/lib/pendingPostUpload';
import LimitCompleteCard from '@/components/LimitCompleteCard';

function CheckIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" /><polyline points="8.5 12.5 11 15 15.5 9.5" />
    </svg>
  );
}

// Background post upload held in lib/pendingPostUpload.
// Owner order 2026-12-19 (Facebook screenshot): in the Feed it sits
// inline below the stories row — thumbnail left, "Posting... /
// Keep Frianzo open.", spinner ring right. On every other page
// Shell renders the original slim bottom bar, so the upload state
// stays visible across client-side navigation. Card UI only: the
// upload logic in lib/pendingPostUpload is unchanged.
export default function PostingBar({ variant = 'overlay' }: { variant?: 'overlay' | 'feed' }) {
  const inFeed = variant === 'feed';
  const upload = useSyncExternalStore(
    subscribePendingPostUpload,
    getPendingPostUpload,
    () => null,
  );
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The published confirmation shows briefly, then the bar clears
  // itself. The new post is already at the top of the feed by then.
  useEffect(() => {
    if (upload?.status !== 'published') return;
    hideTimerRef.current = setTimeout(() => discardPendingPostUpload(), 4000);
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [upload?.status]);

  if (!upload) return null;

  return (
    <div className={inFeed ? 'px-0' : 'pointer-events-none fixed inset-x-0 top-0 z-50 px-4 pt-[calc(env(safe-area-inset-top,0px)+12px)]'}>
      <div className={inFeed
        ? 'relative flex items-center gap-3 overflow-hidden border-y border-slate-200 bg-white px-4 py-3'
        : 'pointer-events-auto relative mx-auto flex max-w-xl items-center gap-3 overflow-hidden rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xl'}>
        {upload.imagePreviewUrl && (
          <img src={upload.imagePreviewUrl} alt="" className={`${inFeed ? 'h-12 w-12 rounded-md' : 'h-10 w-10 rounded-lg'} shrink-0 object-cover`} />
        )}
        {upload.status === 'posting' && (
          <>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-medium text-slate-800">Uploading - {upload.progress}%</p>
              <p className="truncate text-sm text-slate-500">Keep Frianzo open.</p>
            </div>
            <span className="shrink-0 text-sm font-semibold text-blue-600">{upload.progress}%</span>
            <div className={`${inFeed ? 'h-7 w-7 border-[3px]' : 'h-5 w-5 border-2'} shrink-0 animate-spin rounded-full border-slate-300 border-t-slate-700`} role="status" aria-label="Posting" />
          </>
        )}
        {upload.status === 'posting' && (
          <span className="absolute inset-x-0 bottom-0 h-1 bg-blue-600 transition-all" style={{ width: `${upload.progress}%` }} />
        )}
        {upload.status === 'published' && (
          <>
            <span className="shrink-0 text-green-600"><CheckIcon /></span>
            <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700">Your post has been published</p>
          </>
        )}
        {upload.status === 'failed' && (
          <>
            {upload.errorCode === 'DAILY_LIMIT_REACHED' ? (
              // Daily upload limit (owner order 2026-11-30): the "Limit
              // Complete" card instead of the plain server error text.
              // The bar itself is the card; no Retry, only Discard.
              <LimitCompleteCard kind="post" bare />
            ) : (
              <p className="min-w-0 flex-1 text-sm font-medium text-red-600">{upload.error || 'Failed to create post'}</p>
            )}
            {upload.errorCode !== 'DAILY_LIMIT_REACHED' && (
              <button onClick={retryPendingPostUpload} className="shrink-0 rounded-full bg-slate-900 px-4 py-1.5 text-sm font-medium text-white">Retry</button>
            )}
            <button onClick={discardPendingPostUpload} className="shrink-0 rounded-full border border-slate-200 px-4 py-1.5 text-sm font-medium text-slate-700">Discard</button>
          </>
        )}
      </div>
    </div>
  );
}
