'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fetchAdminOverview, fetchAdminPendingBoostCount, fetchAdminUsers } from '@/lib/api/adminApi';
import WholeImage from '@/components/WholeImage';

// Short numbers: 12417 -> 12.4K, 57380 -> 57.4K.
function shortNumber(value: number) {
  const n = Number(value || 0);
  if (Math.abs(n) < 1000) return String(n);
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

function Stat({ label, value, detail }: { label: string; value: number; detail?: string }) {
  return (
    <div className="rounded-2xl border bg-white p-5 shadow-sm dark:border-white/10 dark:bg-slate-800">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white" title={String(value)}>
        {shortNumber(value)}
      </p>
      {detail && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{detail}</p>}
    </div>
  );
}

function PendingItem({ label, count, href }: { label: string; count: number | null; href: string }) {
  const pending = count !== null && count > 0;
  return (
    <Link
      href={href}
      className="flex min-h-[52px] flex-1 items-center justify-between gap-2 rounded-xl border px-3 py-2 dark:border-white/10"
    >
      <span className="text-sm font-medium">{label}</span>
      <span
        className={`inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold ${
          pending ? 'bg-amber-500 text-slate-950' : 'bg-slate-200 text-slate-500 dark:bg-white/10 dark:text-slate-400'
        }`}
      >
        {count === null ? '—' : shortNumber(count)}
      </span>
    </Link>
  );
}

export default function Page() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [pendingBoosts, setPendingBoosts] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const searchSeq = useRef(0);

  function load() {
    setError('');
    setData(null);
    fetchAdminOverview()
      .then((r: any) => (r.success ? setData(r.data) : setError(r.error?.message || 'Unable to load dashboard.')))
      .catch(() => setError('Unable to load dashboard.'));
    setPendingBoosts(null);
    fetchAdminPendingBoostCount()
      .then(setPendingBoosts)
      .catch(() => setPendingBoosts(null));
  }

  useEffect(load, []);

  // Fast search: type, wait 300ms, results come here. Tap a result to open
  // the Users page with that search already filled.
  useEffect(() => {
    const q = query.trim();
    const seq = ++searchSeq.current;
    setResults([]);
    setSearchError(false);
    if (q.length < 2) {
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(() => {
      fetchAdminUsers({ page: 1, search: q })
        .then((r: any) => {
          if (searchSeq.current !== seq) return;
          if (r.success) setResults((r.data.users || []).slice(0, 8));
          else setSearchError(true);
        })
        .catch(() => {
          if (searchSeq.current === seq) setSearchError(true);
        })
        .finally(() => {
          if (searchSeq.current === seq) setSearching(false);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
        <p>{error}</p>
        <button
          type="button"
          onClick={load}
          className="mt-3 min-h-[44px] rounded-xl bg-red-600 px-4 py-2 font-medium text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[1, 2, 3, 4].map((x) => (
            <div key={x} className="h-28 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  const c = data.counts;

  return (
    <div className="space-y-5">
      {/* Search */}
      <div className="rounded-2xl border bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-800">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search user"
          aria-label="Search user"
          className="min-h-[48px] w-full rounded-xl border bg-transparent px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-white/10"
        />
        {query.trim().length >= 2 && (
          <div className="mt-2 divide-y dark:divide-white/10">
            {searching && <p className="py-3 text-sm text-slate-500 dark:text-slate-400">Searching...</p>}
            {!searching && results.length === 0 && (
              <p className="py-3 text-sm text-slate-500 dark:text-slate-400">
                {searchError ? 'Search failed.' : 'No user found.'}
              </p>
            )}
            {results.map((u: any) => (
              <button
                key={u.id}
                type="button"
                onClick={() => router.push(`/admin/users?search=${encodeURIComponent(u.username || query.trim())}`)}
                className="flex min-h-[52px] w-full items-center gap-3 py-2 text-left"
              >
                <span className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  {u.profilePictureUrl && <WholeImage src={u.profilePictureUrl} alt="" className="h-full w-full object-cover" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{u.displayName || u.username || 'User'}</span>
                  <span className="block truncate text-xs text-slate-500 dark:text-slate-400">@{u.username || 'unknown'}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Pending work first */}
      <section className="rounded-2xl border bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-800">
        <h3 className="mb-3 font-semibold">Pending</h3>
        <div className="flex flex-col gap-2 sm:flex-row">
          <PendingItem label="Boosts" count={pendingBoosts} href="/admin/boosts" />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Total users" value={c.totalUsers} detail={`${shortNumber(c.activeUsers)} active`} />
        <Stat label="Posts" value={c.totalPosts} />
        <Stat label="Comments" value={c.totalComments} />
        <Stat label="Reels" value={c.totalReels} />
        <Stat label="Suspended" value={c.suspendedUsers} />
        <Stat label="Deactivated" value={c.deactivatedUsers} />
        <Stat label="Reports" value={c.totalReports} />
        <Stat label="User reports" value={c.userReports} />
      </div>

      <div className={data.recentReports && data.recentReports.length > 0 ? 'grid gap-4 lg:grid-cols-2' : 'grid gap-4'}>
        <section className="rounded-2xl border bg-white p-5 shadow-sm dark:border-white/10 dark:bg-slate-800">
          <div className="flex justify-between">
            <h3 className="font-semibold">Recent users</h3>
            <Link href="/admin/users" className="flex min-h-[44px] items-center text-sm text-slate-500 dark:text-slate-400">
              View all
            </Link>
          </div>
          <div className="mt-3 divide-y dark:divide-white/10">
            {(data.recentUsers || []).map((u: any) => (
              <div key={u.id} className="flex items-center gap-3 py-3">
                <div className="h-10 w-10 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  {u.profilePictureUrl && <WholeImage src={u.profilePictureUrl} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{u.displayName || u.username || 'User'}</p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">{u.email || 'No email'}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] dark:bg-white/10">{u.role}</span>
              </div>
            ))}
          </div>
        </section>

        {data.recentReports && data.recentReports.length > 0 && (
          <section className="rounded-2xl border bg-white p-5 shadow-sm dark:border-white/10 dark:bg-slate-800">
            <div className="flex justify-between">
              <h3 className="font-semibold">Recent post reports</h3>
              <Link href="/admin/reports" className="flex min-h-[44px] items-center text-sm text-slate-500 dark:text-slate-400">
                View all
              </Link>
            </div>
            <div className="mt-3 divide-y dark:divide-white/10">
              {data.recentReports.map((r: any) => (
                <div key={r.id} className="py-3">
                  <div className="flex justify-between gap-3">
                    <p className="text-sm font-medium">{r.reason}</p>
                    <span className="text-xs text-slate-400">{new Date(r.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{r.post?.content || 'Reported post'}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
