// GUEST SEEN ROTATION (2026-12-14): signed-in viewers get SEEN RULE 2
// from post_views on the server, so a refresh rotates to unseen posts.
// Guests have no server identity, so the same deterministic ranking
// returned the identical first page on every reload ("same post" bug).
// The guest's shown post ids live here in localStorage instead and are
// sent as ?exclude= on the first-page fetch; the backend seeds its
// seen set with them, so guest refresh/reload rotates exactly like
// signed-in. Capped FIFO: after 200 shown posts the oldest fall out
// and may resurface, which bounds storage and the exclude URL length.
// All steps are best-effort and never throw: a storage failure just
// means the guest feed behaves as it did before this fix.
const GUEST_SEEN_KEY = 'frianzo:guest:seen-posts-v1';
const MAX_GUEST_SEEN = 200;

export function readGuestSeenPostIds(): string[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(GUEST_SEEN_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id) => typeof id === 'string' && id.length > 0).slice(-MAX_GUEST_SEEN);
  } catch {
    return [];
  }
}

export function addGuestSeenPostIds(ids: string[]): void {
  try {
    if (typeof window === 'undefined' || ids.length === 0) return;
    const merged = [...readGuestSeenPostIds()];
    const have = new Set(merged);
    for (const id of ids) {
      if (typeof id === 'string' && id.length > 0 && !have.has(id)) {
        have.add(id);
        merged.push(id);
      }
    }
    window.localStorage.setItem(GUEST_SEEN_KEY, JSON.stringify(merged.slice(-MAX_GUEST_SEEN)));
  } catch {
    // Best-effort only.
  }
}

// Corpus exhausted: the backend fell back to already-seen posts
// (never-empty rule). Restart the rotation from the page on screen so
// the next reload moves on instead of repeating this page forever.
export function resetGuestSeenPostIds(ids: string[]): void {
  try {
    if (typeof window === 'undefined') return;
    const clean = ids.filter((id) => typeof id === 'string' && id.length > 0).slice(-MAX_GUEST_SEEN);
    window.localStorage.setItem(GUEST_SEEN_KEY, JSON.stringify(clean));
  } catch {
    // Best-effort only.
  }
}
