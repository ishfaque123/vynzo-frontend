'use client';

import { Fragment, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useLoginGate } from '@/components/LoginGateOverlay';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/useAuth';
import { useRef } from 'react';
import { fetchUserProfile, fetchFollowCounts, fetchFollowStatus, toggleFollow, blockUser, unblockUser, updateAvatar, updateCover } from '@/lib/api/userApi';
import { fetchUserPosts } from '@/lib/api/postApi';
import { saveOfflineProfile, getOfflineProfile } from '@/lib/offline/feedCache';
import { fetchUserReels } from '@/lib/api/reelApi';
import { fetchHighlights, createHighlight, deleteHighlight } from '@/lib/api/highlightApi';
import { fetchStatusFeed } from '@/lib/api/statusApi';
import HighlightViewer from '@/components/HighlightViewer';
import { fetchComments, addComment } from '@/lib/api/commentApi';
import { createConversation } from '@/lib/api/messageApi';
import ShareModal from '@/components/ShareModal';
import FeedReelCard from '@/components/FeedReelCard';
import CommentsModal from '@/components/CommentsModal';
import PostCard from '@/components/PostCard';
import { AdsterraBanner } from '@/components/Adsterra';
import Avatar, { avatarThumbUrl } from '@/components/Avatar';
import Skeleton from '@/components/Skeleton';
import VerifiedBadge from '@/components/VerifiedBadge';
import Toast from '@/components/Toast';
import { useInFrianzoApp } from '@/lib/useInFrianzoApp';
import { AdsterraPopunderTrigger } from '@/components/AdsterraPopunderTrigger';
import { fetchCoinBalance } from '@/lib/api/strikeApi';
import { CoinIcon } from '@/components/CoinBalance';
import { useFollowStatus } from '@/contexts/FollowContext';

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

function ShareIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" />
      <line x1="8.3" y1="10.7" x2="15.7" y2="6.3" /><line x1="8.3" y1="13.3" x2="15.7" y2="17.7" />
    </svg>
  );
}
function MessageIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
    </svg>
  );
}
function MoreIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
    </svg>
  );
}

function HighlightCover({ highlight }: { highlight: any }) {
  // FB-style: a failed image must never show a broken-image icon.
  // Fall back to the highlight's current first item, then to the clean
  // placeholder (same as the existing no-cover state). The highlight
  // itself is never deleted or altered.
  const [failedCount, setFailedCount] = useState(0);
  const firstItemUrl = highlight.items?.find((i: any) => i?.mediaUrl)?.mediaUrl;
  const candidates = [highlight.coverUrl, firstItemUrl].filter(Boolean).filter((url, i, arr) => arr.indexOf(url) === i);
  const src = candidates[failedCount];
  return (
    <span className="h-16 w-16 overflow-hidden rounded-full border-2 border-slate-200 bg-slate-100">
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" onError={() => setFailedCount((n) => n + 1)} />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-lg text-slate-400">✦</span>
      )}
    </span>
  );
}

function GridThumb({ src, thumb }: { src: string; thumb?: string | null }) {
  // Photos tab: a loading cell must never be a blank white square.
  // Grey shimmer while the photo loads, then a quick fade-in.
  // A failed photo stays a plain grey cell — never a broken-image icon.
  // Blur-up (2026-11-11): the ~320px thumb IS the grid image (cells are
  // ~200px wide, so the thumb is already sharper than the display size) —
  // no full-size download needed. Old photos without a thumb, or a thumb
  // that 404s, fall back to the full photo once before giving up.
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [triedFull, setTriedFull] = useState(false);
  const displaySrc = thumb && !triedFull ? thumb : src;
  return (
    <span className={`relative block aspect-square w-full overflow-hidden bg-slate-200 ${!loaded && !failed ? 'animate-pulse' : ''}`}>
      {!failed && (
        <img src={displaySrc} alt="" loading="lazy" onLoad={() => setLoaded(true)} onError={() => {
          if (thumb && !triedFull && displaySrc === thumb) setTriedFull(true);
          else setFailed(true);
        }} className={`h-full w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`} />
      )}
    </span>
  );
}

function BlockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" /><line x1="4.9" y1="4.9" x2="19.1" y2="19.1" />
    </svg>
  );
}

// Cover image (profile-loading fixes, 2026-12-01): the cover used to be
// a CSS backgroundImage — it popped in with no fade and stayed grey
// forever on failure. A gated <img> fades in over the grey placeholder
// (same img.complete + 1.5s safety-timer logic as Avatar.tsx, so a
// cached cover can never stay hidden) and falls back to the default
// cover on a genuine failure.
function GatedCoverImage({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  useEffect(() => { setLoaded(false); setFailed(false); }, [src]);
  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (img.complete) {
      if (img.naturalWidth > 0) setLoaded(true);
      else setFailed(true);
      return;
    }
    const timer = setTimeout(() => {
      const el = imgRef.current;
      if (!el) return;
      if (el.complete && el.naturalWidth === 0) setFailed(true);
      else setLoaded(true);
    }, 1500);
    return () => clearTimeout(timer);
  }, [src]);
  if (failed) {
    return <img src="/images/default-cover.svg" alt="" draggable={false} className="h-32 w-full object-cover" />;
  }
  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      draggable={false}
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`h-32 w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}

// NAVIGATION MEMORY (2026-11-19): profiles already visited in this
// session paint instantly from this cache on return visits — no full
// skeleton, no refetch from zero. Entries older than 60s still paint
// instantly and revalidate quietly in the background. Bounded to the
// last 10 profiles. Changes made on the page itself (follow, avatar,
// cover) are written back by the sync effect inside the component, so
// the cache never serves a state the user has already changed.
const PROFILE_CACHE_FRESH_MS = 60_000;
type ProfileCacheEntry = {
  profile: any;
  counts: { followers: number; following: number };
  friendStatus: string;
  posts: any[];
  reels: any[];
  savedAt: number;
};
const profileCache = new Map<string, ProfileCacheEntry>();

// Read-only accessor for the navigation cache, used by the
// followers/following list page ([followType]/page.tsx) so it can start
// its list fetch in parallel with the profile fetch on a return visit
// instead of waiting for the profile round trip first. Only fresh
// entries count — a stale entry must never stand in for the profile.
export function getCachedProfile(username: string) {
  const entry = profileCache.get(username);
  if (!entry || Date.now() - entry.savedAt >= PROFILE_CACHE_FRESH_MS) return null;
  return entry;
}

function formatCount(n: number) {
  if (n < 10000) return n.toLocaleString('en-US');
  if (n < 1000000) { const k = Math.round(n / 100) / 10; return k >= 1000 ? '1M' : `${k % 1 === 0 ? k : k.toFixed(1)}k`; }
  if (n < 1000000000) { const m = Math.round(n / 100000) / 10; return m >= 1000 ? '1B' : `${m % 1 === 0 ? m : m.toFixed(1)}M`; }
  const b = Math.round(n / 100000000) / 10; return `${b % 1 === 0 ? b : b.toFixed(1)}B`;
}


// ---- Profile Intro helpers (2026-11-21) ----
const INTRO_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function formatBornDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getUTCDate()} ${INTRO_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function socialHref(platform: string, value: string): string {
  const v = value.trim();
  if (/^https?:\/\//i.test(v)) return v;
  const handle = v.replace(/^@/, '');
  if (platform === 'facebook') return `https://www.facebook.com/${handle}`;
  if (platform === 'instagram') return `https://www.instagram.com/${handle}`;
  if (platform === 'youtube') return `https://www.youtube.com/${v.startsWith('@') ? v : `@${handle}`}`;
  if (platform === 'tiktok') return `https://www.tiktok.com/@${handle}`;
  return v;
}

