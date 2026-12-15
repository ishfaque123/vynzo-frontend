'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Avatar from './Avatar';
import VerifiedBadge from './VerifiedBadge';
import Toast from './Toast';
import { fetchDailyPeople, syncContactsAutomatically, type SuggestedUser } from '@/lib/api/suggestionApi';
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
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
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
    <article className="flex w-full items-start gap-3 py-3">
      <Link href={profileHref} onClick={saveFeedScroll} aria-label={`View ${name}`} className="shrink-0">
        <Avatar url={photo} name={name} px={72} />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={profileHref} onClick={saveFeedScroll} className="flex min-w-0 items-center gap-1 text-base font-bold leading-5 text-slate-900 hover:underline dark:text-white">
          <span className="truncate">{name}</span>
          {user.isVerified && <VerifiedBadge size="sm" />}
        </Link>
        <p className="mt-0.5 flex min-h-5 items-center gap-1.5 truncate text-sm leading-5 text-slate-500 dark:text-slate-400">
          {user.mutualFriends?.[0] && (
            <Avatar url={user.mutualFriends[0].profilePictureUrl} name={user.mutualFriends[0].displayName} px={18} />
          )}
          <span className="truncate">{user.reasonLabel || 'Suggested for you'}</span>
        </p>
        <div className="mt-2 flex gap-2">
          <button type="button" disabled={!!state || busy} onClick={() => onAdd(user)}
            className="flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1877F2] px-3 text-sm font-semibold text-white disabled:bg-slate-200 disabled:text-slate-600 dark:disabled:bg-slate-700 dark:disabled:text-slate-300">
            {!state && <AddFriendIcon />}
            {state === 'requested' ? 'Requested' : state === 'friends' ? 'Friends' : 'Add friend'}
          </button>
          {onRemove && !state && (
            <button type="button" onClick={() => onRemove(user)}
              className="h-9 min-w-0 flex-1 whitespace-nowrap rounded-lg bg-slate-200 px-3 text-sm font-semibold text-slate-800 dark:bg-slate-700 dark:text-white">
              Remove
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

// Feed card (owner 2026-12-15): horizontal scroll to the right, like
// before — photo on top, name, reason, Add friend, Remove. The
// See-all page keeps the Facebook list rows (PeopleCard above).
export function PeopleFeedCard({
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
  onRemove: (user: SuggestedUser) => void;
}) {
  const name = user.displayName || user.username || 'Frianzo user';
  const photo = user.profilePictureUrl || user.coverPhotoUrl;
  const profileHref = user.username ? `/u/${encodeURIComponent(user.username)}` : '#';
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoLoaded, setPhotoLoaded] = useState(false);
  useEffect(() => { setPhotoFailed(false); setPhotoLoaded(false); }, [photo]);
  return (
    <article className="flex w-[148px] shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
      <Link href={profileHref} onClick={saveFeedScroll} aria-label={`View ${name}`} className="block">
        {photo && !photoFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          // Gated reveal: grey box while downloading, whole photo at
          // once on load — never top-to-bottom on slow connections.
          <span className="block h-[148px] w-full bg-slate-200 dark:bg-slate-700">
            <img src={photo} alt="" draggable={false} ref={(el) => { if (el?.complete && el.naturalWidth > 0) setPhotoLoaded(true); }} onLoad={() => setPhotoLoaded(true)} onError={() => setPhotoFailed(true)}
              className={`h-[148px] w-full object-cover transition-opacity duration-300 ${photoLoaded ? 'opacity-100' : 'opacity-0'}`} />
          </span>
        ) : (
          <div className="flex h-[148px] w-full items-center justify-center bg-slate-200 text-5xl font-bold text-slate-500 dark:bg-slate-700 dark:text-slate-300" aria-hidden="true">
            {(name.trim()[0] || '?').toUpperCase()}
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-3">
        <Link href={profileHref} onClick={saveFeedScroll}
          className="flex min-w-0 items-center gap-1 text-[15px] font-bold leading-5 text-slate-900 hover:underline dark:text-white">
          <span className="truncate">{name}</span>
          {user.isVerified && <VerifiedBadge size="sm" />}
        </Link>
        <p className="mt-0.5 flex min-h-5 items-center gap-1.5 text-[13px] leading-5 text-slate-500 dark:text-slate-400">
          {user.mutualFriends?.[0] && (
            <Avatar url={user.mutualFriends[0].profilePictureUrl} name={user.mutualFriends[0].displayName} px={16} />
          )}
          <span className="truncate">{user.reasonLabel || 'Suggested for you'}</span>
        </p>
        <button type="button" disabled={!!state || busy} onClick={() => onAdd(user)}
          className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1877F2] px-3 text-sm font-semibold text-white disabled:bg-slate-200 disabled:text-slate-600 dark:disabled:bg-slate-700 dark:disabled:text-slate-300">
          {!state && <AddFriendIcon />}
          {state === 'requested' ? 'Requested' : state === 'friends' ? 'Friends' : 'Add friend'}
        </button>
        {!state && (
          <button type="button" onClick={() => onRemove(user)}
            className="mt-2 h-9 w-full whitespace-nowrap rounded-lg bg-slate-200 px-3 text-sm font-semibold text-slate-800 dark:bg-slate-700 dark:text-white">
            Remove
          </button>
        )}
      </div>
    </article>
  );
}

// Removed / already-added people must not come back in the daily
// six. The server already excludes pending requests and followed
// people; this per-account device list covers Remove (which has no
// server record) and the moment right after Add friend.
const peopleExcludedKey = (userId: string) => `frianzo:people-excluded:v1:${userId}`;

export function readPeopleExcluded(userId: string): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(peopleExcludedKey(userId)) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string').slice(-200) : [];
  } catch {
    return [];
  }
}

