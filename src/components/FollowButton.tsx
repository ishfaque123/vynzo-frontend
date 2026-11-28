'use client';

import { useState } from 'react';
import { toggleFollow } from '@/lib/api/userApi';
import { useAuth } from '@/lib/auth/useAuth';
import { useRequireLogin } from '@/lib/auth/requireLogin';
import { useFollowStatus } from '@/contexts/FollowContext';

export default function FollowButton({ userId, status: initialStatus, compact = false }: { userId: string; status: string; compact?: boolean }) {
  const { user } = useAuth();
  const requireLogin = useRequireLogin();
  const { status, setStatus } = useFollowStatus(userId, initialStatus);
  const [loading, setLoading] = useState(false);

  if (status === 'self') return null;
  if (status === 'friends') return <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full font-semibold ${compact ? 'bg-[#e4e6eb] px-3 py-1 text-xs text-[#1e2530]' : 'bg-[#e4e6eb] px-4 py-1.5 text-[13px] text-[#1e2530]'}`}>Friend</span>;

  async function handleClick() {
    // Guest gate: redirect before any state change, so Follow never
    // looks tapped and then does nothing.
    if (!requireLogin(user)) return;
    setLoading(true);
    const result = await toggleFollow(userId);
    setLoading(false);
    if (result.success) {
      if (result.data.following) {
        setStatus(status === 'follow_back' ? 'friends' : 'following');
      } else {
        setStatus('none');
      }
    } else if (result.error?.code === 'FRIEND_LIMIT_REACHED') {
      alert('Friend limit of 5,000 reached.');
    }
  }

  const label = status === 'following' ? 'Following' : status === 'follow_back' ? 'Follow Back' : 'Follow';
  // Compact = FB-normal style used in comment rows: small light-grey button
  // for every state, instead of the large dark pill.
  // text-[#1e2530] (NOT text-slate-900): the dark-mode CSS flips slate-900
  // to near-white, which is unreadable on the light pill.
  const pillClass = compact
    ? 'bg-[#e4e6eb] text-[#1e2530]'
    : status === 'following'
      ? 'border border-slate-200 bg-slate-100 text-slate-600'
      : status === 'follow_back'
        ? 'bg-slate-900 text-white'
        : 'border border-slate-300 bg-transparent text-slate-900';

  return (
    <button onClick={handleClick} disabled={loading} className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full font-semibold disabled:opacity-50 ${compact ? 'px-3 py-1 text-xs' : 'px-4 py-1.5 text-[13px]'} ${pillClass}`}>
      {label}
    </button>
  );
}
