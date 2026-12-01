'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/useAuth';
import { fetchUserProfile, fetchFollowUsers, toggleFollow } from '@/lib/api/userApi';
import { getCachedProfile } from '../ProfileClient';
import VerifiedBadge from '@/components/VerifiedBadge';
import Avatar from '@/components/Avatar';
import Skeleton from '@/components/Skeleton';
import LoginRequiredCard from '@/components/LoginRequiredCard';

type FriendStatus = 'none' | 'following' | 'follow_back' | 'friends' | 'self';

type FollowUser = {
  id: string;
  username: string | null;
  displayName: string | null;
  profilePictureUrl: string | null;
  isVerified: boolean;
  isFollowing: boolean;
  // Added by the Follow Back fix. Optional so the page still works while an
  // older backend is serving it (then it falls back to the boolean).
  friendStatus?: FriendStatus;
};

// The server's friendStatus, or the old boolean when the field is missing.
function effectiveStatus(user: FollowUser): FriendStatus {
  return user.friendStatus ?? (user.isFollowing ? 'following' : 'none');
}

function followLabel(status: FriendStatus): string {
  if (status === 'friends') return 'Friend';
  if (status === 'following') return 'Following';
  if (status === 'follow_back') return 'Follow Back';
  return 'Follow';
}

// The toggle flips exactly one edge (viewer -> row person), so the next
// state follows from the previous one — same table as ProfileClient and
// FollowButton: follow_back -> friends, friends -> follow_back (they still
// follow the viewer), following -> none, none -> following.
function nextStatus(prev: FriendStatus): FriendStatus {
  if (prev === 'following') return 'none';
  if (prev === 'friends') return 'follow_back';
  if (prev === 'follow_back') return 'friends';
  return 'following';
}

