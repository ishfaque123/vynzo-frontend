'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import PostCard from '@/components/PostCard';
import ShareModal from '@/components/ShareModal';
import { useAuth } from '@/lib/auth/useAuth';
import { fetchSavedPosts } from '@/lib/api/postApi';

// Saved posts (2026-12-15): posts saved from the post menu (Save post).
// Backend list already existed (GET /api/posts/me/favorites); this page
// is where the user finds them again.
export default function SavedPostsPage() {
  const { user: currentUser, loading: authLoading } = useAuth();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [shareModalPost, setShareModalPost] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!currentUser) { setLoading(false); return; }
    let cancelled = false;
    fetchSavedPosts()
      .then((result: any) => {
        if (cancelled) return;
        if (result.success) setPosts(result.data.posts || []);
        else setError(true);
      })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [authLoading, currentUser]);

  function handleReactionChange(postId: string, reaction: string | null, count: number) {
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, myReaction: reaction, likeCount: count } : p)));
  }
  function handleUpdated(postId: string, content: string, commentAudience: string) {
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, content, commentAudience } : p)));
  }
  function handleDeleted(postId: string) {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <h1 className="mb-4 text-xl font-bold text-slate-900">Saved posts</h1>
      {loading || authLoading ? (
        <div className="flex justify-center py-10" role="status" aria-label="Loading saved posts">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />
        </div>
      ) : !currentUser ? (
        <p className="py-10 text-center text-slate-500">
          <Link href="/login?next=/saved" className="font-semibold text-blue-600">Log in</Link> to see your saved posts.
        </p>
      ) : error ? (
        <p className="py-10 text-center text-slate-500">Could not load saved posts. Please try again.</p>
      ) : posts.length === 0 ? (
        <p className="py-10 text-center text-slate-500">No saved posts yet. Tap the three dots on a post and choose Save post.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={currentUser}
              onReactionChange={handleReactionChange}
              onToggleComments={() => { window.location.href = `/post/${post.id}`; }}
              onShare={setShareModalPost}
              onUpdated={handleUpdated}
              onDeleted={handleDeleted}
            />
          ))}
        </div>
      )}
      {shareModalPost && <ShareModal postId={shareModalPost} initialShareCode={posts.find((p) => p.id === shareModalPost)?.shareCode ?? null} onClose={() => setShareModalPost(null)} />}
    </div>
  );
}
