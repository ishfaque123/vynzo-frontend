// Comment Like/Dislike toggle math. 'dislike' is its own bucket; every
// other reaction (like/love/haha/wow/sad/angry) counts in the like bucket.
export type ReactionState = { myReaction: string | null; likeCount: number; dislikeCount: number };

export function nextReactionState(state: ReactionState, type: string): ReactionState {
  const prev = state.myReaction;
  let { likeCount, dislikeCount } = state;
  const dec = (t: string) => { if (t === 'dislike') dislikeCount = Math.max(0, dislikeCount - 1); else likeCount = Math.max(0, likeCount - 1); };
  const inc = (t: string) => { if (t === 'dislike') dislikeCount += 1; else likeCount += 1; };
  if (prev === type) { dec(type); return { myReaction: null, likeCount, dislikeCount }; }
  if (prev) dec(prev);
  inc(type);
  return { myReaction: type, likeCount, dislikeCount };
}
