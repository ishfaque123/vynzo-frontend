'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { deleteAdminPost, fetchAdminPosts } from '@/lib/api/adminApi';
import WholeImage from '@/components/WholeImage';

type Filter = 'all' | 'reported' | 'image';

function shortNumber(value: unknown): string {
  const n = Number(value) || 0;
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

function safeDate(value: unknown): string {
  const date = new Date(String(value || ''));
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

export default function Page() {
  const [posts, setPosts] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmPost, setConfirmPost] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);
  const requestSeq = useRef(0);

  // Debounce typing so search does not fire on every key.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const load = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError('');
    try {
      const r = await fetchAdminPosts({ page, search });
      if (seq !== requestSeq.current) return;
      if (r.success) {
        setPosts(Array.isArray(r.data?.posts) ? r.data.posts : []);
        setTotal(Number(r.data?.pagination?.total) || 0);
      } else {
        setPosts([]);
        setError(r.error?.message || 'Unable to load posts.');
      }
    } catch {
      if (seq === requestSeq.current) {
        setPosts([]);
        setError('Unable to load posts.');
      }
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    load();
  }, [load]);

  async function remove() {
    if (!confirmPost || deleting) return;
    const id = confirmPost.id;
    setDeleting(true);
    try {
      const r = await deleteAdminPost(id);
      if (r.success) {
        setPosts((v) => v.filter((x) => x.id !== id));
        setTotal((v) => Math.max(0, v - 1));
        setConfirmPost(null);
      } else {
        setError(r.error?.message || 'Delete failed.');
        setConfirmPost(null);
      }
    } catch {
      setError('Delete failed.');
      setConfirmPost(null);
    } finally {
      setDeleting(false);
    }
  }

  const visible = posts.filter((x) => {
    if (filter === 'reported') return (Number(x?._count?.reports) || 0) > 0;
    if (filter === 'image') return Boolean(x?.imageUrl);
    return true;
  });

  const chips: Array<[Filter, string]> = [
    ['all', 'All'],
    ['reported', 'Reported'],
    ['image', 'With image'],
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search post content or author"
          className="min-h-[44px] w-full rounded-xl border px-3 py-2 text-base dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 sm:text-sm"
        />
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" style={{ WebkitOverflowScrolling: 'touch' }}>
          {chips.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`min-h-[44px] shrink-0 rounded-full px-4 text-sm font-medium ${
                filter === key
                  ? 'bg-blue-600 text-white'
                  : 'border text-slate-600 dark:border-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          <span>{error}</span>
          <button onClick={load} className="min-h-[44px] shrink-0 rounded-lg border border-red-300 px-4 font-medium">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <p className="p-4 text-sm text-slate-500 dark:text-slate-400">Loading posts…</p>
      ) : visible.length === 0 && !error ? (
        <p className="rounded-2xl border bg-white p-4 text-sm text-slate-500 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
          No posts found.
        </p>
      ) : (
        <div className="space-y-3">
          {visible.map((x) => {
            const reports = Number(x?._count?.reports) || 0;
            const username = x.user?.username || 'unknown';
            return (
              <article
                key={x.id}
                className={`rounded-2xl border bg-white p-4 shadow-sm dark:bg-slate-800 ${
                  reports > 0 ? 'border-red-300 dark:border-red-800' : 'dark:border-slate-700'
                }`}
              >
                <div className="flex gap-3">
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    {x.user?.profilePictureUrl && (
                      <WholeImage src={x.user.profilePictureUrl} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold dark:text-slate-100">
                          {x.user?.displayName || username}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          <Link href={`/u/${username}`} className="underline">
                            @{username}
                          </Link>{' '}
                          · {safeDate(x.createdAt)}
                        </p>
                      </div>
                      {reports > 0 && (
                        <span className="shrink-0 rounded-full bg-red-100 px-2 py-1 text-xs font-semibold text-red-700 dark:bg-red-950 dark:text-red-300">
                          {shortNumber(reports)} reports
                        </span>
                      )}
                    </div>

                    {x.content && (
                      <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-700 dark:text-slate-200">
                        {x.content}
                      </p>
                    )}
                    {x.imageUrl && (
                      <WholeImage src={x.imageUrl} alt="" className="mt-3 max-h-80 rounded-xl object-cover" />
                    )}

                    <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                      {shortNumber(x?._count?.likes)} reactions · {shortNumber(x?._count?.comments)} comments ·{' '}
                      {shortNumber(x?._count?.reposts)} reposts
                    </p>

                    <div className="mt-2 flex gap-2">
                      <Link
                        href={`/post/${x.id}`}
                        className="flex min-h-[44px] items-center rounded-lg border px-4 text-sm font-medium text-slate-700 dark:border-slate-600 dark:text-slate-200"
                      >
                        Open post
                      </Link>
                      <button
                        onClick={() => setConfirmPost(x)}
                        className="min-h-[44px] rounded-lg border border-red-300 px-4 text-sm font-medium text-red-600 dark:border-red-800 dark:text-red-400"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
        <span>{shortNumber(total)} posts</span>
        <div className="flex items-center gap-2">
          <button
            disabled={page <= 1 || loading}
            onClick={() => setPage((v) => v - 1)}
            className="min-h-[44px] rounded-lg border px-3 py-1.5 disabled:opacity-40 dark:border-slate-600"
          >
            Previous
          </button>
          <span>Page {page}</span>
          <button
            disabled={page * 20 >= total || loading}
            onClick={() => setPage((v) => v + 1)}
            className="min-h-[44px] rounded-lg border px-3 py-1.5 disabled:opacity-40 dark:border-slate-600"
          >
            Next
          </button>
        </div>
      </div>

      {confirmPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800">
            <h3 className="text-lg font-semibold dark:text-slate-100">Delete post?</h3>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              @{confirmPost.user?.username || 'unknown'}
              {confirmPost.content ? ` — ${String(confirmPost.content).slice(0, 120)}` : ''}
            </p>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              This permanently removes the post and related cascade data.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setConfirmPost(null)}
                disabled={deleting}
                className="min-h-[44px] rounded-xl border px-4 py-2 text-sm dark:border-slate-600 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={remove}
                disabled={deleting}
                className="min-h-[44px] rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {deleting ? 'Deleting…' : 'Delete post'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
