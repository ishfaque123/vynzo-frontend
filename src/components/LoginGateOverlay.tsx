'use client';

import { useCallback, useEffect, useState } from 'react';
import LoginRequiredCard from '@/components/LoginRequiredCard';
import { currentPageAsNext } from '@/lib/auth/requireLogin';

// Card-first guest gate (2026-11-29, owner correction): for Like,
// Comment-write and Share, a guest sees the EXISTING LoginRequiredCard
// first instead of an instant redirect to /login. The card's Login
// button carries ?next=<current page> (sanitised by buildLoginUrl /
// isSafeNext, the same helpers the redirect path uses), so an email-OTP
// sign-in still returns the guest to the same place. The overlay has
// since grown past those three actions: Reels Following (2026-12-01),
// Profile Follow / Message / Followers / Following lists (2026-12-01,
// public profile preview) all use it too. Post, Save, Report, Boost
// and the admin gate still keep the instant redirect via requireLogin.
// The overlay is dismissible (backdrop, close button, Escape): closing
// it leaves the guest exactly where they were, with no action applied.
// Card spec (owner, 2026-11-29 14:39): no icon in the card, one "Login"
// button at the bottom. The X here is the dismissal control (kept by
// the same spec), not a card icon.

const DEFAULT_TITLE = 'Login Required';
const DEFAULT_MESSAGE = 'Log in to continue on Frianzo.';

export const LOGIN_GATE_MESSAGES = {
  like: 'Log in to like posts and reels on Frianzo.',
  comment: 'Log in to write a comment on Frianzo.',
  share: 'Log in to share posts and reels on Frianzo.',
  following: 'Log in to see reels from creators you follow.',
  follow: 'Log in to follow this user on Frianzo.',
  message: 'Log in to send a message on Frianzo.',
  followersList: 'Log in to see followers on Frianzo.',
  followingList: 'Log in to see who this user follows on Frianzo.',
} as const;

export type LoginGateAction = keyof typeof LOGIN_GATE_MESSAGES;

export function LoginGateOverlay({
  open,
  onClose,
  message,
}: {
  open: boolean;
  onClose: () => void;
  message?: string;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Login Required"
    >
      <div
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <LoginRequiredCard next={currentPageAsNext()} title={DEFAULT_TITLE} message={message ?? DEFAULT_MESSAGE} variant="dialog" />
      </div>
    </div>
  );
}

/**
 * Card-first gate hook. Call showLoginGate('like' | 'comment' | 'share' |
 * 'following' | 'follow' | 'message' | 'followersList' | 'followingList')
 * instead of requireLogin() when a guest attempts one of those actions,
 * and render the returned `loginGate` element in the host component.
 * Returns true/false helpers are intentionally not provided:
 * the caller already knows the user is a guest (currentUser is null)
 * and returns early right after showing the card.
 */
export function useLoginGate() {
  const [gate, setGate] = useState<{ open: boolean; message: string }>({
    open: false,
    message: DEFAULT_MESSAGE,
  });

  const showLoginGate = useCallback((action?: LoginGateAction) => {
    setGate({ open: true, message: action ? LOGIN_GATE_MESSAGES[action] : DEFAULT_MESSAGE });
  }, []);

  const hideLoginGate = useCallback(() => {
    setGate((current) => ({ ...current, open: false }));
  }, []);

  const loginGate = <LoginGateOverlay open={gate.open} onClose={hideLoginGate} message={gate.message} />;

  return { showLoginGate, hideLoginGate, loginGateOpen: gate.open, loginGate };
}