export function rememberPeopleExcluded(userId: string, id: string): string[] {
  const next = [...new Set([...readPeopleExcluded(userId), id])].slice(-200);
  try {
    window.localStorage.setItem(peopleExcludedKey(userId), JSON.stringify(next));
  } catch { /* storage unavailable: exclusion lasts this visit */ }
  return next;
}

export function usePeopleActions() {
  const [states, setStates] = useState<Record<string, 'requested' | 'friends'>>({});
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const inflight = useRef<Set<string>>(new Set());

  // Returns true when the request went out (or they are already
  // friends), so the Feed section can exclude that person and
  // backfill the next card. See-all keeps the Requested state.
  const addFriend = useCallback(async (user: SuggestedUser): Promise<boolean> => {
    if (inflight.current.has(user.id)) return false;
    inflight.current.add(user.id);
    setBusyIds((prev) => new Set(prev).add(user.id));
    setStates((prev) => ({ ...prev, [user.id]: 'requested' }));
    try {
      // Owner order: Add friend always sends a real friend request.
      // It never follows directly, even for a public account.
      const result = await sendFriendRequest(user.id);
      if (result?.success) {
        setStates((prev) => ({ ...prev, [user.id]: 'requested' }));
        return true;
      }
      if (result?.error?.code === 'ALREADY_FOLLOWING') {
        setStates((prev) => ({ ...prev, [user.id]: 'friends' }));
        return true;
      }
      setStates((prev) => { const next = { ...prev }; delete next[user.id]; return next; });
      setToast({ message: result?.error?.message || 'Could not send the friend request. Please try again.', type: 'error' });
      return false;
    } catch {
      setStates((prev) => { const next = { ...prev }; delete next[user.id]; return next; });
      setToast({ message: 'Could not send the friend request. Please try again.', type: 'error' });
      return false;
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
  const usersRef = useRef<SuggestedUser[]>([]);
  usersRef.current = users;
  const excludedRef = useRef<string[]>([]);

  // Daily six: server picks today's set (contacts, then referrals,
  // then city; photo first; new set every day). Removed/added ids
  // from this device are excluded so they never come back.
  const loadUsers = useCallback(async () => {
    excludedRef.current = readPeopleExcluded(userId);
    try {
      const result = await fetchDailyPeople(excludedRef.current);
      if (result.success && result.data) {
        const excluded = new Set(excludedRef.current);
        setUsers(result.data.users.filter((user) => !excluded.has(user.id)).slice(0, 6));
      }
    } catch { /* hide the section on failure */ }
    setSettled(true);
  }, [userId]);

  // Remove / Add: that card goes, the next person backfills in the
  // same slot. The rest of today's six does not reshuffle.
  const replaceCard = useCallback(async (removed: SuggestedUser) => {
    excludedRef.current = rememberPeopleExcluded(userId, removed.id);
    const shown = usersRef.current;
    const index = shown.findIndex((user) => user.id === removed.id);
    const rest = shown.filter((user) => user.id !== removed.id);
    // Update the ref synchronously too: rapid Remove/Add taps must
    // not read a stale list and resurrect an already-removed card.
    usersRef.current = rest;
    setUsers(rest);
    try {
      const result = await fetchDailyPeople([...excludedRef.current, ...rest.map((user) => user.id)]);
      const next = result.success && result.data
        ? result.data.users.find((user) => !excludedRef.current.includes(user.id)
          && !usersRef.current.some((shownUser) => shownUser.id === user.id))
        : undefined;
      if (next) {
        setUsers((prev) => {
          if (prev.some((user) => user.id === next.id) || prev.length >= 6) return prev;
          const copy = [...prev];
          copy.splice(Math.min(Math.max(index, 0), copy.length), 0, next);
          usersRef.current = copy;
          return copy;
        });
      }
    } catch { /* card simply stays removed */ }
  }, [userId]);

  const handleAdd = useCallback(async (user: SuggestedUser) => {
    const sent = await addFriend(user);
    if (sent) {
      setToast({ message: 'Friend request sent', type: 'success' });
      void replaceCard(user);
    }
  }, [addFriend, replaceCard, setToast]);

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
          {[0, 1, 2].map((i) => <div key={i} className="h-[280px] w-[148px] shrink-0 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />)}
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
      <div className="mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
        {users.slice(0, 6).map((user) => (
          <PeopleFeedCard key={user.id} user={user} state={states[user.id]} busy={busyIds.has(user.id)}
            onAdd={handleAdd} onRemove={(item) => void replaceCard(item)} />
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
