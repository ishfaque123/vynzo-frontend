'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchAdminIssueReports, updateIssueReportStatus } from '@/lib/api/issueReportApi';

// Issue Reports fix (2027-01-02): owner saw the "Something went wrong"
// error boundary on this page. The old code trusted the API shape blindly
// (r.data.reports, report fields, dates), so one unexpected value could
// crash the whole page. Every value is now checked before use, a failed
// load shows a clear message with Retry, and status updates can no
// longer throw. The page itself must never crash the admin panel.

type IssueReport = {
  id: string;
  type: string;
  title: string;
  message: string;
  screenshotUrl: string | null;
  status: string;
  createdAt: string;
  user?: { username?: string; displayName?: string };
};

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function cleanReport(raw: any): IssueReport | null {
  if (!raw || typeof raw !== 'object' || raw.id == null) return null;
  const screenshot = text(raw.screenshotUrl);
  return {
    id: String(raw.id),
    type: text(raw.type, 'bug'),
    title: text(raw.title, 'No title'),
    message: text(raw.message),
    screenshotUrl: /^https?:\/\//i.test(screenshot) ? screenshot : null,
    status: text(raw.status, 'new'),
    createdAt: text(raw.createdAt),
    user:
      raw.user && typeof raw.user === 'object'
        ? { username: text(raw.user.username) || undefined, displayName: text(raw.user.displayName) || undefined }
        : undefined,
  };
}

function safeDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

export default function AdminIssueReportsPage() {
  const [reports, setReports] = useState<IssueReport[]>([]);
  const [newCount, setNewCount] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r: any = await fetchAdminIssueReports();
      if (r?.success) {
        const list = Array.isArray(r.data?.reports) ? r.data.reports : [];
        setReports(list.map(cleanReport).filter(Boolean) as IssueReport[]);
        const count = Number(r.data?.newCount);
        setNewCount(Number.isFinite(count) && count > 0 ? count : 0);
      } else {
        setError(text(r?.error?.message, 'Unable to load reports.'));
      }
    } catch {
      setError('Unable to load reports. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function setStatus(id: string, status: string) {
    try {
      const r: any = await updateIssueReportStatus(id, status);
      if (r?.success) {
        setReports((prev) => {
          const before = prev.find((x) => x.id === id);
          if (before && before.status !== status) {
            setNewCount((count) =>
              Math.max(0, count + (status === 'new' ? 1 : 0) - (before.status === 'new' ? 1 : 0)),
            );
          }
          return prev.map((x) => (x.id === id ? { ...x, status } : x));
        });
        setError('');
      } else {
        setError(text(r?.error?.message, 'Unable to update status.'));
      }
    } catch {
      setError('Unable to update status. Check your connection and try again.');
    }
  }

  const shown = reports.filter((r) => filter === 'all' || r.status === filter || r.type === filter);

  return (
    <div className="space-y-5">
      {newCount > 0 && <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{newCount} new</p>}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
        {['all', 'new', 'seen', 'fixed', 'bug', 'suggestion'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`min-h-[44px] flex-shrink-0 rounded-full px-3 text-sm font-medium capitalize ${
              filter === f
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'border bg-white text-slate-700 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {f}
          </button>
        ))}
      </div>
      {error && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <span className="flex-1">{error}</span>
          <button
            onClick={() => void load()}
            className="min-h-[44px] rounded-lg border border-red-300 px-4 font-medium dark:border-red-500/40"
          >
            Retry
          </button>
        </div>
      )}
      {loading ? (
        <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">Loading...</p>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border bg-white p-10 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-slate-800 dark:text-slate-400">
          No reports found.
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((r) => (
            <div key={r.id} className="rounded-2xl border bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-800">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium dark:bg-white/10">
                    {r.type === 'bug' ? 'Bug Report' : 'Suggestion'}
                  </span>
                  <span className="ml-2 rounded-full bg-blue-50 px-2 py-1 text-xs font-medium capitalize text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                    {r.status}
                  </span>
                  <h3 className="mt-2 font-semibold text-slate-900 dark:text-white">{r.title}</h3>
                </div>
                <span className="flex-shrink-0 text-xs text-slate-400">{safeDate(r.createdAt)}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{r.message}</p>
              {r.screenshotUrl && (
                <a href={r.screenshotUrl} target="_blank" rel="noreferrer" className="mt-3 block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.screenshotUrl} alt="Report screenshot" className="max-h-64 rounded-xl border object-contain dark:border-white/10" />
                </a>
              )}
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                From:{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {r.user?.displayName || r.user?.username || 'Unknown user'}
                </span>
                {r.user?.username ? ` (@${r.user.username})` : ''}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {['new', 'seen', 'fixed'].map((s) => (
                  <button
                    key={s}
                    onClick={() => void setStatus(r.id, s)}
                    disabled={r.status === s}
                    className="min-h-[44px] rounded-lg border border-slate-300 px-3 text-xs font-medium capitalize text-slate-700 disabled:opacity-40 dark:border-white/15 dark:text-slate-200"
                  >
                    Mark {s}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
