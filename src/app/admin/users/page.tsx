'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import {
  fetchAdminUsers,
  updateAdminUserStatus,
  deleteAdminUser,
  updateAdminUserVerification,
  clearAdminUserStrikes,
  impersonateUser,
} from '@/lib/api/adminApi';
import WholeImage from '@/components/WholeImage';

type AdminUser = {
  id: string;
  username?: string | null;
  displayName?: string | null;
  email?: string | null;
  profilePictureUrl?: string | null;
  googleId?: string | null;
  role?: string | null;
  accountStatus?: string | null;
  warningCount?: number | null;
  isVerified?: boolean | null;
  lastActiveAt?: string | null;
  _count?: { posts?: number | null; comments?: number | null } | null;
};

function shortNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (Math.abs(value) >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(value);
}

function safeDate(value?: string | null): string {
  if (!value) return 'Never';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Never' : date.toLocaleString();
}

export default function Page() {
  const router = useRouter();
  const { user: me } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);
  const [confirmClearId, setConfirmClearId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const requestSeq = useRef(0);

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get('search');
    if (initial) {
      setQuery(initial);
      setDebouncedQuery(initial);
    }
    setReady(true);
  }, []);

  // Debounce search so typing does not fire a request (and collapse
  // the list) on every keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!ready) return;
    const seq = ++requestSeq.current;
    setLoading(true);
    (async () => {
      try {
        const result = await fetchAdminUsers({ page, search: debouncedQuery, status });
        if (seq !== requestSeq.current) return; // stale response, ignore
        if (result?.success) {
          const list = Array.isArray(result.data?.users) ? result.data.users : [];
          setUsers(list.filter((item: any) => item && typeof item.id === 'string'));
          const totalValue = Number(result.data?.pagination?.total);
          setTotal(Number.isFinite(totalValue) ? totalValue : list.length);
          setError('');
        } else {
          setError(result?.error?.message || 'Unable to load users.');
        }
      } catch {
        if (seq === requestSeq.current) setError('Unable to load users. Network error.');
      } finally {
        if (seq === requestSeq.current) setLoading(false);
      }
    })();
  }, [page, status, debouncedQuery, ready, retryCount]);

  async function runAction(id: string, action: () => Promise<void>) {
    if (busyId) return;
    setBusyId(id);
    try {
      await action();
    } catch {
      setError('Action failed. Network error.');
    } finally {
      setBusyId(null);
    }
  }

  async function viewAs(target: AdminUser) {
    await runAction(target.id, async () => {
      const result = await impersonateUser(target.id);
      if (result?.success) {
        window.dispatchEvent(new Event('frianzo-impersonation-changed'));
        window.dispatchEvent(new Event('frianzo-account-switched'));
        router.push(`/u/${target.username}`);
        router.refresh();
      } else {
        const message = result?.error?.message || 'Could not view as this user.';
        setError(message);
        alert(message);
      }
    });
  }

  async function changeStatus(id: string, nextStatus: 'active' | 'suspended' | 'deactivated') {
    await runAction(id, async () => {
      const result = await updateAdminUserStatus(id, nextStatus);
      if (result?.success) {
        setUsers((list) => list.map((item) => (item.id === id ? { ...item, accountStatus: nextStatus } : item)));
      } else {
        setError(result?.error?.message || 'Action failed.');
      }
    });
  }

  async function removeUser(target: AdminUser) {
    await runAction(target.id, async () => {
      const result = await deleteAdminUser(target.id);
      if (result?.success) {
        setUsers((list) => list.filter((item) => item.id !== target.id));
        setTotal((value) => Math.max(0, value - 1));
        alert(`@${target.username} deleted.`);
      } else {
        alert(result?.error?.message || 'Delete failed.');
      }
    });
  }

  async function changeVerification(id: string, verified: boolean) {
    await runAction(id, async () => {
      const result = await updateAdminUserVerification(id, verified);
      if (result?.success) {
        setUsers((list) => list.map((item) => (item.id === id ? { ...item, isVerified: verified } : item)));
      } else {
        setError(result?.error?.message || 'Verification action failed.');
      }
    });
  }

  async function clearWarning(target: AdminUser) {
    setConfirmClearId(null);
    await runAction(target.id, async () => {
      const result = await clearAdminUserStrikes(target.id);
      if (result?.success) {
        setUsers((list) => list.map((item) => (item.id === target.id ? { ...item, warningCount: 0 } : item)));
        alert(
          `Warning cleared for @${target.username} (${result.data?.strikesRemoved || 0} strikes, ${result.data?.removalNotificationsRemoved || 0} notices removed).`,
        );
      } else {
        alert(result?.error?.message || 'Clear warning failed.');
      }
    });
  }

  function identity(target: AdminUser) {
    const content = (
      <>
        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          {target.profilePictureUrl && (
            <WholeImage src={target.profilePictureUrl} alt="" className="h-full w-full object-cover" />
          )}
        </div>
        <div className="min-w-0">
          <p className="flex items-center gap-1 truncate font-medium text-slate-900 dark:text-white">
            {target.displayName || target.username || 'User'}
            {target.isVerified && (
              <span
                title="Verified"
                aria-label="Verified"
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-500 text-[10px] font-bold text-white"
              >
                ✓
              </span>
            )}
          </p>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {target.username ? `@${target.username}` : target.email || target.id}
          </p>
        </div>
      </>
    );
    return target.username ? (
      <Link href={`/u/${target.username}`} className="flex min-w-0 items-center gap-3">
        {content}
      </Link>
    ) : (
      <span className="flex min-w-0 items-center gap-3">{content}</span>
    );
  }

  function actionsMenu(target: AdminUser) {
    const busy = busyId === target.id;
    const itemClass =
      'block min-h-[48px] w-full px-4 py-3 text-left text-base sm:text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700';
    return (
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => {
            setConfirmClearId(null);
            setMenuId(menuId === target.id ? null : target.id);
          }}
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-sm font-bold leading-none text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-slate-700"
          aria-label="User actions"
          aria-expanded={menuId === target.id}
        >
          ⋯
        </button>
        {menuId === target.id && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center"
            role="dialog"
            aria-modal="true"
            aria-label="User actions"
            onClick={() => setMenuId(null)}
          >
            <div
              className="max-h-[85vh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white py-1 shadow-xl dark:border-white/10 dark:bg-slate-800"
              onClick={(event) => event.stopPropagation()}
            >
              <p className="truncate border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900 dark:border-white/10 dark:text-white">
                {target.displayName || target.username || 'User'}
                {target.username ? <span className="font-normal text-slate-500 dark:text-slate-400"> @{target.username}</span> : null}
              </p>
              {target.isVerified ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMenuId(null);
                    changeVerification(target.id, false);
                  }}
                  className={itemClass}
                >
                  Remove Blue Tick
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMenuId(null);
                    changeVerification(target.id, true);
                  }}
                  className={`${itemClass} text-blue-700 dark:text-blue-300`}
                >
                  Give Blue Tick
                </button>
              )}
              {target.accountStatus !== 'active' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMenuId(null);
                    changeStatus(target.id, 'active');
                  }}
                  className={itemClass}
                >
                  Activate
                </button>
              )}
              {target.accountStatus !== 'suspended' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMenuId(null);
                    changeStatus(target.id, 'suspended');
                  }}
                  className={`${itemClass} text-amber-700 dark:text-amber-300`}
                >
                  Suspend
                </button>
              )}
              {target.accountStatus !== 'deactivated' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMenuId(null);
                    changeStatus(target.id, 'deactivated');
                  }}
                  className={`${itemClass} text-red-600 dark:text-red-300`}
                >
                  Deactivate
                </button>
              )}
              {(target.warningCount || 0) > 0 &&
                (confirmClearId === target.id ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setMenuId(null);
                      clearWarning(target);
                    }}
                    className={`${itemClass} font-semibold text-red-700 dark:text-red-300`}
                  >
                    Confirm clear warning?
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmClearId(target.id)}
                    className={`${itemClass} text-emerald-700 dark:text-emerald-300`}
                  >
                    Clear warning ({target.warningCount})
                  </button>
                ))}
              <button
                type="button"
                disabled={
                  busy ||
                  me?.id === target.id ||
                  target.accountStatus !== 'active' ||
                  me?.role !== 'superadmin' ||
                  target.role === 'admin' ||
                  target.role === 'superadmin'
                }
                title={me?.id === target.id ? 'You cannot view as your own account.' : undefined}
                onClick={() => {
                  setMenuId(null);
                  viewAs(target);
                }}
                className={itemClass}
              >
                View as user
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (confirm(`Delete @${target.username}? This cannot be undone.`)) {
                    setMenuId(null);
                    removeUser(target);
                  }
                }}
                className={`${itemClass} font-semibold text-red-700 dark:text-red-300`}
              >
                Delete user
              </button>
              <button
                type="button"
                onClick={() => setMenuId(null)}
                className="block min-h-[48px] w-full border-t border-slate-100 px-4 py-3 text-left text-base font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-slate-700 sm:text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  function statusBadge(target: AdminUser) {
    const value = target.accountStatus || 'active';
    const colour =
      value === 'active'
        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
        : value === 'suspended'
          ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
          : 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300';
    return (
      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${colour}`}>
        {value}
      </span>
    );
  }

  const showSkeleton = loading && users.length === 0;
  const showEmpty = !loading && users.length === 0 && !error;

  return (
    <div className="space-y-4 [touch-action:pan-y]">
      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-800 md:flex-row">
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(1);
          }}
          placeholder="Search name, username or email"
          className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 dark:border-white/10 dark:bg-slate-900 dark:text-white sm:text-sm"
        />
        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 dark:border-white/10 dark:bg-slate-900 dark:text-white sm:text-sm"
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="deactivated">Deactivated</option>
        </select>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setRetryCount((value) => value + 1)}
            className="min-h-[44px] rounded-lg border border-red-300 px-4 font-semibold dark:border-red-500/40"
          >
            Retry
          </button>
        </div>
      )}

      {loading && users.length > 0 && (
        <p className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
          Loading…
        </p>
      )}

      {/* Mobile: cards, no left-right table scroll. The old wide table
          chained horizontal swipes to the page and looked like a reload. */}
      <div className="space-y-3 md:hidden" aria-busy={loading}>
        {showSkeleton &&
          [0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-800"
            />
          ))}
        {showEmpty && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-slate-800 dark:text-slate-400">
            No users found.
          </div>
        )}
        {users.map((target) => (
          <article
            key={target.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-800"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">{identity(target)}</div>
              {actionsMenu(target)}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              {statusBadge(target)}
              <span>{target.isVerified ? 'Verified' : 'Not verified'}</span>
              <span>· {target.role || 'user'}</span>
              <span>· {target.googleId ? 'Google' : 'Email'}</span>
              {(target.warningCount || 0) > 0 && (
                <span className="inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                  ⚠️ {target.warningCount}
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {shortNumber(target._count?.posts || 0)} posts · {shortNumber(target._count?.comments || 0)} comments
              <br />
              Last: {safeDate(target.lastActiveAt)}
            </p>
          </article>
        ))}
      </div>

      {/* Desktop: table stays, with contained overscroll. */}
      <div
        className="hidden overflow-x-auto overscroll-contain rounded-2xl border border-slate-200 bg-white shadow-sm [-webkit-overflow-scrolling:touch] dark:border-white/10 dark:bg-slate-800 md:block"
        aria-busy={loading}
      >
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-white/10 dark:bg-slate-900 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Login</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Verification</th>
              <th className="px-4 py-3">Activity</th>
              <th className="sticky right-0 bg-slate-50 px-4 py-3 dark:bg-slate-900">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/10">
            {showSkeleton && (
              <tr>
                <td colSpan={7} className="p-10 text-center text-slate-500 dark:text-slate-400">
                  Loading users…
                </td>
              </tr>
            )}
            {showEmpty && (
              <tr>
                <td colSpan={7} className="p-10 text-center text-slate-500 dark:text-slate-400">
                  No users found.
                </td>
              </tr>
            )}
            {users.map((target) => (
              <tr key={target.id}>
                <td className="px-4 py-3">{identity(target)}</td>
                <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-200">
                  {target.googleId ? 'Google' : 'Email'}
                </td>
                <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-200">{target.role}</td>
                <td className="px-4 py-3 text-xs">
                  {statusBadge(target)}
                  {(target.warningCount || 0) > 0 && (
                    <span
                      title={`${target.warningCount} guideline warning(s)`}
                      className="ml-1 inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                    >
                      ⚠️ {target.warningCount}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs">
                  {target.isVerified ? (
                    <span className="font-medium text-blue-600 dark:text-blue-300">Verified</span>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">Not verified</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                  {shortNumber(target._count?.posts || 0)} posts · {shortNumber(target._count?.comments || 0)}{' '}
                  comments
                  <br />
                  Last: {safeDate(target.lastActiveAt)}
                </td>
                <td className="sticky right-0 bg-white px-4 py-3 dark:bg-slate-800">
                  {actionsMenu(target)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
        <span>{shortNumber(total)} users</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            className="min-h-[44px] rounded-lg border border-slate-200 px-4 py-1.5 disabled:opacity-40 dark:border-white/10"
          >
            Previous
          </button>
          <span>Page {page}</span>
          <button
            type="button"
            disabled={page * 20 >= total}
            onClick={() => setPage((value) => value + 1)}
            className="min-h-[44px] rounded-lg border border-slate-200 px-4 py-1.5 disabled:opacity-40 dark:border-white/10"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
