// Daily upload limit (owner order 2026-11-30): the "Limit Complete" card
// shown when the user hits the 1 post / 1 reel per day limit and tries
// again. Title plus one short line naming the limit, nothing else, no
// Retry button. Used on both the post composer and the reel flows, on
// the pre-check path and the 429 DAILY_LIMIT_REACHED path.
//
// `bare` renders only the title + line (no card chrome) for embedding
// inside the PostingBar, where the bar itself is the card.
export type LimitKind = 'post' | 'reel';

export function limitCompleteLine(kind: LimitKind): string {
  return kind === 'post' ? '1 post per day' : '1 reel per day';
}

export default function LimitCompleteCard({ kind, onClose, bare = false }: { kind: LimitKind; onClose?: () => void; bare?: boolean }) {
  const content = (
    <>
      <p className="text-base font-semibold text-slate-900">Limit Complete</p>
      <p className="mt-1 text-sm text-slate-500">{limitCompleteLine(kind)}</p>
    </>
  );
  if (bare) {
    return <div className="min-w-0 flex-1 text-left">{content}</div>;
  }
  return (
    <div className="relative w-full rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-xl">
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss" className="absolute right-3 top-3 text-slate-400 hover:text-slate-600">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="6" y1="6" x2="18" y2="18" /><line x1="6" y1="18" x2="18" y2="6" />
          </svg>
        </button>
      )}
      {content}
    </div>
  );
}
