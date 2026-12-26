'use client';

import { useState, useEffect, useRef } from 'react';
import { sharePost } from '@/lib/api/postApi';
import { createShareLink, recordShare } from '@/lib/api/shareApi';
import { fetchConversations } from '@/lib/api/messageApi';
import { fetchFollowUsers } from '@/lib/api/userApi';
import { createStatus } from '@/lib/api/statusApi';
import { useAuth } from '@/lib/auth/useAuth';
import { useRequireLogin } from '@/lib/auth/requireLogin';
import Avatar from '@/components/Avatar';

function LinkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
    </svg>
  );
}
function RepostIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 014-4h14" />
      <polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 01-4 4H3" />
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

function GridTile({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} disabled={disabled} className="flex w-1/4 shrink-0 snap-start flex-col items-center gap-1.5 px-1 disabled:opacity-50">
      <span className="flex h-14 w-14 items-center justify-center rounded-full shadow-sm">{children}</span>
      <span className="max-w-[76px] text-center text-[11px] leading-tight text-slate-200">{label}</span>
    </button>
  );
}

function CircleTile({ bg, children }: { bg: string; children: React.ReactNode }) {
  return (
    <span className="flex h-14 w-14 items-center justify-center rounded-full text-white" style={{ backgroundColor: bg }}>
      {children}
    </span>
  );
}

function WhatsAppLogo() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <defs>
        <linearGradient id="wa-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#5BD066" />
          <stop offset="100%" stopColor="#27B43E" />
        </linearGradient>
      </defs>
      <circle cx="28" cy="28" r="28" fill="url(#wa-grad)" />
      <path fill="white" d="M28 14a13.9 13.9 0 00-11.9 21.1L14.5 42l7.1-1.9A13.9 13.9 0 1028 14zm0 25.2a11.2 11.2 0 01-5.9-1.7l-.4-.2-4.2 1.1 1.1-4.1-.3-.4A11.2 11.2 0 1128 39.2zm6.1-8.4c-.3-.2-2-1-2.3-1.1-.3-.1-.5-.2-.8.2s-1 1.1-1.2 1.3-.4.3-.8.1a9.2 9.2 0 01-2.7-1.7 10.1 10.1 0 01-1.9-2.3c-.2-.3 0-.5.1-.7l.5-.6.3-.5a.6.6 0 000-.6c-.1-.2-.8-1.9-1.1-2.6s-.6-.6-.8-.6h-.7a1.3 1.3 0 00-1 .5 4 4 0 00-1.2 3 6.9 6.9 0 001.5 3.7 15.9 15.9 0 006.1 5.4c.9.4 1.5.6 2.1.7a5 5 0 002.3.1 3.8 3.8 0 002.5-1.8 3 3 0 00.2-1.8c-.1-.1-.3-.2-.6-.4z" />
    </svg>
  );
}
function FacebookLogo() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <circle cx="28" cy="28" r="28" fill="#1877F2" />
      <path fill="white" d="M31.5 29.5h4l.6-4.6h-4.6v-3c0-1.3.4-2.2 2.3-2.2h2.4v-4a33 33 0 00-3.5-.2c-3.5 0-5.9 2.1-5.9 6v3.4h-4v4.6h4V42h4.7V29.5z" />
    </svg>
  );
}
function MessengerLogo() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <defs>
        <linearGradient id="msgr-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#00C6FF" />
          <stop offset="50%" stopColor="#0068FF" />
          <stop offset="100%" stopColor="#B620E0" />
        </linearGradient>
      </defs>
      <circle cx="28" cy="28" r="28" fill="url(#msgr-grad)" />
      <path fill="white" d="M28 15c-7.4 0-13 5.3-13 12.5 0 4.1 1.8 7.7 4.7 10.1v5l4.3-2.4c1.2.3 2.5.5 4 .5 7.4 0 13-5.3 13-12.5S35.4 15 28 15zm1.2 16.8l-3.3-3.5-6.4 3.5 7-7.4 3.4 3.5 6.3-3.5-7 7.4z" />
    </svg>
  );
}
function SmsLogo() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <circle cx="28" cy="28" r="28" fill="#34C759" />
      <path fill="white" d="M28 16c-7.2 0-13 5-13 11.2 0 3.5 1.9 6.7 5 8.8v5.3l5-3c1 .2 2 .3 3 .3 7.2 0 13-5 13-11.4S35.2 16 28 16z" />
      <circle cx="22" cy="27" r="2" fill="#34C759" />
      <circle cx="28" cy="27" r="2" fill="#34C759" />
      <circle cx="34" cy="27" r="2" fill="#34C759" />
    </svg>
  );
}

