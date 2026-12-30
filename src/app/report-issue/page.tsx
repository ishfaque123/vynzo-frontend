'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/useAuth';
import { submitIssueReport, fetchMyIssueReports } from '@/lib/api/issueReportApi';

// Report an Issue (owner order 2026-12-30): one simple page, no
// separate tabs. Type select, Title, Message, optional screenshot.
export default function ReportIssuePage() {
  const { user, loading: authLoading } = useAuth();
  const [type, setType] = useState<'bug' | 'suggestion'>('bug');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoName, setPhotoName] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [mine, setMine] = useState<any[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    fetchMyIssueReports().then((r: any) => { if (r.success) setMine(r.data.reports || []); }).catch(() => {});
  }, [user, sent]);

  async function handleSend() {
    if (sending) return;
    setError('');
    if (title.trim().length < 5) { setError('Please write a short title.'); return; }
    if (message.trim().length < 10) { setError('Please write a little more detail.'); return; }
    setSending(true);
    try {
      const form = new FormData();
      form.set('type', type);
      form.set('title', title.trim());
      form.set('message', message.trim());
      if (photo) form.set('screenshot', photo);
      const result: any = await submitIssueReport(form);
      if (result.success) {
        setSent(true);
        setTitle(''); setMessage(''); setPhoto(null); setPhotoName('');
        if (fileRef.current) fileRef.current.value = '';
      } else {
        setError(result.error?.message || 'Could not send. Please try again.');
      }
    } catch {
      setError('Could not send. Please try again.');
    } finally {
      setSending(false);
    }
  }

  if (authLoading) {
    return <div className="flex justify-center py-16" role="status" aria-label="Loading"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" /></div>;
  }
  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10 text-center">
        <h1 className="text-xl font-bold text-slate-900">Report an Issue</h1>
        <p className="mt-3 text-slate-500"><Link href="/login?next=/report-issue" className="font-semibold text-blue-600">Log in</Link> to send a report.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <h1 className="text-xl font-bold text-slate-900">Report an Issue</h1>
      <p className="mt-1 text-sm text-slate-500">Tell us about a problem, or share an idea.</p>

      {sent && (
        <div className="mt-4 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-800" role="status">
          Thank you. Your report has been received.
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>
      )}

      <div className="mt-5 space-y-4 rounded-2xl border bg-white p-4 shadow-sm">
        <div>
          <label htmlFor="issue-type" className="mb-1 block text-sm font-semibold text-slate-800">Type</label>
          <select id="issue-type" value={type} onChange={(e) => setType(e.target.value as 'bug' | 'suggestion')}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-blue-600">
            <option value="bug">Bug Report</option>
            <option value="suggestion">Suggestion</option>
          </select>
        </div>
        <div>
          <label htmlFor="issue-title" className="mb-1 block text-sm font-semibold text-slate-800">Title</label>
          <input id="issue-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120}
            placeholder={type === 'bug' ? 'Example: Login button is not working' : 'Example: Add dark mode'}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-slate-900 outline-none focus:border-blue-600" />
        </div>
        <div>
          <label htmlFor="issue-message" className="mb-1 block text-sm font-semibold text-slate-800">Message</label>
          <textarea id="issue-message" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} rows={5}
            placeholder={type === 'bug' ? 'What happened? What did you tap before it?' : 'What is your idea?'}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-blue-600" />
        </div>
        <div>
          <span className="mb-1 block text-sm font-semibold text-slate-800">Screenshot <span className="font-normal text-slate-400">(optional)</span></span>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" id="issue-photo"
            onChange={(e) => { const f = e.target.files?.[0] || null; setPhoto(f); setPhotoName(f ? f.name : ''); }} />
          <label htmlFor="issue-photo" className="flex min-h-[44px] cursor-pointer items-center rounded-xl border border-dashed border-slate-300 px-3 text-sm text-slate-600">
            {photoName || 'Add a photo'}
          </label>
        </div>
        <button onClick={handleSend} disabled={sending}
          className="min-h-[44px] w-full rounded-xl bg-blue-600 px-4 font-semibold text-white disabled:opacity-50">
          {sending ? 'Sending...' : 'Send'}
        </button>
      </div>

      {mine.length > 0 && (
        <div className="mt-6">
          <h2 className="text-base font-bold text-slate-900">My reports</h2>
          <div className="mt-3 space-y-3">
            {mine.map((r: any) => (
              <div key={r.id} className="rounded-2xl border bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold text-slate-900">{r.title}</p>
                  <span className="flex-shrink-0 rounded-full bg-slate-100 px-2 py-1 text-xs font-medium capitalize text-slate-700">{r.status}</span>
                </div>
                <p className="mt-1 text-xs capitalize text-slate-400">{r.type === 'bug' ? 'Bug Report' : 'Suggestion'} · {new Date(r.createdAt).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