function linkLabel(value: string): string {
  return value.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

function websiteLabel(value: string): string {
  return value.trim().replace(/^https?:\/\//i, '').split('/')[0];
}

function shortSocialLabel(platform: string, value: string): string {
  const v = value.trim();
  if (!/^https?:\/\//i.test(v)) return v;
  const parts = v.replace(/\/$/, '').split('/').filter(Boolean);
  const last = parts[parts.length - 1] || '';
  if (!last || last.includes('.')) {
    if (platform === 'facebook') return 'Facebook';
    if (platform === 'instagram') return 'Instagram';
    if (platform === 'youtube') return 'YouTube';
    return 'TikTok';
  }
  return last;
}

function IntroIcon({ kind }: { kind: string }) {
  const common = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, className: 'shrink-0 text-slate-400' };
  switch (kind) {
    case 'category':
      return (<svg {...common}><rect x="3" y="7.5" width="18" height="12" rx="2" /><path d="M9 7.5V6a3 3 0 0 1 6 0v1.5" /><path d="M3 12.5h18" /></svg>);
    case 'home':
      return (<svg {...common}><path d="M4 11l8-7 8 7" /><path d="M6 9.5V20h12V9.5" /></svg>);
    case 'cake':
      return (<svg {...common}><path d="M4 21h16" /><path d="M5 21v-5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v5" /><path d="M8 14v-3" /><path d="M12 14v-3" /><path d="M16 14v-3" /><path d="M8 8h.01" /><path d="M12 8h.01" /><path d="M16 8h.01" /></svg>);
    case 'person':
      return (<svg {...common}><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1.2-3.2 3.8-4.5 7-4.5s5.8 1.3 7 4.5" /></svg>);
    case 'globe':
      return (<svg {...common}><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3c2.7 2.6 4 5.6 4 9s-1.3 6.4-4 9c-2.7-2.6-4-5.6-4-9s1.3-6.4 4-9z" /></svg>);
    case 'facebook':
      return (<svg {...common}><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M15.5 8.5H14A1.5 1.5 0 0 0 12.5 10v1.5h3l-.5 3h-2.5V20" /></svg>);
    case 'instagram':
      return (<svg {...common}><rect x="4" y="4" width="16" height="16" rx="4.5" /><circle cx="12" cy="12" r="3.5" /><circle cx="17" cy="7" r="0.8" fill="currentColor" stroke="none" /></svg>);
    case 'youtube':
      return (<svg {...common}><rect x="3" y="6" width="18" height="12" rx="3.5" /><path d="M10.5 9.8v4.4L14.5 12z" fill="currentColor" stroke="none" /></svg>);
    case 'music':
      return (<svg {...common}><path d="M10 18.5V6l10-2v11.5" /><circle cx="7" cy="18.5" r="3" /><circle cx="17" cy="15.5" r="3" /></svg>);
    case 'phone':
      return (<svg {...common}><path d="M5 4h4l1.5 4.5L8.2 10a12.5 12.5 0 0 0 5.8 5.8l1.5-2.3L20 15v4a1.5 1.5 0 0 1-1.6 1.5C10.2 20.2 3.8 13.8 3.5 5.6A1.5 1.5 0 0 1 5 4z" /></svg>);
    case 'mail':
      return (<svg {...common}><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3.5 7l8.5 6 8.5-6" /></svg>);
    default:
      return null;
  }
}

export default function ProfileClient({ initialProfile, initialPosts, initialReels, initialCounts }: {
  initialProfile?: any;
  initialPosts?: any[];
  initialReels?: any[];
  initialCounts?: { followers: number; following: number };
} = {}) {
  const params = useParams();
  const router = useRouter();
  const { showLoginGate, loginGate } = useLoginGate();
  const username = params.username as string;
  const { user: currentUser, verified: authVerified } = useAuth();
  // Public preview, client side (2026-12-01): guests render this
  // component and see the public profile. `verified` is only true after
  // /api/auth/me has answered in this session, so isGuest is never true
  // for a just-logged-in user whose auth check is still running — they
  // see the skeleton below, never a flash of a guest view. While auth
  // is unresolved and there is no cached user, authResolved is false
  // and the load effect below waits instead of fetching profile data.
  const isGuest = authVerified && !currentUser;
  const authResolved = !!currentUser || authVerified;
  // Boost (app-only): the My Boosts entry shows only inside the
  // frianzo-app WebView, on the user's OWN profile. The Coins Boost
  // is for ALL countries (owner Dec 5 00:10), so there is NO
  // Pakistan (PK) gate — the old isBoostCountryPk gate was removed
  // with the 1-hour Coins Boost.
  const inApp = useInFrianzoApp();
  const showBoostEntry = inApp;
  const cachedEntry = profileCache.get(username);
  // G26 (cached-profile paint): the cached profile/counts/posts/reels
  // below paint ONLY once auth has resolved (a cached user exists, or
  // /api/auth/me has answered) AND the viewer is logged in. Before
  // that, a guest — or a stale session that has not settled yet — must
  // never see a profile cached from an earlier logged-in session
  // paint, even for one frame: the navigation cache and the offline
  // copy can hold a private account's posts from when the viewer was
  // logged in, so guests never read them and never write guest data
  // back into them either. A logged-in user with a cached user paints
  // exactly as before.
  const canPaintCache = authResolved && !isGuest;
  const firstProfile = canPaintCache ? (cachedEntry?.profile ?? initialProfile ?? null) : null;
  const [profile, setProfile] = useState<any>(firstProfile);
  const [counts, setCounts] = useState(
    canPaintCache ? (cachedEntry?.counts ?? initialCounts ?? { followers: 0, following: 0 }) : { followers: 0, following: 0 },
  );
  // Strike Coins balance (owner order 2026-12-04): shown next to
  // the Name / Blue Tick on the OWN profile only (isMe) — other
  // people's Coins are private. null = still loading.
  const [coinBalance, setCoinBalance] = useState<number | null>(null);
  // Counts that never flash 0 (profile-loading fixes, 2026-12-01): true
  // once a real follower/following count has landed — from the cached
  // copy, the profile payload, or the quiet counts refresh. While false
  // the counts row shows skeleton blocks instead of "0".
  const [countsReady, setCountsReady] = useState(
    !!(canPaintCache && (cachedEntry?.counts ?? initialCounts)),
  );
  const [friendStatus, setFriendStatus] = useState<string>(
    canPaintCache ? (cachedEntry?.friendStatus || firstProfile?.friendStatus || 'none') : 'none',
  );
  // True only after the viewer's own posts/reels data has loaded. The
  // first paint carries no viewer state (no "my reaction", no real
  // follow status), so it must never be written back into the cache.
  const postsAuthedRef = useRef(false);
  const reelsAuthedRef = useRef(false);
  const liveDataRef = useRef(false);
  // Keep every Follow button for this profile's owner in step with the
  // header state. Post and reel cards read the shared follow status, so
  // syncing it here ends the "header says Friend, card says Follow" gap.
  const { setStatus: setSharedFollowStatus } = useFollowStatus(profile?.id || '', friendStatus);
  const lastSyncedFollowRef = useRef('');
  useEffect(() => {
    if (!profile?.id || profile.id === currentUser?.id) return;
    const key = `${profile.id}:${friendStatus}`;
    if (lastSyncedFollowRef.current === key) return;
    lastSyncedFollowRef.current = key;
    setSharedFollowStatus(friendStatus);
  });
  const [loading, setLoading] = useState(!firstProfile);
  const [profileError, setProfileError] = useState(false);
  // True when the API answers ACCOUNT_SUSPENDED (403): the account
  // exists but is suspended, so the profile shows a suspended state,
  // never the profile and never a login wall.
  const [profileSuspended, setProfileSuspended] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [posts, setPosts] = useState<any[]>(canPaintCache ? (cachedEntry?.posts ?? initialPosts ?? []) : []);
  // G26 companion: when the cache paint is held back (auth unresolved)
  // the lists start in their loading state too, so the tabs can never
  // flash an empty "No posts yet" before the fetch lands.
  const [postsLoading, setPostsLoading] = useState(!canPaintCache || (!cachedEntry && !initialPosts));
  const [reels, setReels] = useState<any[]>(canPaintCache ? (cachedEntry?.reels ?? initialReels ?? []) : []);
  const [reelsLoading, setReelsLoading] = useState(!canPaintCache || (!cachedEntry && !initialReels));
  const [activeTab, setActiveTab] = useState<'all' | 'reels' | 'photos'>('all');
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, any[]>>({});
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<{ postId: string; commentId: string; name: string } | null>(null);
  const [shareModalPost, setShareModalPost] = useState<string | null>(null);
  const [shareProfileOpen, setShareProfileOpen] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const [blockedByMe, setBlockedByMe] = useState(!!firstProfile?.blockedByMe);
  const [blockedByOther, setBlockedByOther] = useState(!!firstProfile?.blockedByOther);
  const [blockBusy, setBlockBusy] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [confirmUnfollow, setConfirmUnfollow] = useState(false);
  const [photoViewer, setPhotoViewer] = useState<{ url: string; alt: string; thumb?: string | null } | null>(null);
  // BLUR-UP (2026-11-30, Option 2): the full photo stays hidden until its
  // onLoad fires, so a baseline JPEG never reveals top-to-bottom. A blurred
  // placeholder shows meanwhile (the avatar thumb for profile photos, the
  // same photo blurred for cover photos); the sharp photo crossfades in.
  const [photoLoaded, setPhotoLoaded] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoThumbFailed, setPhotoThumbFailed] = useState(false);
  useEffect(() => { setPhotoLoaded(false); setPhotoFailed(false); setPhotoThumbFailed(false); }, [photoViewer]);
  const [followBusy, setFollowBusy] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [highlights, setHighlights] = useState<any[]>([]);
  // Highlights loading (profile-loading fixes, 2026-12-01): the row used
  // to pop in late with no placeholder at all. True while the highlights
  // fetch is in flight; cleared in both success and failure at the call
  // sites in the load effect below.
  const [highlightsLoading, setHighlightsLoading] = useState(true);
  const [introExpanded, setIntroExpanded] = useState(false);
  const [viewHighlight, setViewHighlight] = useState<any | null>(null);
  const [createHlOpen, setCreateHlOpen] = useState(false);
  const [myStatuses, setMyStatuses] = useState<any[]>([]);
  const [hlSelected, setHlSelected] = useState<string[]>([]);
  const [hlTitle, setHlTitle] = useState('');
  const [hlSaving, setHlSaving] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  // Full-screen photo viewer: close on Escape and lock page scroll while open.
  useEffect(() => {
    if (!photoViewer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPhotoViewer(null); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [photoViewer]);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setToast({ message: 'Photo is too large. Maximum size is 5MB.', type: 'error' });
      return;
    }
    setUploadingAvatar(true);
    const result = await updateAvatar(file);
    setUploadingAvatar(false);
    if (result.success) setProfile((prev: any) => ({ ...prev, profilePictureUrl: result.data.user.profilePictureUrl }));
    else setToast({ message: result.error?.message || 'Could not update photo.', type: 'error' });
  }

  async function handleCoverChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setToast({ message: 'Cover photo is too large. Maximum size is 5MB.', type: 'error' });
      return;
    }
    setUploadingCover(true);
    const result = await updateCover(file);
    setUploadingCover(false);
    if (result.success) setProfile((prev: any) => ({ ...prev, coverPhotoUrl: result.data.user.coverPhotoUrl }));
    else setToast({ message: result.error?.message || 'Could not update cover photo.', type: 'error' });
  }

  // Strike Coins balance (owner order 2026-12-04): shown next to
  // the Name / Blue Tick on the OWN profile only — other people's
  // Coins are private. It refreshes when a claim or a Coins Boost
  // happens anywhere in the app ('frianzo:coins-changed', see
  // strikeApi). Placed with the other data effects (before the early
  // returns below) so the hook order never changes.
  useEffect(() => {
    if (!authResolved || isGuest) return;
    if (!profile || currentUser?.username !== profile.username) return;
    function loadCoins() {
      fetchCoinBalance().then((res) => {
        if (res.success && res.data && typeof res.data.coinBalance === 'number') {
          setCoinBalance(res.data.coinBalance);
        }
      }).catch(() => {});
    }
    loadCoins();
    window.addEventListener('frianzo:coins-changed', loadCoins);
    return () => window.removeEventListener('frianzo:coins-changed', loadCoins);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authResolved, isGuest, profile?.username, currentUser?.username]);

  useEffect(() => {
    // Public preview (2026-12-01): guests fetch profile data too —
    // the API is optional-auth and returns only public data for them.
    // While auth is still resolving (no cached user yet) wait for it
    // instead of guessing — the render below shows the skeleton in
    // that window. The cache read below is skipped for guests:
    // canPaintCache is false for them, so `cached` is undefined and
    // no logged-in copy can paint.
    if (!authResolved) return;
    setHighlightsLoading(true);
    const cached = isGuest ? undefined : profileCache.get(username);
    if (retryKey === 0 && cached && Date.now() - cached.savedAt < PROFILE_CACHE_FRESH_MS) {
      // Fresh enough: skip the profile refetch. Posts and reels still
      // refresh quietly — they carry the viewer's own like/follow
      // state, which must never sit stale behind the cached paint.
      // Highlights are not cached; load those quietly too.
      // Return-visit paint (profile-loading fixes, 2026-12-01): the
      // state initializers paint the cached profile ONLY when auth had
      // already resolved at mount. On a soft navigation back, auth
      // resolves AFTER mount, so the initializers saw no profile and
      // the page would sit on the skeleton forever — this branch
      // returns early without ever setting the profile or clearing
      // loading. Paint the cached entry into state here when the
      // component does not already have one.
      if (!profile) {
        setProfile(cached.profile);
        if (cached.counts) { setCounts(cached.counts); setCountsReady(true); }
        setFriendStatus(cached.friendStatus || 'none');
        if (cached.posts?.length) { setPosts(cached.posts); setPostsLoading(false); }
        if (cached.reels?.length) { setReels(cached.reels); setReelsLoading(false); }
        setLoading(false);
      }
      fetchHighlights(username).then((result) => {
        if (result.success) setHighlights(result.data.highlights || []);
      }).catch(() => {}).finally(() => setHighlightsLoading(false));
      if ((cached.posts?.length ?? 0) === 0 && (cached.reels?.length ?? 0) === 0) setPostsLoading(true);
      fetchUserPosts(username).then((result) => {
        if (result.success) { postsAuthedRef.current = true; setPosts(result.data.posts); }
        setPostsLoading(false);
      }).catch(() => setPostsLoading(false));
      fetchUserReels(username).then((result) => {
        if (result.success) { reelsAuthedRef.current = true; setReels(result.data.reels); }
      }).catch(() => {});
      return;
    }
    let cancelled = false;

    // Cold start (full reload or first visit, nothing painted yet):
    // show the last saved copy of this profile instantly instead of
    // sitting on the full-page skeleton, and let the fetch below
    // refresh it silently — the same cache-first behaviour as the
    // Dashboard. Contact fields are stripped from the painted copy;
    // they refill from the live fetch only for a viewer who is
    // allowed to see them.
    // Guests never paint from the offline copy: it can hold a private
    // account's posts saved while the viewer was logged in.
    if (!firstProfile && !isGuest) {
      getOfflineProfile<any>(username).then((stored) => {
        if (cancelled || !stored) return;
        // New copies store the whole cache entry (profile + counts +
        // posts + reels); older copies stored the profile alone.
        const entry = stored.profile ? stored : { profile: stored, counts: null, posts: [], reels: [] };
        const cachedProfile = entry.profile;
        if (!cachedProfile) return;
        const safeProfile = cachedProfile.intro
          ? { ...cachedProfile, email: undefined, intro: { ...cachedProfile.intro, phone: undefined, email: undefined } }
          : { ...cachedProfile, email: undefined };
        setProfile((prev: any) => prev ?? safeProfile);
        // Paint the saved numbers too, so the stats never flash zeros.
        // Live results that already landed always win.
        if (!liveDataRef.current) {
          if (entry.counts) { setCounts(entry.counts); setCountsReady(true); }
          if (entry.friendStatus) setFriendStatus(entry.friendStatus);
        }
        if (entry.posts?.length && !postsAuthedRef.current) {
          setPosts((prev: any[]) => (prev.length ? prev : entry.posts));
          setPostsLoading(false);
        }
        if (entry.reels?.length && !reelsAuthedRef.current) {
          setReels((prev: any[]) => (prev.length ? prev : entry.reels));
          setReelsLoading(false);
        }
        setLoading(false);
      }).catch(() => {});
    }

    async function loadProfile() {
      if (!firstProfile) setLoading(true);
      setProfileError(false);
      setProfileSuspended(false);
      try {
        const result = await fetchUserProfile(username);
        if (cancelled) return;

        if (result.success) {
          liveDataRef.current = true;
          setProfile(result.data.user);
          // The profile payload now carries its own follow counts, so
          // the numbers land together with the name and photo; the
          // separate counts request below only refreshes them quietly.
          if (typeof result.data.user.followersCount === 'number' && typeof result.data.user.followingCount === 'number') {
            setCounts({ followers: result.data.user.followersCount, following: result.data.user.followingCount });
            setCountsReady(true);
          }
          setOfflineMode(false);
          setBlockedByMe(!!result.data.user.blockedByMe);
          setBlockedByOther(!!result.data.user.blockedByOther);
          fetchFollowCounts(result.data.user.id).then((c) => { if (c.success && !cancelled) { setCounts(c.data); setCountsReady(true); } });
          setFriendStatus(result.data.user.friendStatus || 'none');

        } else if (result.error?.code === 'USER_NOT_FOUND') {
          setProfile(null);
        } else if (result.error?.code === 'ACCOUNT_SUSPENDED') {
          // Suspended: a real state of its own — the profile is never
          // painted, and the render below shows "Account suspended."
          // with a way back, not a login wall and not a 404.
          setProfileSuspended(true);
          setProfile(null);
        } else {
          setProfileError(true);
        }
      } catch {
        if (cancelled) return;
        // Offline: show cached profile like Facebook does (contact
        // fields stripped, same as the cold-start paint above) — for
        // logged-in viewers only. A guest with no network gets the
        // "Could not load this profile. Try again." state instead of
        // a copy that may hold logged-in data.
        const stored = isGuest ? null : await getOfflineProfile<any>(username);
        const entry = stored?.profile ? stored : stored ? { profile: stored, counts: null } : null;
        if (entry?.profile) {
          const cached = entry.profile;
          const safeCached = cached.intro
            ? { ...cached, email: undefined, intro: { ...cached.intro, phone: undefined, email: undefined } }
            : { ...cached, email: undefined };
          setProfile(safeCached);
          if (entry.counts) setCounts(entry.counts);
          setOfflineMode(true);
        } else {
          setProfileError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProfile();

    fetchUserPosts(username).then((result) => {
      if (result.success) { postsAuthedRef.current = true; setPosts(result.data.posts); }
      if (!cancelled) setPostsLoading(false);
    }).catch(() => {
      if (!cancelled) setPostsLoading(false);
    });
    fetchUserReels(username).then((result) => {
      if (result.success) { reelsAuthedRef.current = true; setReels(result.data.reels); }
      if (!cancelled) setReelsLoading(false);
    }).catch(() => {
      if (!cancelled) setReelsLoading(false);
    });

    fetchHighlights(username).then((result) => {
      if (result.success && !cancelled) setHighlights(result.data.highlights || []);
    }).catch(() => {}).finally(() => { if (!cancelled) setHighlightsLoading(false); });

    return () => { cancelled = true; };
  }, [username, retryKey, authResolved, isGuest]);

  // Write the on-screen state back to the navigation cache, so the
  // next visit paints exactly this (follow state and counts included).
  useEffect(() => {
    // Guests never write into the navigation cache or the offline
    // copy: a guest view (public fields only, friendStatus 'none')
    // must never be painted back to a logged-in user, and the
    // fresh-cache branch does not refetch the profile.
    if (isGuest) return;
    if (!profile || profile.username?.toLowerCase() !== username.toLowerCase()) return;
    // Only cache posts/reels once the viewer's own data has loaded;
    // the first-paint lists carry no viewer state and must not be
    // restored later as if they were current.
    const entry = {
      profile, counts, friendStatus,
      posts: postsAuthedRef.current ? posts : [],
      reels: reelsAuthedRef.current ? reels : [],
      savedAt: Date.now(),
    };
    profileCache.set(username, entry);
    // Persist the same entry on the device, so a full reload or a cold
    // app start paints the complete profile — numbers included —
    // instantly instead of flashing zeros while the network catches up.
    saveOfflineProfile(username, entry).catch(() => {});
    if (profileCache.size > 10) {
      const oldest = profileCache.keys().next().value;
      if (oldest && oldest !== username) profileCache.delete(oldest);
    }
  }, [username, profile, counts, friendStatus, posts, reels]);

  async function handleFollow() {
    // Public preview (2026-12-01): a guest tapping Follow sees the
    // in-page Login Required card (same as Reels Like/Share), not a
    // redirect — closing it leaves them on the same profile.
    if (!currentUser) { showLoginGate('follow'); return; }
    if (!profile || followBusy) return;
    setFollowBusy(true);
    try {
      const result = await toggleFollow(profile.id);
      if (result.success) {
        if (result.data.following) {
          setFriendStatus((prev) => (prev === 'follow_back' ? 'friends' : 'following'));
        } else {
          setFriendStatus('none');
          setToast({ message: `Unfollowed @${profile.username}`, type: 'success' });
        }
        setCounts((prev) => ({ ...prev, followers: Math.max(0, prev.followers + (result.data.following ? 1 : -1)) }));
      } else {
        setToast({ message: result.error?.message || 'Could not update follow status.', type: 'error' });
      }
    } catch {
      setToast({ message: 'Could not update follow status. Please try again.', type: 'error' });
    } finally {
      setFollowBusy(false);
    }
  }

  function handleFollowClick() {
    if (followBusy) return;
    if (friendStatus === 'following' || friendStatus === 'friends') setConfirmUnfollow(true);
    else handleFollow();
  }

  async function copyProfileLink() {
    setMoreOpen(false);
    const url = `${window.location.origin}/u/${encodeURIComponent(profile.username)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setLinkCopied(true);
    setToast({ message: 'Profile link copied.', type: 'success' });
    setTimeout(() => setLinkCopied(false), 2000);
  }

  async function openCreateHighlight() {
    setCreateHlOpen(true);
    setHlSelected([]);
    setHlTitle('');
    try {
      const result = await fetchStatusFeed();
      if (result.success) {
        const myGroup = (result.data.feed || []).find((g: any) => g.userId === currentUser?.id);
        setMyStatuses(myGroup?.items || []);
      }
    } catch {}
  }

  async function handleCreateHighlight() {
    if (!hlTitle.trim() || hlSelected.length === 0 || hlSaving) return;
    setHlSaving(true);
    try {
      const result = await createHighlight(hlTitle.trim(), hlSelected);
      if (result.success) {
        setHighlights((prev) => [...prev, result.data.highlight]);
        setCreateHlOpen(false);
        setToast({ message: 'Highlight created.', type: 'success' });
      } else {
        setToast({ message: result.error?.message || 'Could not create highlight.', type: 'error' });
      }
    } catch {
      setToast({ message: 'Could not create highlight.', type: 'error' });
    } finally {
      setHlSaving(false);
    }
  }

  async function handleDeleteHighlight(id: string) {
    const result = await deleteHighlight(id);
    if (result.success) {
      setHighlights((prev) => prev.filter((h) => h.id !== id));
      setViewHighlight(null);
      setToast({ message: 'Highlight deleted.', type: 'success' });
    }
  }

  async function handleMessage() {
    if (!currentUser) { showLoginGate('message'); return; }
    if (!profile || messaging) return;
    setMessaging(true);
    try {
      const result = await createConversation(profile.id);
      if (result.success) {
        router.push(`/messages/${result.data.id}`);
      } else {
        setToast({ message: result.error?.message || 'Could not start conversation.', type: 'error' });
      }
    } catch {
      setToast({ message: 'Could not start conversation. Please try again.', type: 'error' });
    } finally {
      setMessaging(false);
    }
  }

  async function handleBlockToggle() {
    // A guest has no block relationship to change; the Follow gate
    // message covers it ("Log in to follow this user on Frianzo.").
    if (!currentUser) { showLoginGate('follow'); return; }
    if (!profile || blockBusy) return;
    setBlockBusy(true);
    setMoreOpen(false);
    try {
      if (blockedByMe) {
        const result = await unblockUser(profile.id);
        if (result.success) setBlockedByMe(false);
      } else {
        const result = await blockUser(profile.id);
        if (result.success) {
          setBlockedByMe(true);
          setFriendStatus('none');
        }
      }
    } catch {
      setToast({ message: 'Could not update block status. Please try again.', type: 'error' });
    } finally {
      setBlockBusy(false);
    }
  }

  function handleReactionChange(postId: string, reaction: string | null, count: number) {
    setPosts((prev) => prev.map((p) => {
      if (p.id !== postId) return p;
      const newCounts = { ...(p.reactionCounts || {}) };
      if (p.myReaction) {
        newCounts[p.myReaction] = Math.max(0, (newCounts[p.myReaction] || 0) - 1);
        if (newCounts[p.myReaction] === 0) delete newCounts[p.myReaction];
      }
      if (reaction) {
        newCounts[reaction] = (newCounts[reaction] || 0) + 1;
      }
      return { ...p, myReaction: reaction, likeCount: count, reactionCounts: newCounts };
    }));
  }
  function handlePostUpdated(postId: string, content: string, commentAudience: string, isPinned?: boolean) {
    setPosts((prev) => {
      const updated = prev.map((p) => (p.id === postId ? { ...p, content, commentAudience, ...(isPinned !== undefined ? { isPinned } : {}) } : p));
      // Keep pinned posts at the top
      return [...updated].sort((a, b) => Number(b.isPinned || false) - Number(a.isPinned || false) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    });
  }
  function handlePostDeleted(postId: string) {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  }
  async function loadComments(postId: string) {
    const result = await fetchComments(postId);
    if (result.success) setComments((prev) => ({ ...prev, [postId]: result.data.comments }));
  }
  async function handleToggleComments(postId: string) {
    setOpenComments(postId);
    if (!comments[postId]) await loadComments(postId);
  }
  async function handleAddComment(postId: string) {
    if (!currentUser) { showLoginGate('comment'); return; }
    if (!commentText.trim()) return;
    const result = await addComment(postId, commentText, replyTo?.postId === postId ? replyTo.commentId : undefined);
    if (result.success) {
      playSubmitSound();
      await loadComments(postId);
      setCommentText('');
      setReplyTo(null);
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, commentCount: (p.commentCount || 0) + 1 } : p)));
    } else {
      return result;
    }
  }

  // Public preview (2026-12-01): the guest branch that returned the
  // Login Required card is gone — guests fall through to the same
  // skeleton, then the public profile, as a logged-in visitor.

  // Layout-matching skeleton (profile-loading fixes, 2026-12-01): a
  // first-ever visit used to show one lone spinner on a blank page, then
  // the whole header popped in at once. The skeleton is shaped like the
  // final header — cover, avatar, name, bio, counts, button, highlights,
  // tabs — so the real content replaces it in place with no jump. The
  // small spinner survives only as the fallback inside tab content.
  if (loading) {
    return (
      <div className="mx-auto max-w-xl pb-6" role="status" aria-label="Loading profile">
        <div className="skeleton-shimmer h-32 w-full" />
        <div className="px-4">
          <div className="-mt-10 mb-2 flex items-end justify-between">
            <Skeleton className="h-20 w-20 shrink-0 rounded-full border-4 border-white" />
            <div className="flex gap-2 pb-1">
              <Skeleton className="h-9 w-9 rounded-full" />
              <Skeleton className="h-9 w-9 rounded-full" />
            </div>
          </div>
          <Skeleton className="h-6 w-44 max-w-[60%]" />
          <Skeleton className="mt-2 h-4 w-full max-w-sm" />
          <Skeleton className="mt-1.5 h-4 w-2/3 max-w-xs" />
          <div className="mt-4 flex border-y py-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                <Skeleton className="h-5 w-8" />
                <Skeleton className="h-3 w-12" />
              </div>
            ))}
          </div>
          <Skeleton className="mt-4 h-10 w-full rounded-lg" />
        </div>
        <div className="mt-4 flex gap-4 px-4 pb-1">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex w-16 shrink-0 flex-col items-center gap-1">
              <Skeleton className="h-16 w-16 rounded-full" />
              <Skeleton className="h-3 w-10" />
            </div>
          ))}
        </div>
        <div className="mt-4 flex border-y">
          {['Posts', 'Reels', 'Photos'].map((t) => (
            <div key={t} className="flex flex-1 justify-center py-2.5">
              <Skeleton className="h-4 w-12" />
            </div>
          ))}
        </div>
        <div className="flex justify-center py-6">
          <div className="h-7 w-7 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />
        </div>
      </div>
    );
  }
  if (profileError) {
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center">
        <p className="text-slate-500">Could not load this profile. Please try again.</p>
        <div className="flex items-center gap-2">
          <button onClick={() => setRetryKey((k) => k + 1)} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">
            Try again
          </button>
          {/* G27: a deleted user fails the same way as a network error,
              so "Try again" alone loops forever on a missing profile.
              The way back is always offered next to it. */}
          <Link href="/" className="rounded-lg border px-4 py-2 text-sm font-medium text-slate-700">
            Back to Feed
          </Link>
        </div>
      </div>
    );
  }
  // Suspended account (2026-12-01): the API answered ACCOUNT_SUSPENDED,
  // so the account is named as suspended — never a login wall, never a
  // 404. The button goes to the feed, not back to /login.
  if (profileSuspended) {
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center">
        <p className="text-slate-500">Account suspended.</p>
        <Link href="/" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">
          Back to Feed
        </Link>
      </div>
    );
  }
  // Deleted-user 404: a guest who opened /u/deleted_user, logged in and
  // landed here gets a clear way back instead of a dead end. The button
  // goes to the feed, not back to /login.
  if (!profile) {
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center">
        <p className="text-slate-500">User not found.</p>
        <Link href="/" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">
          Back to Feed
        </Link>
      </div>
    );
  }

  const isMe = profile ? currentUser?.username === profile.username : false;

  // Profile completion (own profile only): 7 details, each counts the same.
  const completionItems = [
    { key: 'photo', label: 'Add a profile photo', done: !!profile.profilePictureUrl },
    { key: 'cover', label: 'Add a cover photo', done: !!profile.coverPhotoUrl },
    { key: 'name', label: 'Add your name', done: !!profile.displayName?.trim() },
    { key: 'bio', label: 'Add your bio', done: !!profile.bio?.trim() },
    { key: 'city', label: 'Add your city', done: !!profile.city?.trim() },
    { key: 'country', label: 'Add your country', done: !!profile.country?.trim() },
    { key: 'website', label: 'Add your website', done: !!profile.website?.trim() },
  ];
  const completionDone = completionItems.filter((i) => i.done).length;
  const completionPct = Math.round((completionDone / completionItems.length) * 100);
  const nextCompletion = completionItems.find((i) => !i.done);
  const photoPosts = posts.filter((p) => p.imageUrl);
  const openPost = posts.find((p) => p.id === openComments);
  const isPrivateView = !!profile.isPrivate && !isMe && friendStatus !== 'following' && friendStatus !== 'friends';
  const isBlockedView = blockedByMe || blockedByOther;

  // Intro rows: only fields the server sent (locked fields never arrive for
  // other viewers) and only when they hold a value.
  const intro = (profile as any).intro ?? {};
  const introRows: { key: string; icon: string; content: React.ReactNode }[] = [];
  if (intro.category) {
    introRows.push({ key: 'category', icon: 'category', content: <span className="font-semibold text-slate-900">{intro.category}</span> });
  }
  if (intro.gender) {
    introRows.push({ key: 'gender', icon: 'person', content: <span className="text-slate-700">{intro.gender.charAt(0).toUpperCase() + intro.gender.slice(1)}</span> });
  }
  if (intro.city || intro.province) {
    introRows.push({
      key: 'location', icon: 'home',
      content: (<><span className="text-slate-500">Lives in </span><span className="font-semibold text-slate-900">{[intro.city, intro.province].filter(Boolean).join(', ')}</span></>),
    });
  }
  if (intro.dateOfBirth) {
    introRows.push({
      key: 'dateOfBirth', icon: 'cake',
      content: (<><span className="text-slate-500">Born </span><span className="font-semibold text-slate-900">{formatBornDate(intro.dateOfBirth)}</span></>),
    });
  }
  if (intro.website) {
    const href = /^https?:\/\//i.test(intro.website) ? intro.website : `https://${intro.website}`;
    introRows.push({ key: 'website', icon: 'globe', content: <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-600 no-underline">{websiteLabel(intro.website)}</a> });
  }
  for (const platform of ['facebook', 'instagram', 'youtube', 'tiktok'] as const) {
    const value = intro[platform];
    if (value) {
      introRows.push({
        key: platform, icon: platform === 'tiktok' ? 'music' : platform,
        content: <a href={socialHref(platform, value)} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-600 no-underline">{shortSocialLabel(platform, value)}</a>,
      });
    }
  }
  if (intro.phone) {
    introRows.push({ key: 'phone', icon: 'phone', content: <a href={`tel:${intro.phone}`} className="text-slate-700 no-underline">{intro.phone}</a> });
  }
  if (intro.email) {
    introRows.push({ key: 'email', icon: 'mail', content: <a href={`mailto:${intro.email}`} className="text-slate-700 no-underline">{intro.email}</a> });
  }

  return (
    <div className="mx-auto max-w-xl pb-6">
      {/* Popunder RE-ENABLED (owner order 2026-12-07): fires only on the
          viewer's OWN profile (isMe), website-only, once per user per
          day, first pointer interaction only — see
          AdsterraPopunderTrigger. Other users' profiles never fire. */}
      <AdsterraPopunderTrigger active={isMe} />
      {offlineMode && (
        <p className="mx-3 mt-2 rounded-lg bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-800" role="status">
          You&apos;re offline — showing a saved copy.
        </p>
      )}
      {isMe && completionPct < 100 && nextCompletion && (
        <Link href="/edit-profile" className="mx-3 mt-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 shadow-sm no-underline">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-sm font-extrabold text-white">F</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-bold text-slate-900">Complete your profile</span>
            <span className="block truncate text-xs text-slate-500">Your profile is {completionPct}% complete · Next: {nextCompletion.label}</span>
            <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-slate-200">
              <span className="block h-full rounded-full bg-blue-600" style={{ width: `${completionPct}%` }} />
            </span>
          </span>
          <span className="shrink-0 text-xs font-bold text-blue-600">Complete ›</span>
        </Link>
      )}
      <div className="relative">
        {profile.coverPhotoUrl ? (
          <button type="button" onClick={() => setPhotoViewer({ url: profile.coverPhotoUrl, alt: 'Cover photo' })} aria-label="View cover photo" className="block h-32 w-full cursor-pointer overflow-hidden bg-slate-200">
            <GatedCoverImage src={profile.coverPhotoUrl} alt="Cover photo" />
          </button>
        ) : (
          <div className="h-32 bg-cover bg-center bg-slate-200" style={{ backgroundImage: `url(/images/default-cover.svg)` }} />
        )}
        {isMe && (
          <>
            <input ref={coverInputRef} type="file" accept="image/*" className="hidden" onChange={handleCoverChange} />
            <button
              onClick={() => coverInputRef.current?.click()}
              disabled={uploadingCover}
              className="absolute bottom-2 right-2 rounded-full bg-black/50 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              {uploadingCover ? 'Uploading...' : 'Edit cover'}
            </button>
          </>
        )}
      </div>

      <div className="px-4">
        <div className="-mt-10 mb-2 flex items-end justify-between">
          <div className="relative h-20 w-20 flex-shrink-0">
            {profile.profilePictureUrl ? (
              <button type="button" onClick={() => setPhotoViewer({ url: profile.profilePictureUrl, alt: 'Profile photo', thumb: avatarThumbUrl(profile.profilePictureUrl) })} aria-label="View profile photo" className="block h-20 w-20 cursor-pointer overflow-hidden rounded-full border-4 border-white">
                <Avatar url={profile.profilePictureUrl} name={profile.displayName || profile.username} px={72} />
              </button>
            ) : (
              <div className="h-20 w-20 overflow-hidden rounded-full border-4 border-white bg-slate-200">
                <span className="flex h-full w-full items-center justify-center text-2xl font-semibold text-slate-600">{profile.displayName?.[0]?.toUpperCase() || '?'}</span>
              </div>
            )}
            {!isMe && profile.isOnline && (
              <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full border-2 border-white bg-emerald-500" aria-label="Online" />
            )}
            {isMe && (
              <>
                <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                <button
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  aria-label="Change profile photo"
                  className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-slate-900 text-white disabled:opacity-50"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
              </>
            )}
          </div>
          <div className="flex items-center">
            {!isMe && (
              <div className="relative">
                <button onClick={() => setMoreOpen(!moreOpen)} aria-label="More options" className="p-2 text-slate-600">
                  <MoreIcon />
                </button>
                {moreOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMoreOpen(false)} onTouchStart={() => setMoreOpen(false)} />
                    <div className="absolute right-0 top-full z-20 mt-1 w-44 rounded-lg border bg-white py-1 shadow-lg">
                    <button onClick={copyProfileLink} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" /></svg>
                      Copy link
                    </button>
                    <button disabled={blockBusy} onClick={() => { setMoreOpen(false); if (isGuest) { showLoginGate('follow'); return; } if (blockedByMe) handleBlockToggle(); else setConfirmBlock(true); }} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-red-600 hover:bg-slate-50 disabled:opacity-50">
                      <BlockIcon /> {blockedByMe ? 'Unblock' : 'Block'}
                    </button>
                    </div>
                  </>
                )}
              </div>
            )}
            {!isMe && !blockedByOther && (
              <button onClick={handleMessage} disabled={messaging || blockedByMe} aria-label="Message" className="p-2 text-slate-600 disabled:opacity-40">
                <MessageIcon />
              </button>
            )}
            <button onClick={() => setShareProfileOpen(true)} aria-label="Share profile" className="p-2 text-slate-600">
              <ShareIcon />
            </button>
            {isMe && (
              <button onClick={copyProfileLink} aria-label="Copy profile link" className="p-2 text-slate-600">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" /></svg>
              </button>
            )}
          </div>
        </div>

        <h1 className="flex items-center gap-1.5 text-xl font-semibold">{profile.displayName}{profile.isVerified && <VerifiedBadge size="lg" />}
          {/* Strike Coins (owner order Dec 5 00:21): the TOTAL Coins
              sit next to the Name — right next to (in front of) the
              Blue Tick when the user has one. Own profile only
              (other people's Coins are private); taps through to the
              Daily Strike page. This REPLACES the old 5th-stat
              placement — Coins show in ONE place on the Profile. */}
          {isMe && coinBalance !== null && (
            <Link href="/strike" aria-label="Your Coins — open Daily Strike" className="ml-1 flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-sm font-semibold text-amber-700 ring-1 ring-amber-200 no-underline">
              <CoinIcon size={15} />
              {formatCount(coinBalance)}
            </Link>
          )}
        </h1>
        {!isMe && profile.isOnline && (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-emerald-600">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Active now
          </p>
        )}
        {!isMe && profile.mutualCount > 0 && (
          <p className="mt-1 text-[13px] text-slate-400">
            Followed by{' '}
            {profile.mutualFollowers.slice(0, 2).map((m: any, i: number) => (
              <span key={i}>
                {i > 0 && ', '}
                <Link href={`/u/${encodeURIComponent(m.username)}`} className="text-slate-500 no-underline">
                  {m.displayName || `@${m.username}`}
                </Link>
              </span>
            ))}
            {profile.mutualCount > 2 && ` and ${profile.mutualCount - 2} other${profile.mutualCount - 2 > 1 ? 's' : ''}`}
          </p>
        )}
        {profile.bio && <p className="mt-2 text-slate-700">{profile.bio}</p>}

        <div className="mt-4 flex border-y py-3 text-sm">
          <span className="flex flex-1 flex-col items-center">
            {postsLoading && posts.length === 0 ? <Skeleton className="h-5 w-8" /> : <b>{posts.length}</b>}
            <span className="text-xs text-slate-500">Posts</span>
          </span>
          <span className="flex flex-1 flex-col items-center">
            {reelsLoading && reels.length === 0 ? <Skeleton className="h-5 w-8" /> : <b>{reels.length}</b>}
            <span className="text-xs text-slate-500">Reels</span>
          </span>
          <Link
            href={`/u/${encodeURIComponent(profile.username)}/followers`}
            // Public preview (2026-12-01): the count is visible to a
            // guest, but the list is login-gated — tapping it shows
            // the in-page card instead of navigating (the list page
            // itself stays guest-gated as a second defence).
            onClick={(e) => { if (isGuest) { e.preventDefault(); showLoginGate('followersList'); } }}
            className="flex flex-1 flex-col items-center no-underline transition-transform duration-150 active:scale-95 focus:outline-none"
          >
            {!countsReady ? <Skeleton className="h-5 w-10" /> : <b>{formatCount(counts.followers)}</b>}
            <span className="text-xs text-slate-500">Followers</span>
          </Link>
          <Link
            href={`/u/${encodeURIComponent(profile.username)}/following`}
            onClick={(e) => { if (isGuest) { e.preventDefault(); showLoginGate('followingList'); } }}
            className="flex flex-1 flex-col items-center no-underline transition-transform duration-150 active:scale-95 focus:outline-none"
          >
            {!countsReady ? <Skeleton className="h-5 w-10" /> : <b>{formatCount(counts.following)}</b>}
            <span className="text-xs text-slate-500">Following</span>
          </Link>
        </div>

        {isMe ? (
          <>
            <div className="mt-4 flex gap-2">
              <Link href="/edit-profile" className="flex-1 rounded-lg bg-slate-900 py-2 text-center text-sm font-semibold text-white">Edit Profile</Link>
              <Link href="/settings-menu/dashboard" className="flex-1 rounded-lg border py-2 text-center text-sm font-medium text-slate-700">Dashboard</Link>
            </div>
            {showBoostEntry && (
              <Link href="/boost/my" className="mt-2 flex items-center justify-center rounded-lg border border-blue-600 py-2 text-sm font-semibold text-blue-600">My Boosts</Link>
            )}
          </>
        ) : blockedByOther ? (
          <p className="mt-4 rounded-lg bg-slate-100 py-2.5 text-center text-sm text-slate-500">This user is unavailable.</p>
        ) : blockedByMe ? (
          <button onClick={handleBlockToggle} disabled={blockBusy} className="mt-4 w-full rounded-lg border py-2 font-medium text-slate-700 disabled:opacity-50">
            Unblock
          </button>
        ) : friendStatus === 'friends' ? (
          <button onClick={handleFollowClick} disabled={followBusy} className="mt-4 w-full rounded-lg bg-slate-100 py-2 font-medium text-slate-700 disabled:opacity-50">
            Friend
          </button>
        ) : (
          <button onClick={handleFollowClick} disabled={followBusy} className={`mt-4 w-full rounded-lg py-2 font-medium disabled:opacity-50 ${friendStatus === 'following' ? 'bg-slate-100 text-slate-700' : 'bg-slate-900 text-white'}`}>
            {friendStatus === 'following' ? 'Following' : friendStatus === 'follow_back' ? 'Follow Back' : 'Follow'}
          </button>
        )}
      </div>

      {/* Adsterra banner slot (300x250, placement 31872376) — fixed spot
          below the profile header/bio, above the tabbed posts views.
          Main profile view only; followers/following sub-pages have none.
          NOTE (owner order Oct 23, da90336): this spot previously used the
          Native unit because the 300x250 served fake prize-popup
          creatives here; reverted to 300x250 on the owner's Dec 3 23:59
          order to put Adsterra ads back. If fake creatives return, swap
          back to AdsterraNative. */}
      <div className="mt-4 flex justify-center px-4">
        <AdsterraBanner size="300x250" />
      </div>

      {!isBlockedView && (highlightsLoading || highlights.length > 0 || isMe) && (
        <div className="mt-4 flex gap-4 overflow-x-auto px-4 pb-1">
          {isMe && (
            <button onClick={openCreateHighlight} className="flex w-16 shrink-0 flex-col items-center gap-1">
              <span className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-slate-300 text-2xl text-slate-400">+</span>
              <span className="max-w-full truncate text-xs text-slate-600">New</span>
            </button>
          )}
          {highlightsLoading && highlights.length === 0 ? (
            Array.from({ length: 4 }).map((_, i) => (
              <span key={i} className="flex w-16 shrink-0 flex-col items-center gap-1">
                <Skeleton className="h-16 w-16 rounded-full" />
                <Skeleton className="h-3 w-10" />
              </span>
            ))
          ) : (
            highlights.map((h) => (
              <button key={h.id} onClick={() => setViewHighlight(h)} className="flex w-16 shrink-0 flex-col items-center gap-1">
                <HighlightCover highlight={h} />
                <span className="max-w-full truncate text-xs text-slate-600">{h.title}</span>
              </button>
            ))
          )}
        </div>
      )}

      {!isBlockedView && !isPrivateView && introRows.length > 0 && (
        <div className="mt-5 px-4">
          <div>
            <h2 className="text-[17px] font-bold text-slate-900">Personal Details</h2>
            <div className="mt-1">
              {(introExpanded ? introRows : introRows.slice(0, 4)).map((row) => (
                <div key={row.key} className="flex items-center gap-3 py-[11px] text-[15px]">
                  <IntroIcon kind={row.icon} />
                  <div className="min-w-0 break-words">{row.content}</div>
                </div>
              ))}
            </div>
            {introRows.length > 4 && (
              <button onClick={() => setIntroExpanded((v) => !v)} className="mt-1 flex items-center gap-1 text-sm font-semibold text-slate-600">
                {introExpanded ? 'See less' : 'See more'}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={introExpanded ? 'rotate-180' : ''}><path d="M6 9l6 6 6-6" /></svg>
              </button>
            )}
          </div>
        </div>
      )}

      {!isBlockedView && !isPrivateView && profile.createdAt && (
        <p className="mt-3 flex items-center gap-1.5 px-4 text-sm text-slate-500">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></svg>
          Joined {new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(profile.createdAt))}
        </p>
      )}

      {isBlockedView ? (
        <div className="mt-4 flex flex-col items-center gap-2 border-y px-6 py-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-slate-300 text-slate-500">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" /><line x1="4.9" y1="4.9" x2="19.1" y2="19.1" />
            </svg>
          </span>
          <p className="text-base font-semibold text-slate-900">{blockedByMe ? 'You blocked this user' : 'This user is unavailable'}</p>
          <p className="text-sm text-slate-500">{blockedByMe ? 'Unblock them to see their posts and videos.' : ''}</p>
        </div>
      ) : isPrivateView ? (
        <div className="mt-4 flex flex-col items-center gap-2 border-y px-6 py-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-slate-300 text-slate-500">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
          </span>
          <p className="text-base font-semibold text-slate-900">This account is private</p>
          <p className="text-sm text-slate-500">Follow to see their photos and videos.</p>
          {isGuest && (
            <button
              onClick={() => showLoginGate('follow')}
              className="mt-2 rounded-lg bg-slate-900 px-6 py-2 text-sm font-semibold text-white"
            >
              Login
            </button>
          )}
        </div>
      ) : (
      <div className="mt-4 flex border-y">
        {(['all', 'reels', 'photos'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2.5 text-center text-sm font-medium capitalize ${activeTab === tab ? 'border-b-2 border-slate-900 text-slate-900' : 'text-slate-500'}`}
          >
            {tab}
          </button>
        ))}
      </div>
      )}

      {!isBlockedView && !isPrivateView && (
      <div className="mt-2">
        {activeTab === 'reels' ? (
          reelsLoading ? (
            <div className="flex justify-center py-6" role="status" aria-label="Loading reels"><div className="h-7 w-7 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" /></div>
          ) : reels.length === 0 ? (
            <p className="px-4 py-8 text-center text-slate-500">No reels yet.</p>
          ) : (
            <div className="grid grid-cols-3 gap-1 px-1">
              {reels.map((r) => (
                <Link key={r.id} href={`/reels?id=${r.id}`} className="relative aspect-[9/16] w-full overflow-hidden bg-slate-200">
                  {r.thumbnailUrl ? (
                    <img src={r.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <video src={`${r.videoUrl}#t=0.1`} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                  )}
                  <svg className="absolute right-1.5 top-1.5 h-4 w-4 text-white drop-shadow" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                  <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-[11px] font-medium text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.8)]">
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
                    {formatCount(r.viewCount || 0)}
                  </span>
                </Link>
              ))}
            </div>
          )
        ) : activeTab === 'photos' ? (
          postsLoading ? (
            <div className="flex justify-center py-6" role="status" aria-label="Loading photos"><div className="h-7 w-7 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" /></div>
          ) : photoPosts.length === 0 ? (
            <p className="px-4 py-8 text-center text-slate-500">No photos yet.</p>
          ) : (
            <div className="grid grid-cols-3 gap-1 px-1">
              {photoPosts.map((p) => (<GridThumb key={p.id} src={p.imageUrl} thumb={p.imageThumbUrl} />))}
            </div>
          )
        ) : ((postsLoading || reelsLoading) && posts.length === 0 && reels.length === 0) ? (
          <div className="flex justify-center py-6" role="status" aria-label="Loading posts"><div className="h-7 w-7 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" /></div>
        ) : posts.length === 0 && reels.length === 0 ? (
          <p className="px-4 text-slate-500">No posts yet.</p>
        ) : (
          <div>
            {/* Thin banner at the very top of the All tab, directly
                under the tabs divider (owner-approved, 2026-10-23).
                The fixed-height wrapper reserves the slot so the layout
                never shifts whether the ad fills or not. */}
            <div className="mt-2 flex h-[50px] w-full items-center justify-center overflow-hidden">
              <AdsterraBanner size="320x50" />
            </div>
            {(() => {
              const entries = [...posts.map((p) => ({ kind: 'post' as const, item: p })), ...reels.map((r) => ({ kind: 'reel' as const, item: r }))]
                .sort((a, b) => Number(b.item.isPinned || false) - Number(a.item.isPinned || false) || new Date(b.item.createdAt).getTime() - new Date(a.item.createdAt).getTime());
              // Thin banner ads between posts (owner-approved pattern,
              // 2026-10-23): after post #1, #5 and #11, then every 6 posts
              // (17, 23, ...). Only actual posts advance the counter —
              // interleaved reels do not. The 320x50 unit is used at every
              // viewport width: the profile column is max-w-xl (576px), so
              // the 728x90 unit could never render at its full size here
              // and would clip — the owner requires ads to show at their
              // correct size, centered and fully contained. The wrapper is
              // full-width with overflow hidden so an ad can never push the
              // page sideways.
              let postsSeen = 0;
              return entries.map((entry) => {
                const isPost = entry.kind === 'post';
                if (isPost) postsSeen += 1;
                const showAd = isPost && (postsSeen === 1 || postsSeen === 5 || postsSeen === 11 || (postsSeen > 11 && (postsSeen - 11) % 6 === 0));
                return (
                  <Fragment key={isPost ? `post-${entry.item.id}` : `reel-${entry.item.id}`}>
                    {isPost ? (
                      <PostCard post={entry.item} currentUser={currentUser}
                        onReactionChange={handleReactionChange} onToggleComments={handleToggleComments} onShare={setShareModalPost}
                        onUpdated={handlePostUpdated} onDeleted={handlePostDeleted} />
                    ) : (
                      <div className="mx-4 mb-4"><FeedReelCard reel={entry.item} currentUser={currentUser} /></div>
                    )}
                    {showAd && (
                      <div className="my-4 flex w-full max-w-full justify-center overflow-hidden">
                        <AdsterraBanner size="320x50" />
                      </div>
                    )}
                  </Fragment>
                );
              });
            })()}
          </div>
        )}
      </div>
      )}

      {shareModalPost && <ShareModal postId={shareModalPost} initialShareCode={posts.find((p) => p.id === shareModalPost)?.shareCode ?? null} onClose={() => setShareModalPost(null)} />}
      {shareProfileOpen && <ShareModal profileUsername={profile.username} profileId={profile.id} onClose={() => setShareProfileOpen(false)} />}

      {confirmBlock && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 px-5" onClick={() => setConfirmBlock(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <p className="mb-1 text-base font-semibold text-slate-900">Block {profile.displayName || profile.username}?</p>
            <p className="mb-4 text-sm leading-6 text-slate-600">They won't be able to message you or see your posts.</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirmBlock(false)} className="flex-1 rounded-xl border px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
              <button type="button" onClick={() => { setConfirmBlock(false); handleBlockToggle(); }} className="flex-1 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white">Block</button>
            </div>
          </div>
        </div>
      )}

      {confirmUnfollow && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 px-5" onClick={() => setConfirmUnfollow(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <p className="mb-1 text-base font-semibold text-slate-900">Unfollow @{profile.username}?</p>
            <p className="mb-4 text-sm leading-6 text-slate-600">You won't see their posts in your feed anymore.</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirmUnfollow(false)} className="flex-1 rounded-xl border px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
              <button type="button" onClick={() => { setConfirmUnfollow(false); handleFollow(); }} className="flex-1 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white">Unfollow</button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {openPost && (
        <CommentsModal
          post={openPost} currentUser={currentUser} comments={comments[openPost.id]}
          commentText={commentText} setCommentText={setCommentText}
          replyTo={replyTo} setReplyTo={setReplyTo}
          onAddComment={handleAddComment} onCommentsChanged={loadComments}
          onClose={() => setOpenComments(null)}
        />
      )}

      {viewHighlight && (
        <HighlightViewer highlight={viewHighlight} onClose={() => setViewHighlight(null)} />
      )}
      {viewHighlight && isMe && (
        <button
          onClick={() => handleDeleteHighlight(viewHighlight.id)}
          className="fixed bottom-6 left-1/2 z-[80] -translate-x-1/2 rounded-full bg-red-600 px-5 py-2 text-sm font-semibold text-white shadow-lg"
        >
          Delete highlight
        </button>
      )}

      {createHlOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50" onClick={() => setCreateHlOpen(false)}>
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-3 text-base font-semibold text-slate-900">New Highlight</h3>
            <input
              value={hlTitle}
              onChange={(e) => setHlTitle(e.target.value)}
              maxLength={30}
              placeholder="Highlight title"
              className="mb-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
            />
            <p className="mb-2 text-sm font-medium text-slate-700">Select stories</p>
            {myStatuses.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No active stories. Post a story first.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {myStatuses.map((s: any) => (
                  <button
                    key={s.id}
                    onClick={() => setHlSelected((prev) => prev.includes(s.id) ? prev.filter((id) => id !== s.id) : [...prev, s.id])}
                    className={`relative aspect-[9/16] overflow-hidden rounded-lg bg-slate-100 ${hlSelected.includes(s.id) ? 'ring-2 ring-slate-900' : ''}`}
                  >
                    {s.mediaUrl ? (
                      s.mediaType?.startsWith('video') ? (
                        <video src={s.mediaUrl} poster={s.thumbnailUrl || undefined} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                      ) : (
                        <img src={s.mediaUrl} alt="" className="h-full w-full object-cover" />
                      )
                    ) : (
                      <span className="flex h-full w-full items-center justify-center p-2 text-xs text-slate-600" style={{ background: s.bgColor || '#eee' }}>{s.textContent}</span>
                    )}
                    {hlSelected.includes(s.id) && (
                      <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-xs text-white">✓</span>
                    )}
                  </button>
                ))}
              </div>
            )}
            <button
              onClick={handleCreateHighlight}
              disabled={hlSaving || !hlTitle.trim() || hlSelected.length === 0}
              className="mt-4 w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {hlSaving ? 'Creating...' : `Create (${hlSelected.length} selected)`}
            </button>
          </div>
        </div>
      )}
      {photoViewer && (
        <div
          className="fixed inset-0 h-[100dvh] w-[100vw] z-[100] flex items-center justify-center bg-black/90"
          role="dialog"
          aria-modal="true"
          aria-label={photoViewer.alt}
          onClick={() => setPhotoViewer(null)}
        >
          {photoFailed ? (
            <p className="text-sm text-white/80">Photo could not be loaded.</p>
          ) : (
            <div className="relative flex items-center justify-center">
              {!photoLoaded && (
                <img
                  src={photoViewer.thumb && !photoThumbFailed ? photoViewer.thumb : photoViewer.url}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="absolute inset-0 h-full w-full scale-105 object-contain blur-md"
                  onError={() => setPhotoThumbFailed(true)}
                />
              )}
              <img src={photoViewer.url} alt={photoViewer.alt} className={`max-h-[100dvh] max-w-[100vw] h-auto w-auto object-contain transition-opacity duration-300 ${photoLoaded ? 'opacity-100' : 'opacity-0'}`} onClick={(e) => e.stopPropagation()} onLoad={() => setPhotoLoaded(true)} onError={() => setPhotoFailed(true)} />
            </div>
          )}
          <button
            type="button"
            onClick={() => setPhotoViewer(null)}
            aria-label="Close"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      )}
      {loginGate}
    </div>
  );
}