function TelegramLogo() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <circle cx="28" cy="28" r="28" fill="#229ED9" />
      <path fill="white" d="M42.5 16.5 16 26.7c-1 .4-1 1.7.1 2l6.7 2.1 2.6 8c.3.9 1.4 1.1 2.1.4l3.7-3.6 6.9 5.1c.8.6 2 .2 2.2-.8l4.2-21.2c.2-1.2-.9-2.1-2-1.7zM24.6 30l14.8-9.3c.3-.2.6.2.3.5l-12.6 11.4-.5 5.1-2-7.7z" />
    </svg>
  );
}
function ThreadsLogo() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <circle cx="28" cy="28" r="28" fill="#000000" />
      <text x="28" y="38" textAnchor="middle" fontSize="28" fontWeight="700" fill="white" fontFamily="sans-serif">@</text>
    </svg>
  );
}

function XLogo() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <circle cx="28" cy="28" r="28" fill="#000000" />
      <path fill="white" d="M38.6 17h3.1l-6.8 7.8 8 10.6h-6.3l-4.9-6.4-5.6 6.4H23l7.3-8.3-7.7-10.1h6.4l4.4 5.9 5.2-5.9zm-1.1 16.5h1.7L28.2 19h-1.9l11.2 14.5z" transform="translate(-1.5 1) scale(0.96)" />
    </svg>
  );
}
function RedditLogo() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <circle cx="28" cy="28" r="28" fill="#FF4500" />
      <circle cx="28" cy="31" r="10" fill="white" />
      <circle cx="24" cy="30" r="1.8" fill="#FF4500" />
      <circle cx="32" cy="30" r="1.8" fill="#FF4500" />
      <path d="M23.5 35c1.4 1.3 2.9 1.9 4.5 1.9s3.1-.6 4.5-1.9" stroke="#FF4500" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M28 21l2.5-5.5 5 1" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="36.5" cy="16.5" r="2.4" fill="white" />
    </svg>
  );
}
function LinkedInLogo() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <circle cx="28" cy="28" r="28" fill="#0A66C2" />
      <text x="28" y="37" textAnchor="middle" fontSize="22" fontWeight="700" fill="white" fontFamily="sans-serif">in</text>
    </svg>
  );
}
function EmailLogo() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <circle cx="28" cy="28" r="28" fill="#EA4335" />
      <rect x="15" y="20" width="26" height="17" rx="2.5" fill="white" />
      <path d="M16 22l12 9 12-9" stroke="#EA4335" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function VynzoLogo() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <circle cx="28" cy="28" r="28" fill="#0F172A" />
      <text x="28" y="36" textAnchor="middle" fontSize="24" fontWeight="700" fill="white" fontFamily="sans-serif">F</text>
    </svg>
  );
}

interface ShareModalProps {
  onClose: () => void;
  postId?: string;
  reelId?: string;
  profileUsername?: string;
  profileId?: string;
  // Permanent share code supplied with the feed data (generated once on first
  // share, reused forever). When present, no share-link API call is made.
  initialShareCode?: string | null;
}

const CLOSE_THRESHOLD_PX = 100;

