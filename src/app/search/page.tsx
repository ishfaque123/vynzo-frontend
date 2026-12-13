'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import VerifiedBadge from '@/components/VerifiedBadge';

const API_URL = process.env.NEXT_PUBLIC_API_URL;
const RECENT_PROFILES_KEY = 'frianzo:search-recent-profiles';
type Tab = 'all' | 'people' | 'posts' | 'reels';
type Kind = 'people' | 'posts' | 'reels';

const TABS: { key: Tab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'people', label: 'People' },
  { key: 'posts', label: 'Posts' },
  { key: 'reels', label: 'Reels' },
];

function timeAgo(iso: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 3600) return `${Math.max(1, Math.floor(seconds / 60))}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 86400 * 30) return `${Math.floor(seconds / 86400)}d`;
  return new Date(iso).toLocaleDateString();
}

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return `${n}`;
}

// Relevance: exact > prefix > word-start > substring.
// "ghar" must rank a name starting with Ghar above "Laghari"
// (where ghar only appears inside the word).
function matchScore(value: string | null | undefined, q: string): number {
  if (!value) return 0;
  const v = value.toLowerCase();
  if (v === q) return 100;
  if (v.startsWith(q)) return 80;
  if (v.split(/[\s._-]+/).some((w) => w.startsWith(q))) return 60;
  if (v.includes(q)) return 30;
  return 0;
}

function peopleScore(u: any, q: string): number {
  return Math.max(matchScore(u.username, q) + 5, matchScore(u.displayName, q));
}

function sortPeople(users: any[], q: string): any[] {
  const query = q.toLowerCase();
  return [...users].sort((a, b) => {
    const byScore = peopleScore(b, query) - peopleScore(a, query);
    if (byScore !== 0) return byScore;
    const byVerified = Number(b.isVerified ?? false) - Number(a.isVerified ?? false);
    if (byVerified !== 0) return byVerified;
    return (b.followersCount ?? 0) - (a.followersCount ?? 0);
  });
}

function sortContent(items: any[], q: string, textOf: (x: any) => string): any[] {
  const query = q.toLowerCase();
  return [...items].sort((a, b) => {
    const byScore = matchScore(textOf(b), query) - matchScore(textOf(a), query);
    if (byScore !== 0) return byScore;
    const byLikes = (b.likeCount ?? 0) - (a.likeCount ?? 0);
    if (byLikes !== 0) return byLikes;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export default function SearchPage() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [people, setPeople] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [reels, setReels] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [recentProfiles, setRecentProfiles] = useState<any[]>([]);
  const [mostSearched, setMostSearched] = useState<any[]>([]);
  const [mostSearchedSource, setMostSearchedSource] = useState<'search' | 'suggested'>('suggested');
  const [mostSearchedLoading, setMostSearchedLoading] = useState(true);
  const [mostSearchedError, setMostSearchedError] = useState(false);
  const [mostSearchedRetryNonce, setMostSearchedRetryNonce] = useState(0);
  const cacheRef = useRef<Map<string, any[]>>(new Map());
  const urlReadyRef = useRef(false);

  // Recent: profiles this user searched and clicked/visited. Stored only on
  // this device; username is kept for the profile link, never shown in rows.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_PROFILES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        setRecentProfiles(
          parsed
            .filter((u) => u && typeof u.username === 'string' && typeof u.displayName === 'string')
            .slice(0, 12)
        );
      }
    } catch {
      setRecentProfiles([]);
    }
  }, []);

  const saveRecentProfile = useCallback((u: any) => {
    if (!u?.username || !u?.displayName) return;
    const entry = {
      id: u.id ?? u.username,
      username: u.username,
      displayName: u.displayName,
      profilePictureUrl: u.profilePictureUrl ?? u.avatar ?? null,
      isVerified: !!u.isVerified,
      followersCount: typeof u.followersCount === 'number' ? u.followersCount : 0,
      bio: u.bio ?? null,
    };
    setRecentProfiles((prev) => {
      const next = [entry, ...prev.filter((p) => p.username !== entry.username)].slice(0, 12);
      try {
        window.localStorage.setItem(RECENT_PROFILES_KEY, JSON.stringify(next));
      } catch {
        // Storage unavailable; Recent simply will not persist on this device.
      }
      return next;
    });
  }, []);

  const clearRecentProfiles = useCallback(() => {
    setRecentProfiles([]);
    try {
      window.localStorage.removeItem(RECENT_PROFILES_KEY);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  // Restore ?q=&tab= once, so refresh / back / shared link keep the search.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q') ?? '';
    const t = params.get('tab');
    if (q) {
      setQuery(q);
      setDebouncedQuery(q.trim());
    }
    if (t === 'people' || t === 'posts' || t === 'reels' || t === 'all') setTab(t);
    urlReadyRef.current = true;
  }, []);

  // Empty Search: Most searched profiles. Real search counting needs the
  // separated backend patch; until that endpoint exists, fall back to the
  // public followers leaderboard and label it honestly as suggested people.
  // Never present follower counts as search counts.
  useEffect(() => {
    let cancelled = false;
    setMostSearchedLoading(true);
    setMostSearchedError(false);
    (async () => {
      try {
        const realRes = await fetch(`${API_URL}/api/search/most-searched?limit=8&days=30`, {
          credentials: 'include',
        });
        if (realRes.ok) {
          const real = await realRes.json();
          const users: any[] = real?.data?.users ?? real?.data?.mostSearched ?? [];
          if (real?.success && users.length > 0) {
            if (!cancelled) {
              setMostSearched(users.slice(0, 8));
              setMostSearchedSource('search');
            }
            return;
          }
        }
      } catch {
        // Counting endpoint not live yet; use the honest fallback below.
      }
      const res = await fetch(`${API_URL}/api/users/leaderboard?category=followers&limit=8`, {
        credentials: 'include',
      });
      const result = await res.json();
      if (!result.success) throw new Error('most searched fallback failed');
      const leaders: any[] = result.data?.leaderboard ?? [];
      if (!cancelled) {
        setMostSearched(
          leaders.slice(0, 8).map((u) => ({
            id: u.id ?? u.username,
            username: u.username,
            displayName: u.displayName || u.username,
            profilePictureUrl: u.avatar ?? u.profilePictureUrl ?? null,
            isVerified: u.isVerified,
            followersCount: typeof u.count === 'number' ? u.count : u.followersCount,
            bio: u.bio ?? null,
          }))
        );
        setMostSearchedSource('suggested');
      }
    })()
      .catch(() => {
        if (!cancelled) setMostSearchedError(true);
      })
      .finally(() => {
        if (!cancelled) setMostSearchedLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mostSearchedRetryNonce]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  // Keep the URL in sync without adding history entries while typing.
  // Skip the first run so restoring ?q= is not wiped before state lands.
  const urlSyncSkippedRef = useRef(false);
  useEffect(() => {
    if (!urlReadyRef.current) return;
    if (!urlSyncSkippedRef.current) {
      urlSyncSkippedRef.current = true;
      return;
    }
    const params = new URLSearchParams();
    if (debouncedQuery) params.set('q', debouncedQuery);
    if (tab !== 'all') params.set('tab', tab);
    const qs = params.toString();
    window.history.replaceState(null, '', qs ? `/search?${qs}` : '/search');
  }, [debouncedQuery, tab]);

  const fetchKind = useCallback(
    async (kind: Kind, q: string): Promise<any[]> => {
      const key = `${kind}:${q.toLowerCase()}`;
      const cached = cacheRef.current.get(key);
      if (cached) return cached;
      const url =
        kind === 'people'
          ? `${API_URL}/api/users/search?q=${encodeURIComponent(q)}`
          : `${API_URL}/api/search?q=${encodeURIComponent(q)}&type=${kind}&limit=20`;
      const res = await fetch(url, { credentials: 'include' });
      const result = await res.json();
      if (!result.success) throw new Error('search failed');
      const list: any[] =
        kind === 'people' ? result.data.users : kind === 'posts' ? result.data.posts : result.data.reels;
      const sorted =
        kind === 'people'
          ? sortPeople(list ?? [], q)
          : sortContent(list ?? [], q, (x) => (kind === 'posts' ? x.content ?? '' : x.caption ?? ''));
      cacheRef.current.set(key, sorted);
      return sorted;
    },
    []
  );

  useEffect(() => {
    if (!debouncedQuery) {
      setLoading(false);
      setError(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(false);
    const kinds: Kind[] = tab === 'all' ? ['people', 'posts', 'reels'] : [tab];
    Promise.all(kinds.map((k) => fetchKind(k, debouncedQuery)))
      .then((results) => {
        if (cancelled) return;
        kinds.forEach((k, i) => {
          if (k === 'people') setPeople(results[i]);
          else if (k === 'posts') setPosts(results[i]);
          else setReels(results[i]);
        });
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, debouncedQuery, fetchKind, retryNonce]);

  const retry = () => {
    cacheRef.current.clear();
    setRetryNonce((n) => n + 1);
  };

  const counts: Record<Kind, number> = useMemo(
    () => ({ people: people.length, posts: posts.length, reels: reels.length }),
    [people, posts, reels]
  );
  const hasAny = people.length + posts.length + reels.length > 0;
  const activeCount = tab === 'all' ? people.length + posts.length + reels.length : counts[tab];
  const showSkeleton = loading && !hasAny;
  const showEmpty = !loading && !error && !!debouncedQuery && activeCount === 0;

  const peopleRow = (u: any, saveRecent = false) => (
    <Link
      key={u.id}
      href={`/u/${u.username}`}
      onClick={() => {
        if (saveRecent) saveRecentProfile(u);
        // Feeds the future Most searched counting endpoint. Fire-and-forget:
        // until the backend patch is live this simply no-ops, and navigation
        // is never blocked.
        if (!debouncedQuery) return;
        fetch(`${API_URL}/api/search/profile-click`, {
          method: 'POST',
          credentials: 'include',
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: u.username, query: debouncedQuery }),
        }).catch(() => {});
      }}
      className="flex items-center gap-3 rounded-lg border p-3 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
    >
      <div
        className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-200 bg-cover bg-center text-sm font-semibold text-slate-600"
        style={u.profilePictureUrl ? { backgroundImage: `url(${u.profilePictureUrl})` } : {}}
      >
        {!u.profilePictureUrl && (u.displayName?.[0]?.toUpperCase() || '?')}
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate font-medium">
          {u.displayName}
          {u.isVerified && <VerifiedBadge />}
        </p>
        {typeof u.followersCount === 'number' && u.followersCount > 0 && (
          <p className="truncate text-sm text-slate-500">
            {formatCount(u.followersCount)} followers
          </p>
        )}
        {u.bio && <p className="line-clamp-1 text-sm text-slate-500">{u.bio}</p>}
      </div>
    </Link>
  );

  const postRow = (p: any) => {
    const thumb = p.imageThumbUrl || p.imageMediumUrl || p.imageUrl || p.videoThumbnailUrl || null;
    return (
      <Link
        key={p.id}
        href={`/post/${p.id}`}
        className="flex items-start gap-3 py-3"
      >
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[15px]">{p.content}</p>
          <p className="mt-1 text-xs text-slate-500">
            {p.author?.displayName} · {timeAgo(p.createdAt)} · {p.likeCount} likes
          </p>
        </div>
        {thumb && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" loading="lazy" />
        )}
      </Link>
    );
  };

  const reelCard = (r: any) => (
    <Link key={r.id} href={`/reels?id=${r.id}`}>
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-slate-200">
        {r.thumbnailUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.thumbnailUrl} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
        )}
        <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="white"><path d="M8 5v14l11-7z" /></svg>
        </span>
      </div>
      {r.caption && <p className="mt-1.5 line-clamp-1 text-sm">{r.caption}</p>}
      <p className="text-xs text-slate-500">{r.author?.displayName} · {r.likeCount} likes</p>
    </Link>
  );

  const sectionHead = (label: string, kind: Kind) => (
    <div className="mb-2 mt-5 flex items-center justify-between">
      <h2 className="text-[15px] font-semibold">{label}</h2>
      <button type="button" onClick={() => setTab(kind)} className="text-sm font-medium text-sky-600">
        See all
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Back"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <div className="relative flex-1">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, posts and reels"
            className="w-full rounded-full border px-4 py-2 pr-9 dark:border-slate-700 dark:bg-slate-900"
            autoFocus
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          )}
        </div>
      </div>

      {debouncedQuery && (
        <div className="mt-4 flex items-center gap-6">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 py-1 text-[15px] ${tab === t.key ? 'font-semibold' : 'text-slate-500'}`}
            >
              {tab === t.key && <span className="h-2 w-2 rounded-full bg-sky-500" />}
              {t.label}
              {t.key !== 'all' && counts[t.key as Kind] > 0 && (
                <span className="text-xs text-slate-400">{counts[t.key as Kind]}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {!query.trim() && (
        <div>
          {recentProfiles.length > 0 && (
            <>
              <div className="mb-2 mt-5 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">Recent</h2>
                <button
                  type="button"
                  onClick={clearRecentProfiles}
                  className="text-sm font-medium text-sky-600"
                >
                  Clear all
                </button>
              </div>
              <div className="space-y-2">
                {recentProfiles.map((u) => peopleRow(u, true))}
              </div>
            </>
          )}
          <div className="mb-1 mt-5">
            <h2 className="text-[15px] font-semibold">Most searched on Frianzo</h2>
            {mostSearchedSource === 'suggested' && !mostSearchedLoading && !mostSearchedError && (
              <p className="mt-0.5 text-sm text-slate-500">
                Suggested people until search counting is live
              </p>
            )}
          </div>
          {mostSearchedLoading ? (
            <div className="mt-3 space-y-2" role="status" aria-label="Loading most searched people">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3 rounded-lg border p-3 dark:border-slate-700">
                  <div className="h-11 w-11 shrink-0 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-2/5 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                    <div className="h-3 w-3/5 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                  </div>
                </div>
              ))}
            </div>
          ) : mostSearchedError ? (
            <div className="py-8 text-center">
              <p className="text-slate-500">Most searched people could not load.</p>
              <button
                type="button"
                onClick={() => setMostSearchedRetryNonce((n) => n + 1)}
                className="mt-3 rounded-full bg-sky-500 px-5 py-2 text-sm font-semibold text-white"
              >
                Retry
              </button>
            </div>
          ) : mostSearched.length > 0 ? (
            <div className="mt-3 space-y-2">{mostSearched.map((u) => peopleRow(u))}</div>
          ) : (
            <p className="py-8 text-center text-slate-500">No people to show yet.</p>
          )}
        </div>
      )}

      {showSkeleton && (
        <div className="mt-4 space-y-2" role="status" aria-label="Searching">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg border p-3 dark:border-slate-700">
              <div className="h-11 w-11 shrink-0 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-2/5 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                <div className="h-3 w-3/5 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
              </div>
            </div>
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="py-8 text-center">
          <p className="text-slate-500">Search could not load. Check your connection.</p>
          <button
            type="button"
            onClick={retry}
            className="mt-3 rounded-full bg-sky-500 px-5 py-2 text-sm font-semibold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {!error && debouncedQuery && tab === 'all' && hasAny && (
        <div>
          {people.length > 0 && (
            <>
              {sectionHead('People', 'people')}
              <div className="space-y-2">{people.slice(0, 5).map((u) => peopleRow(u, true))}</div>
            </>
          )}
          {posts.length > 0 && (
            <>
              {sectionHead('Posts', 'posts')}
              <div className="divide-y dark:divide-slate-800">{posts.slice(0, 5).map(postRow)}</div>
            </>
          )}
          {reels.length > 0 && (
            <>
              {sectionHead('Reels', 'reels')}
              <div className="grid grid-cols-2 gap-2">{reels.slice(0, 4).map(reelCard)}</div>
            </>
          )}
        </div>
      )}

      {!error && debouncedQuery && tab === 'people' && (
        <div className="mt-4 space-y-2">{people.map((u) => peopleRow(u, true))}</div>
      )}

      {!error && debouncedQuery && tab === 'posts' && (
        <div className="mt-2 divide-y dark:divide-slate-800">{posts.map(postRow)}</div>
      )}

      {!error && debouncedQuery && tab === 'reels' && (
        <div className="mt-4 grid grid-cols-2 gap-2">{reels.map(reelCard)}</div>
      )}

      {showEmpty && (
        <div className="py-8 text-center">
          <p className="font-medium">No results for “{debouncedQuery}”</p>
          <p className="mt-1 text-sm text-slate-500">Try a different spelling or a shorter word.</p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-3 rounded-full border px-5 py-2 text-sm font-semibold dark:border-slate-700"
          >
            Clear search
          </button>
        </div>
      )}
    </div>
  );
}
