'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Avatar from '@/components/Avatar';
import Toast from '@/components/Toast';
import { toggleFollow } from '@/lib/api/userApi';
import { sendFriendRequest } from '@/lib/api/friendRequestApi';
import {
  fetchFriendSuggestions,
  fetchContactSalt,
  matchContacts,
  hashContactNumbers,
  isContactPickerAvailable,
  pickContactNumbers,
  type SuggestedUser,
} from '@/lib/api/suggestionApi';

// Onboarding Step 3: Find Friends. Shown after the photo step.
// One mixed scrolling list — contacts first, then same city, province,
// country, then world (nearby countries first). No tabs, no @username,
// no context line on the cards: each card is only a photo, a full name
// and an "Add Friend" button. 10 people per page, more load on scroll.
// Skip (top-right) and Done (fixed at the bottom) both go to the Home
// Feed, and this step never shows again after that.
export default function FindFriendsStep({ onFinish }: { onFinish: () => void }) {
  const [users, setUsers] = useState<SuggestedUser[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  // A failed page-2+ load is a different state from a failed first load:
  // the list is already showing, so the error needs its own retry button
  // at the bottom instead of replacing the list.
  const [loadMoreError, setLoadMoreError] = useState(false);
  // 'friends' after Add Friend is tapped on a public account (the
  // follow is created at once); 'requested' for private accounts — a
  // REAL friend request is sent (FriendRequest row), and the follow is
  // only created when the other person accepts it on the Friend
  // Requests page. Nothing is followed while a request is pending.
  const [addedState, setAddedState] = useState<Record<string, 'friends' | 'requested'>>({});
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  // Synchronous in-flight guard: busyIds is React state, so two rapid
  // taps before the next render could both pass the guard. The ref
  // flips in the same tick as the tap, so the second tap is dropped.
  const inflightRef = useRef<Set<string>>(new Set());
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const loadSeq = useRef(0);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  // The contacts permission is requested automatically, once, when this
  // page opens — never again from the automatic path. The fallback
  // button ("Find people from your contacts") appears ONLY when the
  // picker IS available but the automatic attempt failed (no gesture,
  // denied, dismissed, network error) and no contacts were matched:
  // tapping it opens the picker from a real user gesture. When the
  // picker is UNAVAILABLE (WebView, desktop browser) there is no
  // button at all — tapping it could never open the picker, so it
  // would be a dead button in the native app. The button hides as
  // soon as a contact match succeeds, and it never shows when the
  // automatic attempt worked. Location suggestions load regardless,
  // either way.
  const contactsAttemptedRef = useRef(false);
  const [showContactFallback, setShowContactFallback] = useState(false);
  const [contactFallbackBusy, setContactFallbackBusy] = useState(false);
  // Synchronous in-flight guard for the fallback button: the busy
  // state above is React state, so two rapid taps before the next
  // render could both invoke the picker. The ref flips in the same
  // tick as the tap, so the second tap is dropped — same pattern as
  // handleAddFriend's inflightRef. It is set (and cleared) around the
  // picker call without any await in between, so the user gesture the
  // browser needs is not lost.

  const contactFallbackInflightRef = useRef(false);

  const loadPage = useCallback(async (nextPage: number, reset: boolean) => {
    const seq = ++loadSeq.current;
    if (reset) {
      setLoading(true);
      setLoadError(false);
      setLoadMoreError(false);
    } else {
      setLoadingMore(true);
      setLoadMoreError(false);
    }
    try {
      const result = await fetchFriendSuggestions(nextPage);
      // A newer load started since: drop this stale result.
      if (loadSeq.current !== seq) return;
      if (!result.success || !result.data) {
        if (reset) setLoadError(true);
        else setLoadMoreError(true);
        return;
      }
      const { users: pageUsers, pagination } = result.data;
      if (reset) {
        setUsers(pageUsers);
      } else {
        setUsers((prev) => {
          const seen = new Set(prev.map((u) => u.id));
          return [...prev, ...pageUsers.filter((u) => !seen.has(u.id))];
        });
      }
      setPage(pagination.page);
      setHasNext(pagination.hasNext);
      setLoadMoreError(false);
    } catch {
      if (loadSeq.current !== seq) return;
      if (reset) setLoadError(true);
      else setLoadMoreError(true);
    } finally {
      if (loadSeq.current === seq) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  const attemptContactImport = useCallback(async () => {
    if (contactsAttemptedRef.current) return;
    contactsAttemptedRef.current = true;
    if (!isContactPickerAvailable()) {
      // The picker cannot open here at all (WebView, desktop browser):
      // do NOT show the fallback button — tapping it could never open
      // the picker, so it would be a dead button. Just continue with
      // the location suggestions.
      return;
    }
    try {
      // The picker needs a user gesture: it is opened at once, in
      // parallel with the salt fetch, so any transient activation left
      // from the tap that opened this step is still valid. Awaiting the
      // salt first could let the gesture expire before the picker opens.
      const [numbers, saltResult] = await Promise.all([pickContactNumbers(), fetchContactSalt()]);
      if (numbers.length === 0) {
        // The picker opened but the chosen contacts have no phone
        // numbers — nothing to match, so offer the retry button.
        setShowContactFallback(true);
        return;
      }
      if (!saltResult.success || !saltResult.data?.salt) {
        setShowContactFallback(true);
        return;
      }
      const hashes = await hashContactNumbers(numbers, saltResult.data.salt);
      if (hashes.length === 0) {
        setShowContactFallback(true);
        return;
      }
      const result = await matchContacts(hashes);
      if (!result.success || !result.data?.users?.length) {
        // Matching ran but found nobody on Frianzo: the attempt itself
        // worked, so this is not a picker failure — keep the button
        // hidden and show the location suggestions as they are.
        return;
      }
      // Contacts matched: hide the fallback and reload page 1 — the
      // server puts contacts first. The matched IDs are held
      // server-side (written by the contacts endpoint).
      setShowContactFallback(false);
      await loadPage(1, true);
    } catch {
      // Denied, dismissed, no gesture, network failure — show the
      // fallback button so the user can retry from a tap. The other
      // sources already loaded (or are loading) without contacts.
      setShowContactFallback(true);
    }
  }, [loadPage]);

  // Fallback button tap: the picker is invoked synchronously, inside
  // this click handler, so the browser treats it as a user gesture and
  // allows it. Any await before that call could let the gesture
  // expire. On a successful match the button hides and page 1 reloads
  // with contacts first; on any failure it stays visible for a retry.
  async function handleContactFallbackClick() {
    if (!isContactPickerAvailable()) {
      // The picker is not available (it can only be shown when it is):
      // hide the button instead of failing again on a dead tap.
      setShowContactFallback(false);
      return;
    }
    if (contactFallbackInflightRef.current) return;
    contactFallbackInflightRef.current = true;
    // Invoke the picker FIRST, before any await and before setState —
    // this is the user gesture the browser needs.
    const numbersPromise = pickContactNumbers();
    const saltPromise = fetchContactSalt();
    setContactFallbackBusy(true);
    try {
      const [numbers, saltResult] = await Promise.all([numbersPromise, saltPromise]);
      if (numbers.length === 0) return;
      if (!saltResult.success || !saltResult.data?.salt) return;
      const hashes = await hashContactNumbers(numbers, saltResult.data.salt);
      if (hashes.length === 0) return;
      const result = await matchContacts(hashes);
      if (!result.success || !result.data?.users?.length) return;
      setShowContactFallback(false);
      await loadPage(1, true);
    } catch {
      // Dismissed / denied / no gesture — keep the button visible.
    } finally {
      contactFallbackInflightRef.current = false;
      setContactFallbackBusy(false);
    }
  }

  useEffect(() => {
    loadPage(1, true);
    attemptContactImport();
  }, [loadPage, attemptContactImport]);

  // Infinite scroll: 10 per page, the next page loads as the end of the
  // list comes into view. The loadMoreError guard stops the observer
  // from retrying on its own while the error is shown — only the
  // visible Try again button retries.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNext && !loadingMore && !loading && !loadMoreError) {
          loadPage(page + 1, false);
        }
      },
      { rootMargin: '400px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNext, loadingMore, loading, loadMoreError, page, loadPage]);

  function handleRetryLoadMore() {
    setLoadMoreError(false);
    loadPage(page + 1, false);
  }

  async function handleAddFriend(user: SuggestedUser) {
    // Synchronous guard: busyIds is state, so a second tap before the
    // next render would still see the old value and double-fire.
    if (inflightRef.current.has(user.id)) return;
    inflightRef.current.add(user.id);
    setBusyIds((prev) => new Set(prev).add(user.id));
    const addedLabel: 'friends' | 'requested' = user.isPrivate ? 'requested' : 'friends';
    // Optimistic: the button flips at once, and rolls back if the
    // request/follow does not go through.
    setAddedState((prev) => ({ ...prev, [user.id]: addedLabel }));
    try {
      if (user.isPrivate) {
        // Private account: send a REAL friend request — never follow
        // directly. The follow is created only when the other person
        // accepts it on the Friend Requests page.
        const result = await sendFriendRequest(user.id);
        if (result?.success) {
          setAddedState((prev) => ({ ...prev, [user.id]: 'requested' }));
        } else if (result?.error?.code === 'ALREADY_FOLLOWING') {
          // Raced with a follow made elsewhere: they are already
          // followed, so show the friends state instead of an error.
          setAddedState((prev) => ({ ...prev, [user.id]: 'friends' }));
        } else {
          setAddedState((prev) => {
            const next = { ...prev };
            delete next[user.id];
            return next;
          });
          setToast({ message: result?.error?.message || 'Could not send the friend request. Please try again.', type: 'error' });
        }
        return;
      }
      const result = await toggleFollow(user.id);
      if (result?.success) {
        if (result.data?.following) {
          setAddedState((prev) => ({ ...prev, [user.id]: addedLabel }));
        } else {
          setAddedState((prev) => {
            const next = { ...prev };
            delete next[user.id];
            return next;
          });
        }
      } else {
        setAddedState((prev) => {
          const next = { ...prev };
          delete next[user.id];
          return next;
        });
        setToast({ message: result?.error?.message || 'Could not add friend. Please try again.', type: 'error' });
      }
    } catch {
      setAddedState((prev) => {
        const next = { ...prev };
        delete next[user.id];
        return next;
      });
      setToast({ message: 'Could not add friend. Please try again.', type: 'error' });
    } finally {
      inflightRef.current.delete(user.id);
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(user.id);
        return next;
      });
    }
  }

  function handleRetry() {
    setLoadError(false);
    loadPage(1, true);
  }

  return (
    <div className="mx-auto max-w-md px-4 pt-12 pb-32">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Find Friends</h1>
          <p className="mt-2 text-sm text-slate-500">Discover people you know and follow them on Frianzo.</p>
        </div>
        <button
          type="button"
          onClick={onFinish}
          className="shrink-0 pt-1 text-sm font-medium text-[#1877F2] hover:underline"
        >
          Skip
        </button>
      </div>

      {showContactFallback && (
        // Fallback only: shown when the picker IS available but the
        // automatic contact attempt failed, and no contacts were
        // matched. A tap opens the picker from a real user gesture.
        // Hidden once a match succeeds. Never shown when the picker
        // is unavailable (WebView/desktop) — the tap could never
        // succeed there. Location suggestions load regardless.
        <button
          type="button"
          onClick={handleContactFallbackClick}
          disabled={contactFallbackBusy}
          className="mt-4 inline-flex items-center rounded-full border border-slate-300 px-4 py-1.5 text-[13px] font-semibold text-slate-900 hover:border-[#1877F2] hover:text-[#1877F2] disabled:opacity-50"
        >
          Find people from your contacts
        </button>
      )}

      <h2 className="mt-8 text-[15px] font-semibold text-slate-900">Suggested people</h2>

      {loading ? (
        <div className="flex justify-center py-10" role="status" aria-label="Loading people">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />
        </div>
      ) : loadError && users.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm text-slate-500">Could not load people. Please try again.</p>
          <button
            type="button"
            onClick={handleRetry}
            className="mt-4 rounded-full border border-slate-300 px-4 py-1.5 text-[13px] font-semibold text-slate-900 hover:border-[#1877F2] hover:text-[#1877F2]"
          >
            Try again
          </button>
        </div>
      ) : users.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">No people found yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100">
          {users.map((user) => {
            const added = addedState[user.id];
            const busy = busyIds.has(user.id);
            return (
              <li key={user.id} className="flex items-center gap-3 py-3">
                <Avatar url={user.profilePictureUrl} name={user.displayName} px={52} />
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-slate-900">
                  {user.displayName || 'Frianzo user'}
                </span>
                {added ? (
                  // Status button: permanently disabled, no onClick. A
                  // tap here must never call the follow API again — that
                  // would unfollow the person just added.
                  <button
                    type="button"
                    disabled
                    aria-label={added === 'requested' ? 'Friend request sent' : 'Already friends'}
                    className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#e4e6eb] px-4 py-1.5 text-[13px] font-semibold text-[#1e2530] disabled:opacity-50"
                  >
                    {added === 'requested' ? 'Requested' : 'Friends ✓'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleAddFriend(user)}
                    disabled={busy}
                    className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#1877F2] px-4 py-1.5 text-[13px] font-semibold text-white disabled:opacity-50"
                  >
                    Add Friend
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div ref={sentinelRef} aria-hidden="true" />
      {loadingMore && (
        <div className="flex justify-center py-4" role="status" aria-label="Loading more people">
          <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />
        </div>
      )}
      {loadMoreError && !loadingMore && (
        <div className="py-4 text-center">
          <p className="text-sm text-slate-500">Could not load more people.</p>
          <button
            type="button"
            onClick={handleRetryLoadMore}
            className="mt-3 rounded-full border border-slate-300 px-4 py-1.5 text-[13px] font-semibold text-slate-900 hover:border-[#1877F2] hover:text-[#1877F2]"
          >
            Try again
          </button>
        </div>
      )}

      <div className="fixed bottom-0 left-1/2 w-full max-w-md -translate-x-1/2 border-t border-slate-100 bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
        <button
          type="button"
          onClick={onFinish}
          className="h-[50px] w-full rounded-lg bg-[#1877F2] text-base font-semibold text-white"
        >
          Done
        </button>
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
