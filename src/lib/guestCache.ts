import { clearOfflineFeed } from './offline/feedCache';
import { clearFeedSnapshot } from './offline/feedSnapshot';

// Guest cache eviction (2026-11-29, guest feed): a separate 'guest'
// cache key alone is NOT enough. When a guest signs in, the guest
// identity's stored feed (IndexedDB page + localStorage snapshot) is
// evicted, so no stale guest state can survive into the signed-in
// session. The in-memory feed (HomeClient's module-level feedMemory)
// is reset separately in HomeClient when the viewer identity changes.
// Logout already clears every offline cache and snapshot in useAuth's
// settleSessionEnded, so this is the login-side counterpart. All
// steps are best-effort and never throw.
export const GUEST_VIEWER_ID = 'guest';

export async function clearGuestFeedCache(): Promise<void> {
  try {
    clearFeedSnapshot(GUEST_VIEWER_ID);
  } catch {
    // Best-effort cleanup only.
  }
  try {
    await clearOfflineFeed(GUEST_VIEWER_ID);
  } catch {
    // Best-effort cleanup only.
  }
  try {
    // Any guest-scoped sessionStorage keys (none are written today
    // besides the boot-heal flag, which is not guest-scoped and is
    // deliberately left alone) would be removed here.
    if (typeof window !== 'undefined') {
      const keys: string[] = [];
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const key = window.sessionStorage.key(i);
        if (key && key.startsWith('frianzo:guest:')) keys.push(key);
      }
      for (const key of keys) window.sessionStorage.removeItem(key);
    }
  } catch {
    // Best-effort cleanup only.
  }
}
