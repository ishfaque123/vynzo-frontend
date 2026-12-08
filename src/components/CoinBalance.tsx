import Link from 'next/link';

// Coins display (Strike, owner order 2026-12-04): a small gold coin
// icon + the balance, never cluttered. Used in the app header (always
// visible, taps through to /strike) and as a stat on the Profile page.
// The balance is loaded from GET /api/strike/balance by the parent
// (Shell / ProfileClient) and passed in; `null` means "still loading"
// and renders a quiet placeholder so the layout never shifts.

export function CoinIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`}>
      <circle cx="12" cy="12" r="10" fill="#F59E0B" />
      <circle cx="12" cy="12" r="7.25" fill="none" stroke="#FDE68A" strokeWidth="1.5" />
      <text x="12" y="16.5" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">C</text>
    </svg>
  );
}

export default function CoinBalance({
  balance,
  href = '/strike',
  className = '',
}: {
  balance: number | null;
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={balance === null ? 'Coins' : `${balance.toLocaleString('en-US')} Coins — open Daily Strike`}
      className={`inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-sm font-semibold text-slate-900 transition-transform duration-150 active:scale-95 ${className}`}
    >
      <CoinIcon size={18} />
      {balance === null ? (
        <span className="inline-block h-4 w-8 animate-pulse rounded bg-amber-200/70" aria-hidden="true" />
      ) : (
        <span>{balance.toLocaleString('en-US')}</span>
      )}
    </Link>
  );
}
