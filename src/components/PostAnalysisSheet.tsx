'use client';

import { useEffect, useState } from 'react';

export interface PostAnalysisDay {
  date: string;
  views: number;
  likes: number;
  comments: number;
}

export interface PostAnalysis {
  postId: string;
  createdAt: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  boosted: boolean;
  boostEndsAt: string | null;
  graph: PostAnalysisDay[];
}

const fmt = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}K` : String(n);

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-2 py-4 text-center dark:bg-white/5">
      <div className="text-[22px] font-extrabold leading-none text-slate-900 dark:text-white">{fmt(value)}</div>
      <div className="mt-1.5 text-[13px] text-slate-500">{label}</div>
    </div>
  );
}

/** 14-day bar graph: views (blue), likes (pink), comments (amber). Pure SVG, no library. */
function Graph({ graph }: { graph: PostAnalysisDay[] }) {
  const max = Math.max(1, ...graph.map((d) => Math.max(d.views, d.likes, d.comments)));
  const W = 320;
  const H = 110;
  const slot = W / graph.length;
  const barW = Math.max(2, slot / 4);
  const series = [
    { key: 'views' as const, color: '#2563eb', label: 'Views' },
    { key: 'likes' as const, color: '#ec4899', label: 'Likes' },
    { key: 'comments' as const, color: '#f59e0b', label: 'Comments' },
  ];
  return (
    <div className="mt-4">
      <div className="mb-2 flex items-center gap-4 text-[12px] text-slate-500">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
        <span className="ml-auto">Last 14 days</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H + 16}`} className="w-full" role="img" aria-label="Post activity graph, last 14 days">
        {graph.map((d, i) =>
          series.map((s, j) => {
            const h = Math.round((d[s.key] / max) * H);
            return (
              <rect
                key={`${d.date}-${s.key}`}
                x={i * slot + 2 + j * barW}
                y={H - h}
                width={barW - 1}
                height={Math.max(h, d[s.key] > 0 ? 2 : 0)}
                rx={1.5}
                fill={s.color}
              >
                <title>{`${d.date} · ${s.label}: ${d[s.key]}`}</title>
              </rect>
            );
          }),
        )}
        {graph.map((d, i) =>
          i % 2 === 0 ? (
            <text key={d.date} x={i * slot + slot / 2} y={H + 13} textAnchor="middle" fontSize="8" fill="#94a3b8">
              {d.date.slice(8)}
            </text>
          ) : null,
        )}
      </svg>
    </div>
  );
}

export default function PostAnalysisSheet({
  postId,
  onClose,
}: {
  postId: string;
  onClose: () => void;
}) {
  const [data, setData] = useState<PostAnalysis | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/posts/${postId}/analysis`, {
      credentials: 'include',
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((j) => {
        if (!alive) return;
        if (j?.success) setData(j.data);
        else setError(j?.error?.message || 'Could not load analysis.');
      })
      .catch(() => alive && setError('Could not load analysis.'));
    return () => {
      alive = false;
    };
  }, [postId]);

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={onClose}>
      <div
        className="max-h-[88vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white">Post Analysis</h2>
          <button onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center text-xl text-slate-500">
            ✕
          </button>
        </div>

        {!data && !error && <p className="py-8 text-center text-sm text-slate-500">Loading…</p>}
        {error && <p className="py-8 text-center text-sm text-red-600">{error}</p>}

        {data && (
          <>
            <p className="mt-1 text-[13px] text-slate-500">
              Posted {new Date(data.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
            <div className="mt-4 grid grid-cols-4 gap-2">
              <Stat label="Views" value={data.views} />
              <Stat label="Likes" value={data.likes} />
              <Stat label="Comments" value={data.comments} />
              <Stat label="Shares" value={data.shares} />
            </div>
            <Graph graph={data.graph} />
            <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3.5 dark:bg-white/5">
              <span className="text-[15px] text-slate-700 dark:text-slate-200">Boost</span>
              <span className="text-[15px] font-bold text-blue-600">
                {data.boosted ? 'Boosted — live now' : 'Not boosted'}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
