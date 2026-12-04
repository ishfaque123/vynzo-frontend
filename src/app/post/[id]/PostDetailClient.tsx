'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import { fetchComments, addComment } from '@/lib/api/commentApi';
import ShareModal from '@/components/ShareModal';
import CommentsModal from '@/components/CommentsModal';
import PostCard from '@/components/PostCard';
import { useRequireLogin } from '@/lib/auth/requireLogin';
import { AdsterraBanner } from '@/components/Adsterra';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

function playSubmitSound() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(500, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.15);
  } catch {}
}

export default function PostDetailClient({ initialPost }: { initialPost?: any } = {}) {
  const params = useParams();
  const { user: currentUser } = useAuth();
  const requireLogin = useRequireLogin();
  const [post, setPost] = useState<any>(initialPost ?? null);
  const [loading, setLoading] = useState(!initialPost);
  const [openComments, setOpenComments] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<{ postId: string; commentId: string; name: string } | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const commentsSeqRef = useRef(0);

  useEffect(() => {
    fetch(`${API_URL}/api/posts/${params.id}`, { credentials: 'include' })
      .then((r) => r.json())
      .then((result) => { if (result.success) setPost(result.data.post); })
      .finally(() => setLoading(false));
  }, [params.id]);

  function handleReactionChange(postId: string, reaction: string | null, count: number) {
    setPost((p: any) => {
      const newCounts = { ...(p.reactionCounts || {}) };
      if (p.myReaction) {
        newCounts[p.myReaction] = Math.max(0, (newCounts[p.myReaction] || 0) - 1);
        if (newCounts[p.myReaction] === 0) delete newCounts[p.myReaction];
      }
      if (reaction) newCounts[reaction] = (newCounts[reaction] || 0) + 1;
      return { ...p, myReaction: reaction, likeCount: count, reactionCounts: newCounts };
    });
  }
  function handlePostUpdated(_postId: string, content: string, commentAudience: string) {
    setPost((p: any) => ({ ...p, content, commentAudience }));
  }
  function handlePostDeleted() {
    setPost(null);
  }

  // Guarded against out-of-order responses — see the matching note in the
  // home feed. Only the most recently issued request's response is kept.
  async function loadComments() {
    const seq = commentsSeqRef.current + 1;
    commentsSeqRef.current = seq;
    const result = await fetchComments(post.id);
    if (commentsSeqRef.current !== seq) return;
    if (result.success) setComments(result.data.comments);
  }
  async function handleToggleComments() {
    setOpenComments(true);
    if (comments.length === 0) await loadComments();
  }
  async function handleAddComment() {
    // Comment writing needs an account; reading stays open. Redirect
    // before the comment is submitted, never after it fails.
    if (!requireLogin(currentUser)) return;
    if (!commentText.trim()) return;
    const parentCommentId = replyTo && replyTo.postId === post.id ? replyTo.commentId : undefined;
    const result = await addComment(post.id, commentText, parentCommentId);
    if (result.success) {
      playSubmitSound();
      await loadComments();
      setCommentText('');
      setReplyTo(null);
      // Only top-level comments count toward the number shown on a post;
      // replies do not increment it.
      if (!parentCommentId) {
        setPost((p: any) => ({ ...p, commentCount: (p.commentCount || 0) + 1 }));
      }
    } else {
      return result;
    }
  }

  if (loading) return <div className="flex justify-center py-10" role="status" aria-label="Loading post"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" /></div>;
  if (!post) return <p className="p-8 text-center text-slate-500">Post not found.</p>;

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <PostCard
        post={post}
        currentUser={currentUser}
        onReactionChange={handleReactionChange}
        onToggleComments={handleToggleComments}
        onShare={() => setShareOpen(true)}
        onUpdated={handlePostUpdated}
        onDeleted={handlePostDeleted}
      />

      {/* Adsterra banner (owner order 2026-12-04, $25/30-day target): 300x250 on the post detail page, below the post. */}
      <AdsterraBanner size="300x250" className="my-6 flex justify-center" />

      {shareOpen && <ShareModal postId={post.id} onClose={() => setShareOpen(false)} />}

      {openComments && (
        <CommentsModal
          post={post} currentUser={currentUser} comments={comments}
          commentText={commentText} setCommentText={setCommentText}
          replyTo={replyTo} setReplyTo={setReplyTo}
          onAddComment={handleAddComment} onCommentsChanged={loadComments}
          onClose={() => setOpenComments(false)}
        />
      )}
    </div>
  );
}
