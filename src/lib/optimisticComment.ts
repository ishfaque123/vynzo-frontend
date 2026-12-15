// Optimistic comments (2026-12-15): the comment appears in the list the
// moment Send is tapped, before the server answers. On success the temp
// row is swapped for the server comment; on failure it is removed and
// the caller shows the error. No full refetch of every comment.

export function makeOptimisticComment(user: any, content: string, parentCommentId?: string) {
  return {
    id: `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    content,
    createdAt: new Date().toISOString(),
    parentCommentId: parentCommentId ?? null,
    pending: true,
    reactionCount: 0,
    myReaction: null,
    replies: [],
    author: {
      id: user?.id,
      username: user?.username,
      displayName: user?.displayName,
      profilePictureUrl: user?.profilePictureUrl ?? null,
      isVerified: !!user?.isVerified,
    },
  };
}

function mapTree(comments: any[], fn: (c: any) => any): any[] {
  return comments.map((c) => {
    const next = fn(c);
    if (next === null) return null;
    if (Array.isArray(next.replies) && next.replies.length) {
      return { ...next, replies: mapTree(next.replies, fn).filter(Boolean) };
    }
    return next;
  }).filter(Boolean);
}

export function insertOptimisticComment(comments: any[], temp: any): any[] {
  if (!temp.parentCommentId) return [temp, ...comments];
  let inserted = false;
  const next = mapTree(comments, (c) => {
    if (c.id === temp.parentCommentId) {
      inserted = true;
      return { ...c, replies: [...(c.replies || []), temp] };
    }
    return c;
  });
  // Parent not in the loaded tree (e.g. list was trimmed): show it at
  // top level rather than losing the user's comment from view.
  return inserted ? next : [temp, ...comments];
}

export function replaceOptimisticComment(comments: any[], tempId: string, serverComment: any): any[] {
  if (!serverComment) return removeOptimisticComment(comments, tempId);
  return mapTree(comments, (c) =>
    c.id === tempId ? { ...serverComment, replies: c.replies || [] } : c
  );
}

export function removeOptimisticComment(comments: any[], tempId: string): any[] {
  return mapTree(comments, (c) => (c.id === tempId ? null : c));
}
