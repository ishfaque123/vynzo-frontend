// Interest feedback box (owner order 2026-12-20): inside a stranger's
// post, below the media and above the like counts, Facebook-style.
// It must NOT appear on every post — only on every 20th stranger post
// in the feed, signed-in only. Friends, followed authors, own posts
// and reposts never get the box, and answering (or closing) it once
// means that post never asks again on this device.

export const INTEREST_BOX_EVERY = 20;
export const INTEREST_FEEDBACK_STORAGE_KEY = 'frianzo_post_interest_feedback';

type InterestPost = {
  id: string;
  content?: string | null;
  category?: string | null;
  friendStatus?: string | null;
  originalPost?: unknown;
  author?: { id?: string; username?: string } | null;
};

/** A stranger is someone the viewer neither follows nor is friends
 * with. 'follow_back' (they follow the viewer) still counts: the
 * viewer has not chosen to see more of them yet. */
export function isStrangerPost(post: InterestPost, currentUsername?: string | null): boolean {
  if (!post?.author?.id || post.originalPost) return false;
  if (currentUsername && post.author.username === currentUsername) return false;
  return post.friendStatus === 'none' || post.friendStatus === 'follow_back' || !post.friendStatus;
}

/** Ids of the posts that carry the box: every 20th stranger post in
 * feed order (the 20th, 40th, ... stranger), never friends/followed. */
export function pickInterestBoxPostIds(
  posts: InterestPost[],
  currentUsername?: string | null,
  every: number = INTEREST_BOX_EVERY,
): Set<string> {
  const picked = new Set<string>();
  if (!currentUsername || every < 1) return picked;
  let strangerCount = 0;
  for (const post of posts) {
    if (!isStrangerPost(post, currentUsername)) continue;
    strangerCount += 1;
    if (strangerCount % every === 0) picked.add(post.id);
  }
  return picked;
}

/** Topic of a post: its category when set, else its first hashtag.
 * This is what "more posts like this" means for ranking. */
export function postTopic(post: InterestPost): string | null {
  const category = post.category?.trim().toLowerCase();
  if (category) return category;
  const match = post.content?.match(/#([\p{L}\p{N}_]+)/u);
  return match ? match[1].toLowerCase() : null;
}

export type InterestFeedbackSignal = { type: string; value: string };

/** Signals sent to the existing personalization endpoint
 * (POST /api/users/me/not-interested, same one Reels use): the topic
 * AND the author, so Interested brings more of both and
 * Not interested brings less of both. Friends/followed authors are
 * never sent as a negative creator signal — the box only shows on
 * strangers, so this cannot demote a friend. */
export function interestFeedbackSignals(post: InterestPost, interested: boolean): InterestFeedbackSignal[] {
  const signals: InterestFeedbackSignal[] = [];
  const topic = postTopic(post);
  if (topic) signals.push({ type: interested ? 'interested_category' : 'category', value: topic });
  if (post.author?.id) {
    signals.push({ type: interested ? 'interested_creator' : 'creator', value: post.author.id });
  }
  return signals;
}

export function readAnsweredInterestPosts(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(INTEREST_FEEDBACK_STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

export function rememberInterestAnswer(postId: string, answer: 'interested' | 'not_interested' | 'dismissed') {
  try {
    const saved = readAnsweredInterestPosts();
    saved[postId] = answer;
    localStorage.setItem(INTEREST_FEEDBACK_STORAGE_KEY, JSON.stringify(saved));
  } catch {}
}

export function sendInterestFeedback(post: InterestPost, interested: boolean) {
  for (const signal of interestFeedbackSignals(post, interested)) {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/users/me/not-interested`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(signal),
    }).catch(() => {});
  }
}
