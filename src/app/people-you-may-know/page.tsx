'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Toast from '@/components/Toast';
import { PeopleCard, usePeopleActions } from '@/components/PeopleYouMayKnowSection';
import { fetchFriendSuggestions, type SuggestedUser } from '@/lib/api/suggestionApi';

export default function PeopleYouMayKnowPage() {
  const [users, setUsers] = useState<SuggestedUser[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const { states, busyIds, toast, setToast, addFriend } = usePeopleActions();

  const load = useCallback(async (nextPage: number, reset = false) => {
    setLoading(true);
    setError(false);
    try {
      const result = await fetchFriendSuggestions(nextPage);
      if (!result.success || !result.data) { setError(true); return; }
      setUsers((prev) => {
        if (reset) return result.data!.users;
        const seen = new Set(prev.map((u) => u.id));
        return [...prev, ...result.data!.users.filter((u) => !seen.has(u.id))];
      });
      setPage(result.data.pagination.page);
      setHasNext(result.data.pagination.hasNext);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(1, true); }, [load]);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasNext && !loading) void load(page + 1);
    }, { rootMargin: '400px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNext, loading, load, page]);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">People you may know</h1>
      {error && users.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-slate-500">Could not load people. Please try again.</p>
          <button onClick={() => void load(1, true)} className="mt-4 rounded-full bg-[#1877F2] px-5 py-2 font-semibold text-white">Try again</button>
        </div>
      ) : users.length === 0 && !loading ? (
        <p className="py-10 text-center text-slate-500">No people found yet.</p>
      ) : (
        <div className="mt-2 flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
          {users.map((user) => (
            <PeopleCard key={user.id} user={user} state={states[user.id]} busy={busyIds.has(user.id)}
              onAdd={addFriend} onRemove={(item) => setUsers((prev) => prev.filter((u) => u.id !== item.id))} />
          ))}
        </div>
      )}
      <div ref={sentinelRef} className="py-6 text-center text-sm text-slate-500">
        {loading ? 'Loading people…' : hasNext ? '' : users.length > 0 ? "You're all caught up" : ''}
      </div>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </main>
  );
}
