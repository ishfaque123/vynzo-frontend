'use client';

import { useEffect, useState } from 'react';
import { fetchAdminIssueReports, updateIssueReportStatus } from '@/lib/api/issueReportApi';

export default function AdminIssueReportsPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [newCount, setNewCount] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchAdminIssueReports()
      .then((r: any) => {
        if (r.success) { setReports(r.data.reports || []); setNewCount(r.data.newCount || 0); }
        else setError(r.error?.message || 'Unable to load reports.');
      })
      .catch(() => setError('Unable to load reports.'))
      .finally(() => setLoading(false));
  }, []);

  async function setStatus(id: string, status: string) {
    const r: any = await updateIssueReportStatus(id, status);
    if (r.success) {
      setReports((prev) => prev.map((x) => (x.id === id ? { ...x, status } : x)));
      setNewCount((prev) => Math.max(0, prev + (status === 'new' ? 1 : -1)));
    } else {
      setError(r.error?.message || 'Unable to update status.');
    }
  }

  const shown = reports.filter((r) => filter === 'all' || r.status === filter || r.type === filter);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold">Issue Reports</h2>
        <p className="mt-1 text-sm text-slate-500">Suggestions and bug reports from users. {newCount} new.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {['all', 'new', 'seen', 'fixed', 'bug', 'suggestion'].map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`min-h-[36px] rounded-full px-3 text-sm font-medium capitalize ${filter === f ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border'}`}>
            {f}
          </button>
        ))}
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {loading ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading...</p>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border bg-white p-10 text-center text-sm text-slate-500">No reports found.</div>
      ) : (
        <div className="space-y-3">
          {shown.map((r: any) => (
            <div key={r.id} className="rounded-2xl border bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium">{r.type === 'bug' ? 'Bug Report' : 'Suggestion'}</span>
                  <span className="ml-2 rounded-full bg-blue-50 px-2 py-1 text-xs font-medium capitalize text-blue-700">{r.status}</span>
                  <h3 className="mt-2 font-semibold text-slate-900">{r.title}</h3>
                </div>
                <span className="flex-shrink-0 text-xs text-slate-400">{new Date(r.createdAt).toLocaleString()}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{r.message}</p>
              {r.screenshotUrl && (
                <a href={r.screenshotUrl} target="_blank" rel="noreferrer" className="mt-3 block">
                  <img src={r.screenshotUrl} alt="Report screenshot" className="max-h-64 rounded-xl border object-contain" />
                </a>
              )}
              <p className="mt-3 text-xs text-slate-500">
                From: <span className="font-semibold text-slate-700">{r.user?.displayName || r.user?.username || 'Unknown user'}</span>
                {r.user?.username ? ` (@${r.user.username})` : ''}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {['new', 'seen', 'fixed'].map((s) => (
                  <button key={s} onClick={() => setStatus(r.id, s)} disabled={r.status === s}
                    className="min-h-[36px] rounded-lg border border-slate-300 px-3 text-xs font-medium capitalize text-slate-700 disabled:opacity-40">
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
