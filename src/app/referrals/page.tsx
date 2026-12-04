'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fetchDashboard, fetchLeaderboard } from '@/lib/api/userApi';
import { fetchReferralsList } from '@/lib/api/payoutApi';
import Toast from '@/components/Toast';
import Skeleton from '@/components/Skeleton';
import Avatar from '@/components/Avatar';
import VerifiedBadge from '@/components/VerifiedBadge';

function BackIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

function ReferralsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.6-3.2 3.2-5 6.5-5s5.9 1.8 6.5 5" />
      <path d="M16 5.2a3.5 3.5 0 010 6.3M18.6 15.3c1.6.9 2.6 2.4 2.9 4.7" />
    </svg>
  );
}

function TrophyIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
      <path d="M7 6H4a1 1 0 0 0-1 1c0 2.5 2 4 4 4M17 6h3a1 1 0 0 1 1 1c0 2.5-2 4-4 4" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M13.5 21v-7h2.4l.4-3h-2.8V9.1c0-.9.3-1.5 1.6-1.5h1.3V4.9c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8V11H8v3h2.5v7h3z" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
    </svg>
  );
}

function TelegramIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
    </svg>
  );
}

function MessageIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
    </svg>
  );
}

type ReferralData = {
  status: 'locked' | 'eligible';
  referrals: number;
  requiredReferrals: number;
  progress: number;
  referralLink: string | null;
};

type ReferralUser = {
  username: string;
  displayName: string | null;
  avatar: string | null;
  joinedAt: string;
  lastActiveAt?: string | null;
  active: boolean;
};

type LeaderboardEntry = {
  rank: number;
  username: string;
  displayName: string | null;
  avatar: string | null;
  isVerified: boolean;
  count: number;
};

const SHARE_CAPTION = 'Join me on Frianzo — watch reels, post photos and earn from your views. Sign up with my link.';

function joinedLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function lastActiveLabel(iso: string | null | undefined, joinedIso: string): string {
  if (!iso) return `Joined ${joinedLabel(joinedIso)}`;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return `Joined ${joinedLabel(joinedIso)}`;
  const mins = Math.floor((Date.now() - then) / 60000);
  if (mins < 5) return 'Active now';
  if (mins < 60) return `Last active ${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Last active ${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `Last active ${days}d ago`;
  return `Last active ${joinedLabel(iso)}`;
}

export default function ReferralsPage() {
  const router = useRouter();
  const [data, setData] = useState<ReferralData | null>(null);
  const [referralsData, setReferralsData] = useState<{ invited: number; activeDaily: number; referrals: ReferralUser[] } | null>(null);
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  function load() {
    setLoading(true);
    setError(false);
    Promise.all([fetchDashboard(), fetchReferralsList(), fetchLeaderboard('referrers', 10)])
      .then(([dResult, rResult, lResult]) => {
        if (dResult.success) {
          setData(dResult.data?.monetization ?? null);
        } else {
          setError(true);
          return;
        }
        if (rResult.success) setReferralsData(rResult.data);
        if (lResult.success) setLeaders(lResult.data?.leaderboard ?? []);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);

  function handleCopy() {
    if (!data?.referralLink) return;
    navigator.clipboard?.writeText(data.referralLink).then(
      () => setToast({ message: 'Referral link copied.', type: 'success' }),
      () => setToast({ message: 'Could not copy link.', type: 'error' }),
    );
  }

  function shareText() {
    return `${SHARE_CAPTION} ${data?.referralLink ?? ''}`.trim();
  }

  function shareWhatsApp() {
    if (!data?.referralLink) return;
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText())}`, '_blank');
  }

  function shareFacebook() {
    if (!data?.referralLink) return;
    const url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(data.referralLink)}&quote=${encodeURIComponent(SHARE_CAPTION)}`;
    window.open(url, '_blank');
  }

  function shareX() {
    if (!data?.referralLink) return;
    const url = `https://x.com/intent/tweet?text=${encodeURIComponent(SHARE_CAPTION)}&url=${encodeURIComponent(data.referralLink)}`;
    window.open(url, '_blank');
  }

  function shareTelegram() {
    if (!data?.referralLink) return;
    const url = `https://t.me/share/url?url=${encodeURIComponent(data.referralLink)}&text=${encodeURIComponent(SHARE_CAPTION)}`;
    window.open(url, '_blank');
  }

  function shareMessage() {
    if (!data?.referralLink) return;
    // Native share sheet (includes Messages/SMS) where supported, SMS link otherwise.
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      (navigator as Navigator & { share: (d: { title?: string; text?: string; url?: string }) => Promise<void> })
        .share({ title: 'Frianzo', text: SHARE_CAPTION, url: data.referralLink })
        .catch(() => {});
      return;
    }
    window.open(`sms:?body=${encodeURIComponent(shareText())}`, '_blank');
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-6">
        <div className="mb-4 flex items-center gap-3">
          <Skeleton className="h-5 w-5 rounded" />
          <Skeleton className="h-6 w-36" />
        </div>
        <Skeleton className="mb-3 h-32 w-full rounded-lg" />
        <Skeleton className="mb-3 h-16 w-full rounded-lg" />
        <Skeleton className="h-32 w-full rounded-lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-3 px-4 py-16 text-center">
        <p className="text-slate-500">Could not load referrals. Please try again.</p>
        <button onClick={load} className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white">
          Try again
        </button>
      </div>
    );
  }

  const requiredReferrals = data?.requiredReferrals ?? 25;
  const referralsCount = data?.referrals ?? 0;
  const progress = data?.progress ?? 0;
  const eligible = data?.status === 'eligible';
  const link = data?.referralLink ?? '';
  const invited = referralsData?.invited ?? 0;
  const activeDaily = referralsData?.activeDaily ?? 0;
  const myReferrals = referralsData?.referrals ?? [];
  const activeCount = myReferrals.filter((r) => r.active).length;

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <div className="mb-4 flex items-center gap-1 px-1 py-1">
        <button type="button" onClick={() => router.back()} aria-label="Back" className="rounded-full p-2 text-slate-700">
          <BackIcon />
        </button>
        <span className="text-blue-600"><ReferralsIcon /></span>
        <h1 className="text-lg font-semibold text-slate-900">Referrals</h1>
        {eligible && (
          <span className="ml-2 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700">Unlocked</span>
        )}
      </div>

      {/* Share your referral link — 6 share buttons (owner layout, Dec 4 23:54) */}
      <div className="mb-6">
        <p className="text-base font-semibold text-slate-900">Share your referral link</p>
        <p className="mt-2 truncate rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{link || 'No referral link yet.'}</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button type="button" disabled={!link} onClick={shareFacebook} className="flex flex-col items-center gap-1.5 rounded-xl bg-[#1877f2] py-3 text-xs font-medium text-white disabled:opacity-40">
            <FacebookIcon /> Facebook
          </button>
          <button type="button" disabled={!link} onClick={shareWhatsApp} className="flex flex-col items-center gap-1.5 rounded-xl bg-[#25d366] py-3 text-xs font-medium text-white disabled:opacity-40">
            <WhatsAppIcon /> WhatsApp
          </button>
          <button type="button" disabled={!link} onClick={shareX} className="flex flex-col items-center gap-1.5 rounded-xl bg-slate-900 py-3 text-xs font-medium text-white disabled:opacity-40">
            <XIcon /> Twitter X
          </button>
          <button type="button" disabled={!link} onClick={handleCopy} className="flex flex-col items-center gap-1.5 rounded-xl bg-blue-600 py-3 text-xs font-medium text-white disabled:opacity-40">
            <LinkIcon /> Link Copy
          </button>
          <button type="button" disabled={!link} onClick={shareMessage} className="flex flex-col items-center gap-1.5 rounded-xl bg-emerald-600 py-3 text-xs font-medium text-white disabled:opacity-40">
            <MessageIcon /> Message
          </button>
          <button type="button" disabled={!link} onClick={shareTelegram} className="flex flex-col items-center gap-1.5 rounded-xl bg-[#229ed9] py-3 text-xs font-medium text-white disabled:opacity-40">
            <TelegramIcon /> Telegram
          </button>
        </div>
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[12px] leading-relaxed text-slate-600">
          Share your link. When someone signs up with it, they count as your referral. {requiredReferrals} referrals unlocks monetization, so you can earn from your views.
        </p>
      </div>

      {/* Your referrals — with Active status + total active count (owner, Dec 4 23:54) */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <p className="text-base font-semibold text-slate-900">Your referrals</p>
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700">
            Active: {activeCount}
          </span>
        </div>
        {myReferrals.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">No referrals yet. Share your link to get started.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {myReferrals.map((r) => (
              <a key={r.username} href={`/u/${r.username}`} className="flex items-center gap-3">
                <Avatar url={r.avatar} name={r.displayName || r.username} px={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-900">{r.displayName || r.username}</span>
                  <span className="block text-xs text-slate-500">{lastActiveLabel(r.lastActiveAt, r.joinedAt)}</span>
                </span>
                {r.active ? (
                  <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-emerald-600">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" /> Active
                  </span>
                ) : (
                  <span className="shrink-0 text-xs text-slate-400">Inactive</span>
                )}
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="mb-6">
        <p className="text-[32px] font-semibold leading-tight text-slate-900">{referralsCount}</p>
        <p className="text-[13px] text-slate-500">people joined with your link</p>
        {!eligible && (
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between text-xs text-slate-500">
              <span>{referralsCount} / {requiredReferrals} referrals to unlock monetization</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-slate-900 transition-all" style={{ width: progress + '%' }} />
            </div>
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5">
            <p className="text-lg font-semibold text-slate-900">{invited}</p>
            <p className="text-xs text-slate-500">Invited</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5">
            <p className="text-lg font-semibold text-slate-900">{activeDaily}</p>
            <p className="text-xs text-slate-500">Active today</p>
          </div>
        </div>
      </div>

      {/* Top referrers */}
      <div className="mb-6">
        <div className="flex items-center gap-2">
          <span className="text-amber-500"><TrophyIcon /></span>
          <p className="text-base font-semibold text-slate-900">Top referrers</p>
        </div>
        {leaders.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">No rankings yet — be the first!</p>
        ) : (
          <div className="mt-3 space-y-1">
            {leaders.map((e) => (
              <a
                key={e.username}
                href={`/u/${e.username}`}
                className={`flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50 ${
                  e.rank === 1 ? 'bg-amber-50' : e.rank === 2 ? 'bg-slate-100' : e.rank === 3 ? 'bg-orange-50' : ''
                }`}
              >
                {e.rank <= 3 ? (
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                      e.rank === 1 ? 'bg-amber-500' : e.rank === 2 ? 'bg-slate-400' : 'bg-amber-700'
                    }`}
                  >
                    {e.rank}
                  </span>
                ) : (
                  <span className="w-6 shrink-0 text-center text-sm font-bold text-slate-400">{e.rank}</span>
                )}
                <Avatar url={e.avatar} name={e.displayName || e.username} px={40} />
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-slate-900">{e.displayName || e.username}</p>
                  {e.isVerified && <VerifiedBadge size="sm" />}
                </div>
                <span className="shrink-0 text-right">
                  <span className="block text-xs font-bold text-slate-800">{e.count.toLocaleString()}</span>
                  <span className="block text-[10px] text-slate-500">referrals</span>
                </span>
              </a>
            ))}
          </div>
        )}
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