export default function ShareModal({ postId, reelId, profileUsername, profileId, initialShareCode, onClose }: ShareModalProps) {
  const { user } = useAuth();
  const requireLogin = useRequireLogin();
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState('');
  const [shareCode, setShareCode] = useState<string | null>(initialShareCode ?? null);
  const [generating, setGenerating] = useState(!initialShareCode);
  const [dragY, setDragY] = useState(0);
  const [caption, setCaption] = useState('');
  const [friends, setFriends] = useState<{ id: string; username?: string; displayName?: string; profilePictureUrl?: string | null }[]>([]);
  const [storySharing, setStorySharing] = useState(false);
  const [appsPage, setAppsPage] = useState(0);
  const draggingRef = useRef(false);
  const startYRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // Friends row (FB-style): recent chats first, then people you follow.
  // Tapping a friend opens the existing send screen with the link ready.
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      const [conversationsResult, followingResult] = await Promise.all([
        fetchConversations().catch(() => null),
        fetchFollowUsers(user.id, 'following', 1, 12).catch(() => null),
      ]);
      if (cancelled) return;
      const merged: typeof friends = [];
      const seen = new Set<string>();
      const add = (u: any) => {
        if (!u?.id || u.id === user.id || seen.has(u.id)) return;
        seen.add(u.id);
        merged.push({ id: u.id, username: u.username, displayName: u.displayName, profilePictureUrl: u.profilePictureUrl });
      };
      if (conversationsResult?.success) {
        for (const conversation of conversationsResult.data || []) {
          if (conversation.isGroup === false) add(conversation.otherUser);
        }
      }
      if (followingResult?.success) {
        const data = followingResult.data;
        const list = Array.isArray(data) ? data : data?.users || data?.items || [];
        for (const item of list) add(item.user || item);
      }
      setFriends(merged.slice(0, 12));
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // All fallbacks are valid, working URLs (the old /s/reel-<id> fallback was a
  // dead link that 404'd, since /s/ only resolves real short codes).
  const fallbackUrl = profileUsername
    ? `${origin}/u/${profileUsername}`
    : reelId
    ? `${origin}/reels?id=${reelId}`
    : `${origin}/post/${postId}`;
  const url = shareCode ? `${origin}/s/${shareCode}` : fallbackUrl;

  useEffect(() => {
    // Code already supplied with the feed data — nothing to generate.
    if (initialShareCode) {
      setShareCode(initialShareCode);
      setGenerating(false);
      return;
    }
    let cancelled = false;
    const targetType = profileUsername ? 'profile' : reelId ? 'reel' : 'post';
    const targetId = profileUsername ? profileId : reelId || postId;
    if (!targetId) {
      setGenerating(false);
      return;
    }
    setGenerating(true);
    createShareLink(targetType, targetId)
      .then((result) => {
        if (cancelled) return;
        if (result.success) setShareCode(result.data.code);
        setGenerating(false);
      })
      .catch(() => {
        if (!cancelled) setGenerating(false);
      });
    return () => {
      cancelled = true;
    };
  }, [profileUsername, profileId, reelId, postId, initialShareCode]);

  function record(channel: string) {
    // External taps only — reposts are counted server-side via reposts and
    // must NOT also be recorded here (that would double-count them).
    if (postId) void recordShare('post', postId, channel);
    else if (reelId) void recordShare('reel', reelId, channel);
  }

  function copyLink() {
    navigator.clipboard.writeText(url);
    record('copy');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function openAndClose(target: string) {
    window.open(target, '_blank');
    onClose();
  }

  // WhatsApp message carries a short inviting line (plus the user's own
  // caption when typed), not a bare link — a bare link looks like spam
  // and gets ignored in chats and groups.
  function whatsAppText() {
    const kind = profileUsername ? 'profile' : reelId ? 'reel' : 'post';
    const line = caption.trim() || `See this ${kind} on Frianzo`;
    return `${line}\n${url}`;
  }

  function shareWhatsApp() {
    record('whatsapp');
    openAndClose(`https://wa.me/?text=${encodeURIComponent(whatsAppText())}`);
  }
  // WhatsApp/Facebook don't expose a public web link that posts directly
  // to Status/Stories â that's only possible from inside their own apps
  // via native SDKs. This opens the app (where installed) with the link
  // ready to share; the user still has to tap "Add to status" themselves.
  function shareWhatsAppStatus() {
    record('whatsapp_status');
    openAndClose(`whatsapp://send?text=${encodeURIComponent(whatsAppText())}`);
  }
  function shareFacebook() {
    record('facebook');
    openAndClose(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`);
  }
  function shareFacebookStatus() {
    record('facebook_story');
    openAndClose(`fb://story/camera?attachment_url=${encodeURIComponent(url)}`);
  }
  function shareMessenger() {
    record('messenger');
    openAndClose(`fb-messenger://share?link=${encodeURIComponent(url)}`);
  }
  function shareTelegram() {
    record('telegram');
    openAndClose(`https://t.me/share/url?url=${encodeURIComponent(url)}`);
  }
  function shareThreads() {
    record('threads');
    openAndClose(`https://www.threads.net/intent/post?text=${encodeURIComponent(url)}`);
  }

  function shareX() {
    openAndClose(`https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}`);
  }
  function shareReddit() {
    openAndClose(`https://www.reddit.com/submit?url=${encodeURIComponent(url)}`);
  }
  function shareLinkedIn() {
    openAndClose(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`);
  }
  function shareEmail() {
    openAndClose(`mailto:?body=${encodeURIComponent(url)}`);
  }
  async function shareMoreApps() {
    if (navigator.share) {
      try {
        await navigator.share({ url });
        onClose();
      } catch {
        // User cancelled the native sheet — keep this sheet open.
      }
    } else {
      copyLink();
    }
  }
  function shareSms() {
    record('sms');
    openAndClose(`sms:?body=${encodeURIComponent(url)}`);
  }
  function shareInternally() {
    // Share to chat needs an account; the destination page is gated
    // too, but redirect here so the tap never looks dead first.
    if (!requireLogin(user)) return;
    record('dm');
    onClose();
    window.location.href = `/messages/new?share=${encodeURIComponent(url)}`;
  }

  async function handleRepost() {
    if (!requireLogin(user)) return;
    if (!postId || sharing) return;
    setSharing(true);
    const result = await sharePost(postId, caption.trim());
    setSharing(false);
    if (result.success) {
      onClose();
      window.location.reload();
    } else {
      alert(result.error.message);
    }
  }

  async function shareToStory() {
    if (!requireLogin(user)) return;
    if (storySharing) return;
    setStorySharing(true);
    const text = caption.trim() ? `${caption.trim()}\n${url}` : url;
    const result = await createStatus({ textContent: text, visibility: 'everyone' });
    setStorySharing(false);
    if (result.success) {
      record('story');
      onClose();
    } else {
      alert(result.error?.message || 'Could not share to your story.');
    }
  }

  function shareToFriend(friendId: string) {
    if (!requireLogin(user)) return;
    record('dm');
    onClose();
    window.location.href = `/messages/new?text=${encodeURIComponent(url)}&to=${encodeURIComponent(friendId)}`;
  }

  function dragStart(clientY: number) {
    draggingRef.current = true;
    startYRef.current = clientY;
  }
  function dragMove(clientY: number) {
    if (!draggingRef.current) return;
    setDragY(Math.max(0, clientY - startYRef.current));
  }
  function dragEnd() {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragY((current) => {
      if (current > CLOSE_THRESHOLD_PX) onClose();
      return 0;
    });
  }

  function listTouchStart(e: React.TouchEvent) {
    startYRef.current = e.touches[0].clientY;
    draggingRef.current = false;
  }
  function listTouchMove(e: React.TouchEvent) {
    const currentY = e.touches[0].clientY;
    const delta = currentY - startYRef.current;
    const el = listRef.current;
    if (!draggingRef.current) {
      if (delta > 0 && el && el.scrollTop <= 0) {
        draggingRef.current = true;
      } else {
        return;
      }
    }
    e.preventDefault();
    setDragY(Math.max(0, delta));
  }
  function listTouchEnd() {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragY((current) => {
      if (current > CLOSE_THRESHOLD_PX) onClose();
      return 0;
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div
        className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-t-3xl bg-[#1c1e24] text-white"
        style={{ transform: `translateY(${dragY}px)`, transition: dragY === 0 ? 'transform 0.2s ease' : 'none' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex cursor-grab flex-col items-center pt-2.5 pb-1 active:cursor-grabbing"
          onTouchStart={(e) => dragStart(e.touches[0].clientY)}
          onTouchMove={(e) => dragMove(e.touches[0].clientY)}
          onTouchEnd={dragEnd}
          onMouseDown={(e) => dragStart(e.clientY)}
          onMouseMove={(e) => dragMove(e.clientY)}
          onMouseUp={dragEnd}
          onMouseLeave={dragEnd}
        >
          <span className="h-1 w-10 rounded-full bg-slate-500" />
        </div>

        <div
          ref={listRef}
          className="overflow-y-auto overscroll-contain px-4 pb-6"
          onTouchStart={listTouchStart}
          onTouchMove={listTouchMove}
          onTouchEnd={listTouchEnd}
        >
          {postId && user ? (
            <div className="mb-4 rounded-2xl bg-[#2a2d36] p-3.5">
              <div className="flex items-center gap-3">
                <Avatar url={user.profilePictureUrl} name={user.displayName || user.username} px={44} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{user.displayName || user.username}</p>
                  <div className="mt-1 flex gap-2">
                    <span className="rounded-md bg-[#3a3e4a] px-2.5 py-0.5 text-xs font-medium text-slate-200">Feed</span>
                    <span className="rounded-md bg-[#3a3e4a] px-2.5 py-0.5 text-xs font-medium text-slate-200">Public</span>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <input
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Say something..."
                  maxLength={500}
                  className="min-w-0 flex-1 border-none !bg-transparent p-0 text-[15px] text-white shadow-none outline-none placeholder:text-slate-400 focus:!bg-transparent focus:outline-none"
                />
                <button
                  onClick={handleRepost}
                  disabled={sharing}
                  className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {sharing ? 'Sharing…' : 'Share now'}
                </button>
              </div>
            </div>
          ) : (
            <p className="px-1 py-2 font-semibold">{profileUsername ? 'Share profile' : 'Share'}</p>
          )}

          {friends.length > 0 && (
            <div
              className="mb-4 flex snap-x snap-mandatory overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {friends.map((friend) => (
                <button key={friend.id} onClick={() => shareToFriend(friend.id)} className="flex w-1/4 shrink-0 snap-start flex-col items-center gap-1.5 px-1">
                  <Avatar url={friend.profilePictureUrl} name={friend.displayName || friend.username} px={56} />
                  <span className="w-full truncate text-center text-[11px] leading-tight text-slate-200">
                    {friend.displayName || friend.username}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div
            className="flex snap-x snap-mandatory overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            onScroll={(e) => {
              const el = e.currentTarget;
              if (el.clientWidth > 0) setAppsPage(Math.round(el.scrollLeft / el.clientWidth));
            }}
          >
            <GridTile label={storySharing ? 'Sharing…' : 'Your story'} onClick={shareToStory} disabled={storySharing || generating}>
              <CircleTile bg="#2a2d36"><span className="text-2xl font-light">+</span></CircleTile>
            </GridTile>
            <GridTile label="WhatsApp" onClick={shareWhatsApp} disabled={generating}><WhatsAppLogo /></GridTile>
            <GridTile label="WhatsApp Status" onClick={shareWhatsAppStatus} disabled={generating}><WhatsAppLogo /></GridTile>
            <GridTile label="Messenger" onClick={shareMessenger}><MessengerLogo /></GridTile>
            <GridTile label="Telegram" onClick={shareTelegram}><TelegramLogo /></GridTile>
            <GridTile label="Threads" onClick={shareThreads}><ThreadsLogo /></GridTile>
            <GridTile label={copied ? 'Copied!' : 'Copy link'} onClick={copyLink} disabled={generating}>
              <CircleTile bg="#2a2d36"><LinkIcon /></CircleTile>
            </GridTile>
            {postId ? (
              <GridTile label="Repost" onClick={handleRepost} disabled={sharing}>
                <CircleTile bg="#2a2d36"><RepostIcon /></CircleTile>
              </GridTile>
            ) : (
              <GridTile label="Frianzo DM" onClick={shareInternally}><VynzoLogo /></GridTile>
            )}
            <GridTile label="Facebook" onClick={shareFacebook}><FacebookLogo /></GridTile>
            <GridTile label="Facebook Story" onClick={shareFacebookStatus}><FacebookLogo /></GridTile>
            <GridTile label="X" onClick={shareX}><XLogo /></GridTile>
            <GridTile label="Reddit" onClick={shareReddit}><RedditLogo /></GridTile>
            <GridTile label="LinkedIn" onClick={shareLinkedIn}><LinkedInLogo /></GridTile>
            <GridTile label="Email" onClick={shareEmail}><EmailLogo /></GridTile>
            <GridTile label="Text message" onClick={shareSms}><SmsLogo /></GridTile>
            {postId && <GridTile label="Frianzo DM" onClick={shareInternally}><VynzoLogo /></GridTile>}
          </div>
          <div className="mt-2 flex justify-center gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3].map((page) => (
              <span key={page} className={`h-1.5 rounded-full transition-all ${appsPage === page ? 'w-4 bg-blue-500' : 'w-1.5 bg-slate-600'}`} />
            ))}
          </div>

          <button
            onClick={shareMoreApps}
            className="mt-3 w-full rounded-2xl bg-[#2a2d36] py-3.5 text-[15px] font-semibold text-white active:bg-[#343845]"
          >
            More apps
          </button>
        </div>
      </div>
    </div>
  );
}
