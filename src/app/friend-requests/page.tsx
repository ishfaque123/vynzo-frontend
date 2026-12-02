'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Avatar from '@/components/Avatar';
import Toast from '@/components/Toast';
import {
  fetchIncomingRequests,
  fetchOutgoingRequests,
  acceptFriendRequest,
  declineFriendRequest,
  cancelFriendRequest,
  type FriendRequest,
} from '@/lib/api/friendRequestApi';

// Friend Requests (2026-12-02, owner order, Facebook-style): the page
// where incoming friend requests are accepted or declined. A request
// arrives here when someone taps "Add Friend" on a private account.
// Accepting makes the two users mutual friends (follows both ways);
// declining is quiet — the sender is not notified. The "Sent" section
// lists the requests this user sent that are still pending, with a
// Cancel button. Reached from the side-drawer menu ("Friend Requests")
// and from the friend-request notification.
export default function FriendRequestsPage() {
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [inRes, outRes] = await Promise.all([fetchIncomingRequests(), fetchOutgoingRequests()]);
      if (!inRes.success || !inRes.data || !outRes.success || !outRes.data) {
        setLoadError(true);
        return;
      }
      setIncoming(inRes.data.requests);
      setOutgoing(outRes.data.requests);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function markBusy(id: string, busy: boolean) {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function handleAccept(request: FriendRequest) {
    if (busyIds.has(request.id)) return;
    markBusy(request.id, true);
    try {
      const result = await acceptFriendRequest(request.id);
      if (result?.success) {
        setIncoming((prev) => prev.filter((r) => r.id !== request.id));
        setToast({ message: `You are now friends with ${request.sender.displayName || 'this user'}.`, type: 'success' });
      } else {
        setToast({ message: result?.error?.message || 'Could not accept the request. Please try again.', type: 'error' });
      }
    } catch {
      setToast({ message: 'Could not accept the request. Please try again.', type: 'error' });
    } finally {
      markBusy(request.id, false);
    }
  }

  async function handleDecline(request: FriendRequest) {
    if (busyIds.has(request.id)) return;
    markBusy(request.id, true);
    try {
      const result = await declineFriendRequest(request.id);
      if (result?.success) {
        setIncoming((prev) => prev.filter((r) => r.id !== request.id));
      } else {
        setToast({ message: result?.error?.message || 'Could not decline the request. Please try again.', type: 'error' });
      }
    } catch {
      setToast({ message: 'Could not decline the request. Please try again.', type: 'error' });
    } finally {
      markBusy(request.id, false);
    }
  }

  async function handleCancel(request: FriendRequest) {
    if (busyIds.has(request.id)) return;
    markBusy(request.id, true);
    try {
      const result = await cancelFriendRequest(request.id);
      if (result?.success) {
        setOutgoing((prev) => prev.filter((r) => r.id !== request.id));
      } else {
        setToast({ message: result?.error?.message || 'Could not cancel the request. Please try again.', type: 'error' });
      }
    } catch {
      setToast({ message: 'Could not cancel the request. Please try again.', type: 'error' });
    } finally {
      markBusy(request.id, false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-6">
      <h1 className="text-2xl font-semibold">Friend Requests</h1>

      {loading ? (
        <div className="flex justify-center py-10" role="status" aria-label="Loading friend requests">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />
        </div>
      ) : loadError ? (
        <div className="py-10 text-center">
          <p className="text-sm text-slate-500">Could not load friend requests. Please try again.</p>
          <button
            type="button"
            onClick={load}
            className="mt-4 rounded-full border border-slate-300 px-4 py-1.5 text-[13px] font-semibold text-slate-900 hover:border-[#1877F2] hover:text-[#1877F2]"
          >
            Try again
          </button>
        </div>
      ) : incoming.length === 0 && outgoing.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">No friend requests right now.</p>
      ) : (
        <>
          {incoming.length > 0 && (
            <section className="mt-6">
              <h2 className="text-[15px] font-semibold text-slate-900">Requests</h2>
              <ul className="mt-2 divide-y divide-slate-100">
                {incoming.map((request) => {
                  const user = request.sender;
                  const busy = busyIds.has(request.id);
                  const href = user.username ? `/u/${user.username}` : undefined;
                  return (
                    <li key={request.id} className="flex items-center gap-3 py-3">
                      <Link href={href ?? '#'} aria-label={user.displayName || 'View profile'}>
                        <Avatar url={user.profilePictureUrl} name={user.displayName} px={52} />
                      </Link>
                      <Link href={href ?? '#'} className="min-w-0 flex-1 truncate text-[15px] font-semibold text-slate-900">
                        {user.displayName || 'Frianzo user'}
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleAccept(request)}
                        disabled={busy}
                        className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#1877F2] px-4 py-1.5 text-[13px] font-semibold text-white disabled:opacity-50"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecline(request)}
                        disabled={busy}
                        className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#e4e6eb] px-4 py-1.5 text-[13px] font-semibold text-[#1e2530] disabled:opacity-50"
                      >
                        Decline
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {outgoing.length > 0 && (
            <section className="mt-6">
              <h2 className="text-[15px] font-semibold text-slate-900">Sent</h2>
              <ul className="mt-2 divide-y divide-slate-100">
                {outgoing.map((request) => {
                  const user = request.receiver;
                  const busy = busyIds.has(request.id);
                  const href = user.username ? `/u/${user.username}` : undefined;
                  return (
                    <li key={request.id} className="flex items-center gap-3 py-3">
                      <Link href={href ?? '#'} aria-label={user.displayName || 'View profile'}>
                        <Avatar url={user.profilePictureUrl} name={user.displayName} px={52} />
                      </Link>
                      <Link href={href ?? '#'} className="min-w-0 flex-1 truncate text-[15px] font-semibold text-slate-900">
                        {user.displayName || 'Frianzo user'}
                      </Link>
                      <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#e4e6eb] px-4 py-1.5 text-[13px] font-semibold text-[#1e2530]">
                        Requested
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCancel(request)}
                        disabled={busy}
                        className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-slate-300 px-4 py-1.5 text-[13px] font-semibold text-slate-900 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