export default function FollowListPage() {
  const params = useParams();
  const router = useRouter();
  const username = params.username as string;
  const rawType = params.followType as string;
  const type = rawType === 'following' ? 'following' : 'followers';
  const { user: currentUser, verified: authVerified } = useAuth();
  // Profile gating (2026-11-29): follower/following lists are profile
  // sub-pages, so guests see Login Required, never the list or the
  // profile name in the header. Same rule as ProfileClient: isGuest is
  // only true after /api/auth/me has answered, so a just-logged-in user
  // never flashes the card while auth is resolving.
  const isGuest = authVerified && !currentUser;
  const authResolved = !!currentUser || authVerified;
  const [profile, setProfile] = useState<any>(null);
  const [users, setUsers] = useState<FollowUser[]>([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ pages: 1, total: 0, hasNext: false, hasPrevious: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  // Page-change loading (profile-loading fixes, 2026-12-01): a page tap
  // used to replace the whole list with the full skeleton. Now the rows
  // stay visible and only a small footer spinner shows.
  const [pageLoading, setPageLoading] = useState(false);
  const [pageError, setPageError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  // Which list the rows on screen belong to (null until the first load).
  // On a Followers <-> Following switch the old rows must never flash
  // under the new title, so the render below hides them until the new
  // list lands.
  const [loadedType, setLoadedType] = useState<string | null>(null);
  // Rows that belong to the list on screen. On a Followers <-> Following
  // switch the previous list's rows are hidden (not shown under the new
  // title) until the new list lands.
  const visibleUsers = loadedType !== null && loadedType !== type ? [] : users;
  const showFullSkeleton = !error && (loading || loadedType !== type) && visibleUsers.length === 0;
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  // Final5 (owner 2026-11-26): the search box is gone from the page —
  // search lives behind the search icon in the top row only.
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    // Guests never fetch the profile or its follower/following lists.
    // While auth is still resolving, wait instead of guessing.
    if (!authResolved || isGuest) return;
    let cancelled = false;

    async function load() {
      // A page tap keeps the current rows on screen (footer spinner
      // only); a first load or a Followers <-> Following switch takes
      // the full skeleton instead.
      const firstLoad = visibleUsers.length === 0;
      if (firstLoad) setLoading(true);
      else setPageLoading(true);
      setError(false);
      setPageError(false);
      try {
        let user = profile;
        let listPromise: Promise<any> | null = null;
        if (!user) {
          // Return visit / navigation from the profile: the profile is
          // already in the navigation cache, so start the list fetch in
          // parallel with a quiet profile refresh instead of waiting for
          // the profile round trip first.
          const cached = getCachedProfile(username);
          if (cached?.profile?.id) {
            user = cached.profile;
            setProfile(user);
            listPromise = fetchFollowUsers(user.id, type, page, 20);
            fetchUserProfile(username).then((r) => { if (r?.success && !cancelled) setProfile(r.data.user); }).catch(() => {});
          }
        }
        if (!user) {
          const profileResult = await fetchUserProfile(username);
          if (cancelled) return;
          if (!profileResult.success) {
            if (firstLoad) setError(true);
            else setPageError(true);
            return;
          }
          user = profileResult.data.user;
          setProfile(user);
        }
        const result = listPromise ? await listPromise : await fetchFollowUsers(user.id, type, page, 20);
        if (cancelled) return;
        if (!result.success) {
          if (firstLoad) setError(true);
          else setPageError(true);
        } else {
          setUsers(result.data.users || []);
          setPagination(result.data.pagination || { pages: 1, total: 0, hasNext: false, hasPrevious: false });
          setLoadedType(type);
        }
      } catch {
        if (!cancelled) { if (firstLoad) setError(true); else setPageError(true); }
      } finally {
        if (!cancelled) { setLoading(false); setPageLoading(false); }
      }
    }

    load();
    return () => { cancelled = true; };
  }, [username, type, page, authResolved, isGuest, retryKey]);

  async function handleFollow(userId: string) {
    if (busyId) return;
    // Logged-out viewer: the toggle endpoint is auth-guarded, so send them
    // to sign in instead of showing an error.
    if (!currentUser) {
      router.push('/login');
      return;
    }
    const prev = users.find((u) => u.id === userId);
    if (!prev) return;
    const prevStatus = effectiveStatus(prev);
    const optimistic = nextStatus(prevStatus);
    // Optimistic flip first; the list order never changes.
    setUsers((list) =>
      list.map((u) =>
        u.id === userId
          ? { ...u, friendStatus: optimistic, isFollowing: optimistic === 'following' || optimistic === 'friends' }
          : u,
      ),
    );
    setBusyId(userId);
    const result = await toggleFollow(userId);
    if (result.success) {
      // The toggle flips exactly one edge, so the optimistic state is the
      // true state; only the boolean is reconciled from the server.
      setUsers((list) =>
        list.map((u) =>
          u.id === userId ? { ...u, isFollowing: result.data.following, friendStatus: optimistic } : u,
        ),
      );
    } else {
      // Roll back to the exact previous row (blocked / limit / network —
      // the button never stays on a state the server rejected).
      setUsers((list) => list.map((u) => (u.id === userId ? prev : u)));
      alert(result.error?.message || 'Could not update follow.');
    }
    setBusyId(null);
  }

  // Profile gating: a confirmed guest sees Login Required before the
  // loading skeleton — the load effect never ran for a guest, so
  // `loading` is still true and must not win. While auth is unresolved
  // the skeleton below is shown instead, never the card.
  if (isGuest) {
    return <LoginRequiredCard next={`/u/${encodeURIComponent(username)}/${type}`} />;
  }

  if (showFullSkeleton) {
    return (
      <div className="mx-auto max-w-xl pb-6" role="status" aria-label={type === 'followers' ? 'Loading followers' : 'Loading following'}>
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 shadow-sm">
          <Skeleton className="h-9 w-9 rounded-full" />
          <Skeleton className="mx-auto h-5 w-40 max-w-[50%]" />
          <Skeleton className="h-9 w-9 rounded-full" />
        </div>
        <div className="divide-y divide-slate-100 bg-white">
          {Array.from({ length: 7 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3 px-4 py-3">
              <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-32 max-w-[70%]" />
                <Skeleton className="h-3.5 w-24 max-w-[55%]" />
              </div>
              <Skeleton className="h-9 w-20 shrink-0 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="mx-auto max-w-xl p-6 text-center">
        <p className="text-slate-500">Could not load this list.</p>
        <button onClick={() => window.location.reload()} className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">Try again</button>
      </div>
    );
  }

  const title = type === 'followers' ? 'Followers' : 'Following';

  return (
    <div className="mx-auto max-w-xl pb-6">
      {/* Final5 (owner 2026-11-26, approved example final5.png): top row is
          back arrow '<' left, the user's FULL NAME (displayName from the
          profile data — never hardcoded, never the @username) in the
          middle, search icon right. The back button itself is unchanged. */}
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 text-slate-900 shadow-sm">
        <button onClick={() => router.back()} aria-label="Go back" className="flex h-9 w-9 items-center justify-center rounded-full text-slate-700 transition-all duration-150 hover:bg-slate-100 active:scale-95">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <span className="min-w-0 flex-1 truncate text-center text-lg font-semibold text-slate-900">{profile?.displayName || ''}</span>
        <button
          onClick={() => { if (searchOpen) setSearch(''); setSearchOpen((o) => !o); }}
          aria-label="Search"
          className="flex h-9 w-9 items-center justify-center rounded-full text-slate-700 transition-all duration-150 hover:bg-slate-100 active:scale-95"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
        </button>
      </div>

      {visibleUsers.length === 0 ? (
        <p className="px-4 py-12 text-center text-slate-500">No {title.toLowerCase()} yet.</p>
      ) : (
        <>
          {/* Search lives behind the search icon only (final5): the box
              appears when the icon is tapped, and closes + clears here. */}
          {searchOpen && (
            <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-2">
              <input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${title.toLowerCase()}...`}
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-400"
              />
              <button
                onClick={() => { setSearch(''); setSearchOpen(false); }}
                aria-label="Close search"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-700 transition-all duration-150 hover:bg-slate-100 active:scale-95"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="6" y1="6" x2="18" y2="18" />
                  <line x1="6" y1="18" x2="18" y2="6" />
                </svg>
              </button>
            </div>
          )}
          <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
            <span className="text-lg font-semibold text-slate-900">{title}</span>
            <span className="text-lg font-semibold text-slate-900">{pagination.total.toLocaleString('en-US')}</span>
          </div>
          <div className="divide-y">
          {visibleUsers
            .filter((user) => {
              const q = search.trim().toLowerCase();
              if (!q) return true;
              return (
                user.displayName?.toLowerCase().includes(q) ||
                user.username?.toLowerCase().includes(q)
              );
            })
            .map((user) => {
            const status = effectiveStatus(user);
            return (
            <div key={user.id} className="flex items-center gap-3 bg-white px-4 py-3 text-slate-900 transition-colors hover:bg-slate-50">
              <Link href={user.username ? `/u/${encodeURIComponent(user.username)}` : '#'} className="shrink-0">
                <Avatar url={user.profilePictureUrl} name={user.displayName || user.username} px={44} />
              </Link>

              <Link href={user.username ? `/u/${encodeURIComponent(user.username)}` : '#'} className="min-w-0 flex-1 no-underline">
                <div className="flex items-center gap-1">
                  <span className="truncate font-medium text-slate-900 no-underline">{user.displayName || user.username || 'User'}</span>
                  {user.isVerified && <VerifiedBadge size="sm" />}
                </div>
                {user.username && <p className="truncate text-sm text-slate-500">@{user.username}</p>}
              </Link>

              {currentUser?.id !== user.id && (
                <button
                  onClick={() => handleFollow(user.id)}
                  disabled={busyId === user.id}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${status === 'following' || status === 'friends' ? 'border border-slate-300 bg-white text-slate-700' : 'bg-slate-900 text-white'}`}
                >
                  {followLabel(status)}
                </button>
              )}
            </div>
            );
          })}
          </div>
        </>
      )}

      {pagination.pages > 1 && (
        <div className="flex items-center justify-between border-t px-4 py-4">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={!pagination.hasPrevious || pageLoading}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:bg-slate-50 active:scale-95 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm text-slate-500">Page {page} of {pagination.pages}</span>
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={!pagination.hasNext || pageLoading}
            className="rounded-lg border px-4 py-2 text-sm font-medium disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {pageLoading && (
        <div className="flex justify-center py-4" role="status" aria-label="Loading page">
          <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />
        </div>
      )}
      {pageError && (
        <div className="px-4 py-4 text-center">
          <p className="text-sm text-slate-500">Could not load this page.</p>
          <button onClick={() => setRetryKey((k) => k + 1)} className="mt-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">Try again</button>
        </div>
      )}
    </div>
  );
}
