'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Avatar from './Avatar';
import VerifiedBadge from './VerifiedBadge';
import Toast from './Toast';
import { fetchFriendSuggestions, syncContactsAutomatically, type SuggestedUser } from '@/lib/api/suggestionApi';
import { sendFriendRequest } from '@/lib/api/friendRequestApi';

export const PEOPLE_SECTION_MIN = 3;

function saveFeedScroll() {
  try {
    window.dispatchEvent(new CustomEvent('frianzo:feed-save-scroll', {
      detail: { scrollY: window.scrollY },
    }));
  } catch { /* navigation must never break */ }
}

function PeopleIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.2 3.2-5 6.5-5s5.7 1.8 6.5 5" />
      <circle cx="17.5" cy="9" r="2.5" /><path d="M16 15.2c2.8-.2 4.8 1.5 5.5 4.3" />
    </svg>
  );
}

function AddFriendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <circle cx="10" cy="8" r="3.5" /><path d="M3.5 20c.8-3.2 3.2-5 6.5-5 1.4 0 2.7.3 3.8 1" />
      <path d="M18 14v6M15 17h6" />
    </svg>
  );
}

export function PeopleCard({
  user,
  state,
  busy,
  onAdd,
  onRemove,
}: {
  user: SuggestedUser;
  state?: 'requested' | 'friends';
  busy?: boolean;
  onAdd: (user: SuggestedUser) => void;
  onRemove?: (user: SuggestedUser) => void;
}) {
  const name = user.displayName || user.username || 'Frianzo user';
  const photo = user.profilePictureUrl || user.coverPhotoUrl;
  const profileHref = user.username ? `/u/${encodeURIComponent(user.username)}` : '#';
  return (
    <article className="w-[240px] shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 lg:w-[220px]">
      <Link href={profileHref} onClick={saveFeedScroll} aria-label={`View ${name}`} className="relative block aspect-[4/5] bg-slate-200 dark:bg-slate-800">
        {photo ? (
          <img src={photo} alt="" loading="lazy" draggable={false}
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center">
            <Avatar url={null} name={name} px={96} />
          </span>
        )}
      </Link>
      <div className="p-3">
        <Link href={profileHref} onClick={saveFeedScroll} className="flex min-w-0 items-center gap-1 text-[17px] font-bold leading-tight text-slate-900 hover:underline dark:text-white">
          <span className="truncate">{name}</span>
          {user.isVerified && <VerifiedBadge size="sm" />}
        </Link>
        <p className="mt-1 flex min-h-5 items-center gap-1.5 truncate text-sm text-slate-500 dark:text-slate-400">
          {user.mutualFriends?.[0] && (
            <Avatar url={user.mutualFriends[0].profilePictureUrl} name={user.mutualFriends[0].displayName} px={18} />
          )}
          <span className="truncate">{user.reasonLabel || 'Suggested for you'}</span>
        </p>
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={!!state || busy} onClick={() => onAdd(user)}
            className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#1877F2] px-2 text-[15px] font-semibold text-white disabled:bg-slate-200 disabled:text-slate-600 dark:disabled:bg-slate-700 dark:disabled:text-slate-300">
            {!state && <AddFriendIcon />}
            {state === 'requested' ? 'Requested' : state === 'friends' ? 'Friends' : 'Add friend'}
          </button>
          {onRemove && !state && (
            <button type="button" onClick={() => onRemove(user)}
              className="h-10 flex-1 rounded-lg bg-slate-200 px-2 text-[15px] font-semibold text-slate-800 dark:bg-slate-700 dark:text-white">
              Remove
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function usePeopleActions() {
  const [states, setStates] = useState<Record<string, 'requested' | 'friends'>>({});
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const inflight = useRef<Set<string>>(new Set());

  const addFriend = useCallback(async (user: SuggestedUser) => {
    if (inflight.current.has(user.id)) return;
    inflight.current.add(user.id);
    setBusyIds((prev) => new Set(prev).add(user.id));
    setStates((prev) => ({ ...prev, [user.id]: 'requested' }));
    try {
      // Owner order: Add friend always sends a real friend request.
      // It never follows directly, even for a public account.
      const result = await sendFriendRequest(user.id);
      if (result?.success) {
        setStates((prev) => ({ ...prev, [user.id]: 'requested' }));
      } else if (result?.error?.code === 'ALREADY_FOLLOWING') {
        setStates((prev) => ({ ...prev, [user.id]: 'friends' }));
      } else {
        setStates((prev) => { const next = { ...prev }; delete next[user.id]; return next; });
        setToast({ message: result?.error?.message || 'Could not send the friend request. Please try again.', type: 'error' });
      }
    } catch {
      setStates((prev) => { const next = { ...prev }; delete next[user.id]; return next; });
      setToast({ message: 'Could not send the friend request. Please try again.', type: 'error' });
    } finally {
      inflight.current.delete(user.id);
      setBusyIds((prev) => { const next = new Set(prev); next.delete(user.id); return next; });
    }
  }, []);

  return { states, busyIds, toast, setToast, addFriend };
}

export default function PeopleYouMayKnowSection({ userId }: { userId: string }) {
  const [users, setUsers] = useState<SuggestedUser[]>([]);
  const [settled, setSettled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const { states, busyIds, toast, setToast, addFriend } = usePeopleActions();

  const loadUsers = useCallback(async () => {
    try {
      const result = await fetchFriendSuggestions(1);
      if (result.success && result.data) setUsers(result.data.users);
    } catch { /* hide the section on failure */ }
    setSettled(true);
  }, []);

  useEffect(() => {
    void loadUsers();
    // Owner order 2026-12-15: contacts sync WITHOUT a button. First
    // signed-in Feed visit in the Android app triggers the one-time
    // automatic sync (Android shows its system permission dialog that
    // once; a denial is remembered and never re-asked). On the web
    // this is a no-op — Chrome's picker needs a tap. Silent either
    // way: no toast, contacts simply appear first after a match.
    let alive = true;
    syncContactsAutomatically(userId)
      .then((result) => {
        if (alive && result.status === 'matched') void loadUsers();
      })
      .catch(() => { /* auto-sync must never break the Feed */ });
    return () => { alive = false; };
  }, [userId, loadUsers]);

  if (hidden || (settled && users.length < PEOPLE_SECTION_MIN)) return null;
  if (!settled) {
    return (
      <section aria-hidden="true" className="my-4 bg-white py-3 shadow-sm dark:bg-slate-900 lg:rounded-xl">
        <div className="flex items-center gap-2 px-4 text-slate-900 dark:text-white">
          <PeopleIcon /><h2 className="text-lg font-bold">People you may know</h2>
        </div>
        <div className="mt-3 flex gap-3 overflow-hidden px-4">
          {[0, 1, 2].map((i) => <div key={i} className="h-[390px] w-[240px] shrink-0 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800 lg:w-[220px]" />)}
        </div>
      </section>
    );
  }

  return (
    <section aria-label="People you may know" className="my-4 bg-white py-3 shadow-sm dark:bg-slate-900 lg:rounded-xl">
      <div className="flex items-center justify-between px-4">
        <div className="flex items-center gap-2 text-slate-900 dark:text-white">
          <PeopleIcon /><h2 className="text-lg font-bold">People you may know</h2>
        </div>
        <button type="button" aria-label="Hide people you may know" onClick={() => setHidden(true)}
          className="flex h-9 w-9 items-center justify-center rounded-full text-2xl leading-none text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">×</button>
      </div>
      <div className="mt-3 flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {users.map((user) => (
          <PeopleCard key={user.id} user={user} state={states[user.id]} busy={busyIds.has(user.id)}
            onAdd={addFriend} onRemove={(item) => setUsers((prev) => prev.filter((u) => u.id !== item.id))} />
        ))}
      </div>
      <Link href="/people-you-may-know" onClick={saveFeedScroll}
        className="mt-2 block py-1 text-center text-[15px] font-semibold text-slate-600 hover:underline dark:text-slate-300">
        See all <span aria-hidden="true">›</span>
      </Link>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </section>
  );
}
