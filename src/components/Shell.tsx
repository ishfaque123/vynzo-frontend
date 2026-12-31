'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import { BellIcon } from '@/components/icons/UiIcons';
import { fetchUnreadCount } from '@/lib/api/notificationApi';
import { fetchConversations } from '@/lib/api/messageApi';
import { logoutRequest } from '@/lib/api/authApi';
import { fetchDashboard, fetchFollowCounts } from '@/lib/api/userApi';
import { buildLoginUrl } from '@/lib/auth/requireLogin';
import UsageTracker from '@/components/UsageTracker';
import PushRegistrar from '@/components/PushRegistrar';
import ReviewPrompter from '@/components/ReviewPrompter';
import WelcomeBackCard from '@/components/WelcomeBackCard';
import BlueTickExpiredPopup from '@/components/BlueTickExpiredPopup';
import SuspendedScreen from '@/components/SuspendedScreen';
import PostingBar from '@/components/PostingBar';
import ReelUploadBar from '@/components/ReelUploadBar';
import Avatar from '@/components/Avatar';
import ProfileSkeleton from '@/components/ProfileSkeleton';
import NewYear2027Logo from '@/components/NewYear2027Logo';

function HomeIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={active ? 'text-slate-900' : 'text-slate-400'}>
      <path d="M3 9.5L12 3l9 6.5V21a1 1 0 01-1 1h-5v-7H9v7H4a1 1 0 01-1-1V9.5z" />
    </svg>
  );
}

function SearchIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={active ? 'text-slate-900' : 'text-slate-400'}>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.35-4.35" />
    </svg>
  );
}

function ReelsIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={active ? 'text-slate-900' : 'text-slate-400'}>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M10 9l5 3-5 3V9z" fill="currentColor" />
    </svg>
  );
}

function ChatIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={active ? 'text-slate-900' : 'text-slate-400'}>
      <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
    </svg>
  );
}

function ProfileIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={active ? 'text-slate-900' : 'text-slate-400'}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="17" x2="20" y2="17" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.6" y1="13.5" x2="15.4" y2="17.5" />
      <line x1="15.4" y1="6.5" x2="8.6" y2="10.5" />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="6" y1="6" x2="18" y2="18" />
      <line x1="6" y1="18" x2="18" y2="6" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  );
}

function ActivityIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 15" />
    </svg>
  );
}

function DashboardIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  );
}

function FriendsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="12 2 15 9 22 9.5 17 14.5 18.5 22 12 18 5.5 22 7 14.5 2 9.5 9 9 12 2" />
    </svg>
  );
}


function IsaiIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
      <path d="M12 8l.9 2.1L15 11l-2.1.9L12 14l-.9-2.1L9 11l2.1-.9L12 8z" />
    </svg>
  );
}

function FlameIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  );
}

function PowerIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M18.36 6.64a9 9 0 11-12.73 0" />
      <line x1="12" y1="2" x2="12" y2="12" />
    </svg>
  );
}

function SavedIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
    </svg>
  );
}


function IssueIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
      <line x1="12" y1="8" x2="12" y2="13" />
      <line x1="12" y1="16.5" x2="12.01" y2="16.5" />
    </svg>
  );
}

const drawerLinks = [
  { label: 'Settings', href: '/settings-menu', Icon: SettingsIcon },
  { label: 'Saved posts', href: '/saved', Icon: SavedIcon },
  { label: 'Your Activity', href: '/settings-menu/activity', Icon: ActivityIcon },
  // Daily Strike (owner order 2026-12-04): the 7-day streak page.
  // It sits here in the main navigation (ChatGPT's recommendation:
  // Strike must be findable without opening Profile or Dashboard) and
  // the Coins pill in the header links to it too.
  { label: 'Daily Strike', href: '/strike', Icon: FlameIcon },
  { label: 'Professional Dashboard', href: '/settings-menu/dashboard', Icon: DashboardIcon },
  { label: 'Close Friends', href: '/settings-menu/close-friends', Icon: FriendsIcon },
  { label: 'ISAI Assistant', href: '/ai-assistant', Icon: IsaiIcon },
  { label: 'Report an Issue', href: '/report-issue', Icon: IssueIcon },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const currentPath = pathname ?? '';
  const router = useRouter();
  const { user, loading, isAuthenticated, offline, suspended } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Instant profile skeleton (2026-12-13 follow-up): a profile tap
  // used to sit on the old page / blank white until the route payload
  // arrived (metadata + server profile check on a slow API), because
  // the loading.tsx fallback only paints once the server starts
  // streaming. Swap the main area to the profile skeleton the moment
  // a profile link is tapped; the route change clears it.
  // Token, not a boolean (2026-12-13 blocker fix): each profile tap
  // gets a fresh id, so the 15s safety timer of an older tap can
  // never clear/reveal a newer navigation still in flight.
  const [pendingProfileId, setPendingProfileId] = useState(0);
  const pendingProfileSeq = useRef(0);
  const pendingProfile = pendingProfileId !== 0;
  const [sharing, setSharing] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    function onScroll() {
      const currentY = window.scrollY;
      setHeaderHidden(currentY > lastScrollY.current && currentY > 60);
      lastScrollY.current = currentY;
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || offline) return;
    function loadCount() {
      fetchUnreadCount().then((res) => {
        if (res.success) setUnreadCount(res.data.count);
      });
    }
    loadCount();
    const interval = setInterval(loadCount, 30000);
    return () => clearInterval(interval);
  }, [isAuthenticated, offline]);

  useEffect(() => {
    if (!isAuthenticated || offline) {
      setUnreadMessages(0);
      return;
    }
    function loadMessageCount() {
      fetchConversations().then((res) => {
        if (res.success && Array.isArray(res.data)) {
          const total = res.data.reduce(
            (sum: number, c: { unreadCount?: number }) => sum + (c.unreadCount || 0),
            0,
          );
          setUnreadMessages(total);
        }
      });
    }
    loadMessageCount();
    const interval = setInterval(loadMessageCount, 30000);
    return () => clearInterval(interval);
  }, [isAuthenticated, offline]);

  useEffect(() => {
    if (currentPath === '/notifications') setUnreadCount(0);
  }, [currentPath]);

  // Close the side drawer whenever the route changes.
  useEffect(() => {
    setDrawerOpen(false);
    setPendingProfileId(0);
  }, [currentPath]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      let url: URL;
      try { url = new URL(anchor.href); } catch { return; }
      if (url.origin !== window.location.origin) return;
      if (!/^\/u\/[^/]+$/.test(url.pathname)) {
        // A newer plain navigation supersedes a pending profile
        // skeleton — invalidate its token so nothing stale reveals.
        if (url.pathname !== window.location.pathname) setPendingProfileId(0);
        return;
      }
      if (url.pathname === window.location.pathname) return;
      pendingProfileSeq.current += 1;
      setPendingProfileId(pendingProfileSeq.current);
      window.scrollTo(0, 0);
    }
    function onPopState() { setPendingProfileId(0); }
    // A page handler can still cancel this same click after the
    // capture listener armed the skeleton (Notifications long-press
    // / swipe-delete calls preventDefault on the profile link).
    // It signals the cancellation synchronously during the click
    // dispatch, so clearing here wins over the armed token before
    // paint and the skeleton never strands for the 15s safety timer.
    function onProfileNavigationCancelled() { setPendingProfileId(0); }
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPopState);
    window.addEventListener('frianzo:profile-navigation-cancelled', onProfileNavigationCancelled);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('frianzo:profile-navigation-cancelled', onProfileNavigationCancelled);
    };
  }, []);

  // Safety: never strand the skeleton if navigation is cancelled.
  useEffect(() => {
    if (!pendingProfileId) return;
    const id = pendingProfileId;
    const timer = setTimeout(() => {
      // Only the tap that armed this timer may be cleared by it.
      setPendingProfileId((current) => (current === id ? 0 : current));
    }, 15000);
    return () => clearTimeout(timer);
  }, [pendingProfileId]);

  // Lock body scroll and allow Escape to close while the drawer is open.
  useEffect(() => {
    if (!drawerOpen) return;
    document.body.style.overflow = 'hidden';
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setDrawerOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  // Tapping Home while already on / does nothing on its own (same route,
  // no remount). Tell the home feed to refetch instead; on any other page
  // the link navigates normally.
  function handleHomeTap() {
    if (currentPath === '/') {
      window.dispatchEvent(new CustomEvent('frianzo:refresh-feed'));
    }
  }

  async function handleDrawerShare() {
    if (sharing) return;
    setSharing(true);
    try {
      const [dashRes, followRes] = await Promise.all([
        fetchDashboard(),
        user?.id ? fetchFollowCounts(user.id) : Promise.resolve(null),
      ]);
      const referralLink = dashRes?.success ? dashRes.data?.monetization?.referralLink : null;
      const followers = followRes?.success ? (followRes.data?.followers ?? followRes.data?.followerCount ?? 0) : 0;
      const link = referralLink || 'https://play.google.com/store/apps/details?id=com.frianzo.app';
      const message =
        `You need to try *Frianzo*!\n\n` +
        `It's like Facebook + Instagram + TikTok in one app \u2014 share posts, videos, go viral & connect with people worldwide \u{1F30D}\n\n` +
        `\u{1F525} I've already got *${Number(followers).toLocaleString()} followers* \u2014 come join the wave!\n\n` +
        `\u26A1 New users can hit *10K followers in just one week!*\n\n` +
        `\u{1F4F2} Download free: ${link}`;
      setDrawerOpen(false);
      window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
    } catch {
      // Silent fail — user can retry from the drawer.
    } finally {
      setSharing(false);
    }
  }

  async function handleDrawerLogout() {
    const result = await logoutRequest();
    if (result?.success) {
      // Persist the cleared session in the Android WebView immediately,
      // then hard-navigate for a clean slate (permanent fix for the
      // broken-session issue after rapid account switching + logout).
      // Destination is the guest FEED (2026-11-29, owner spec) — never
      // /login: after logout the user lands on the open feed and can
      // browse as a guest, tapping Log in only when they choose to.
      (window as any).FrianzoNative?.flushCookies?.();
      setDrawerOpen(false);
      window.location.href = '/';
    }
  }

  const isChatThread = /^\/messages\/[^/]+$/.test(pathname) && pathname !== '/messages/new';
  // Final5 (owner 2026-11-26): the Followers/Following list pages are
  // chrome-free — no Frianzo logo bar, no nav icons row. The list page
  // has its own top row (back arrow + full name + search icon). Scoped
  // to these two routes only; every other page keeps its header/nav.
  const isFollowList = /^\/u\/[^/]+\/(followers|following)$/.test(currentPath);
  const hideChrome = currentPath.startsWith('/admin') || currentPath === '/login' || currentPath === '/profile-setup' || currentPath === '/compose' || currentPath === '/reels/new' || currentPath === '/reels/camera' || currentPath === '/settings-menu/dashboard' || currentPath.startsWith('/s/') || isChatThread || isFollowList;
  const isReels = currentPath === '/reels';
  const isMessagesList = currentPath === '/messages' || currentPath === '/messages/new';
  const hideHeader = hideChrome || isReels || isMessagesList;

  // Guest chrome (2026-11-29, phase 1; Profile tab removed 2026-12-01):
  // logged-out visitors used to get no header, no bottom nav and NO
  // login button at all. Guests now get a header with a visible Log in
  // / Sign up button and a bottom nav (Home / Reels / Search only — the
  // Profile tab is hidden for guests, owner order 2026-12-01, because a
  // guest has no profile and the tab only showed a login wall; guests
  // reach login from the header button). Messages and Notifications
  // badges are not rendered for guests — they have no messages or
  // notifications. Chrome-free routes (login, compose, share links,
  // chat threads, follow lists) stay bare.
  // Auth-loading chrome (2026-12-01): while the session is still being
  // restored, `user` is null so `isAuthenticated` is false — showing
  // the guest header here would flash the Login button at a logged-in
  // user for a few seconds (worse on slow internet). Until auth
  // settles, show a neutral header with only the Frianzo logo — no
  // Login button, no bottom nav. Same header height/padding as the
  // guest header, so nothing shifts when it swaps. `loading` always
  // resolves (fetchMe .finally() sets it false), so this can never
  // stick. The guest header renders only once loading is done.
  if (loading) {
    if (hideChrome) {
      return <>{children}</>;
    }
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <header className="sticky top-0 z-10 flex shrink-0 bg-white px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] shadow-sm">
          <div className="mx-auto flex w-full max-w-xl md:max-w-5xl items-center justify-between">
            <Link href="/" onClick={handleHomeTap} aria-label="Frianzo home"><NewYear2027Logo /></Link>
          </div>
        </header>

        <main className={isReels ? 'relative min-h-0 flex-1' : 'flex-1 pb-[max(4rem,var(--socialbar-height,0px))]'}>{/* Stable wrapper (blocker fix): children always sit in the same tree position, display:contents normally, hidden while pending — toggling never remounts the feed. */}<div className={pendingProfile ? 'hidden' : 'contents'}>{children}</div>{pendingProfile ? <ProfileSkeleton /> : null}</main>
      </div>
    );
  }

  // Suspended account (2026-12-01): fetchMe answered 403
  // ACCOUNT_SUSPENDED for the signed-in session. The whole app — every
  // route, including chrome-free ones — is replaced by the full-screen
  // SuspendedScreen: no feed, no header, no bottom nav, no drawer.
  // This runs before the guest branch below: a suspended user is NOT a
  // guest, so they must never see the guest header or Login button.
  if (!loading && suspended) {
    return <SuspendedScreen />;
  }

  // The `!loading` guard is belt-and-braces: the loading branch above
  // already returns early, so this only runs for a CONFIRMED guest.
  if (!loading && !isAuthenticated) {
    if (hideChrome) {
      return <>{children}</>;
    }
    const guestLoginHref = buildLoginUrl(currentPath || '/');
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <header className="sticky top-0 z-10 flex shrink-0 bg-white px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] shadow-sm">
          <div className="mx-auto flex w-full max-w-xl md:max-w-5xl items-center justify-between">
            <Link href="/" onClick={handleHomeTap} aria-label="Frianzo home"><NewYear2027Logo /></Link>
            <Link href={guestLoginHref} className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
              Login
            </Link>
          </div>
        </header>

        <main className={isReels ? 'relative min-h-0 flex-1' : 'flex-1 pb-[max(4rem,var(--socialbar-height,0px))]'}>{/* Stable wrapper (blocker fix): children always sit in the same tree position, display:contents normally, hidden while pending — toggling never remounts the feed. */}<div className={pendingProfile ? 'hidden' : 'contents'}>{children}</div>{pendingProfile ? <ProfileSkeleton /> : null}</main>

        <nav className="fixed bottom-0 left-0 right-0 z-10 border-t bg-white" aria-label="Guest navigation">
          <div className="mx-auto flex max-w-xl md:max-w-5xl items-center justify-around py-2">
            <Link href="/" onClick={handleHomeTap} aria-label="Home" className="p-2"><HomeIcon active={currentPath === '/'} /></Link>
            <Link href="/reels" aria-label="Reels" className="p-2"><ReelsIcon active={currentPath === '/reels'} /></Link>
            <Link href="/search" aria-label="Search" className="p-2"><SearchIcon active={currentPath === '/search'} /></Link>
            {/* Profile tab REMOVED for guests (owner order 2026-12-01):
                a guest has no profile, so the tab was a dead end that
                only showed a login wall. Guests reach login from the
                header "Login" button. /profile itself still renders
                the Login Required screen for a direct visit. */}
          </div>
        </nav>
      </div>
    );
  }

  const profileHref = user?.username ? `/u/${encodeURIComponent(user.username)}` : '/settings';
  const isInSettingsMenu = currentPath.startsWith('/settings-menu');

  return (
    <div className={`flex flex-col bg-slate-50 ${isReels ? 'fixed inset-0 overflow-hidden' : 'min-h-screen'}`}>
      <UsageTracker />
      <PushRegistrar />
      <ReviewPrompter />
      {user?.id ? <WelcomeBackCard userId={user.id} /> : null}
      {user?.id ? <BlueTickExpiredPopup userId={user.id} /> : null}
      {!hideHeader && <header className={`sticky top-0 z-10 flex shrink-0 bg-white px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] transition-transform duration-300 ${headerHidden ? '-translate-y-full' : 'translate-y-0'}`}>
        <div className="mx-auto flex w-full max-w-xl md:max-w-5xl items-center justify-between">
        <div className="flex items-center gap-1">
          {isInSettingsMenu ? (
            <button onClick={() => router.back()} aria-label="Back" className="-ml-1 p-3 text-slate-900 [touch-action:manipulation]">
              <ArrowLeftIcon />
            </button>
          ) : (
            <button onClick={() => setDrawerOpen(true)} aria-label="Menu" className="-ml-1 p-3 text-slate-900 [touch-action:manipulation]">
              <MenuIcon />
            </button>
          )}
          <Link href="/" onClick={handleHomeTap} aria-label="Frianzo home"><NewYear2027Logo /></Link>
        </div>

        <div className="flex items-center gap-1">
          {!isInSettingsMenu && (
            <>
              <Link href="/search" aria-label="Search" className="p-2">
                <SearchIcon active={currentPath === '/search'} />
              </Link>
              <Link href="/messages" aria-label="Messages" className="relative p-2">
                <ChatIcon active={currentPath === '/messages'} />
                {unreadMessages > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-none text-white">
                    {unreadMessages > 9 ? '9+' : unreadMessages}
                  </span>
                )}
              </Link>
            </>
          )}
        </div>
        </div>
      </header>}

      {!hideChrome && <nav className="sticky top-0 z-10 shrink-0 border-t border-b bg-white">
        <div className="mx-auto flex max-w-xl md:max-w-5xl items-center justify-around py-2">
          <Link href="/" onClick={handleHomeTap} aria-label="Home" className="p-2"><HomeIcon active={currentPath === '/'} /></Link>
          <Link href="/reels" aria-label="Videos" className="p-2"><ReelsIcon active={currentPath === '/reels'} /></Link>
          <Link href="/notifications" aria-label="Notifications" className="relative p-2">
            <BellIcon size={24} className={currentPath === '/notifications' ? 'text-slate-900' : 'text-slate-400'} />
            {unreadCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-none text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </Link>
          <Link href={profileHref} aria-label="Profile" className="p-2"><ProfileIcon active={currentPath === profileHref} /></Link>
        </div>
      </nav>}

      <main className={isReels ? 'relative min-h-0 flex-1' : 'flex-1 pb-[var(--socialbar-height,0px)]'}>{/* Stable wrapper (blocker fix): children always sit in the same tree position, display:contents normally, hidden while pending — toggling never remounts the feed. */}<div className={pendingProfile ? 'hidden' : 'contents'}>{children}</div>{pendingProfile ? <ProfileSkeleton /> : null}</main>

      {/* Background post upload progress. On the Feed ('/') the bar
          renders inline below the stories (Facebook style, in
          HomeClient); everywhere else this bottom bar keeps it
          visible. Only one placement mounts at a time. */}
      {currentPath !== '/' && <PostingBar />}
      <ReelUploadBar />

      {/* Professional side-drawer menu (replaces the old full-page hamburger menu) */}
      <div className={`fixed inset-0 z-40 ${drawerOpen ? 'visible' : 'invisible pointer-events-none [transition:visibility_0s_linear_300ms]'}`} aria-hidden={!drawerOpen}>
        <div
          onClick={() => setDrawerOpen(false)}
          className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${drawerOpen ? 'opacity-100' : 'opacity-0'}`}
        />
        <aside
          role="dialog"
          aria-label="Main menu"
          className={`absolute left-0 top-0 flex h-full w-[300px] max-w-[85vw] flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${drawerOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          <div className="flex items-center justify-between border-b px-4 py-3">
            <span className="text-xl font-bold tracking-tight text-blue-600">Frianzo</span>
            <button onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="p-2 text-slate-600 hover:text-slate-900">
              <CloseIcon />
            </button>
          </div>

          <Link href={profileHref} onClick={() => setDrawerOpen(false)} className="flex items-center gap-3 border-b px-4 py-4 hover:bg-slate-50">
            <span className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-full bg-slate-200">
              <Avatar url={user?.profilePictureUrl} name={user?.displayName || user?.username} px={48} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-slate-900">{user?.displayName || user?.username || 'Your profile'}</span>
              {user?.username ? <span className="block truncate text-sm text-slate-500">@{user.username}</span> : null}
              <span className="mt-0.5 block text-xs font-medium text-blue-600">View Profile</span>
            </span>
          </Link>

          <nav className="flex-1 divide-y overflow-y-auto">
            {drawerLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50"
              >
                <span className="text-slate-600"><item.Icon /></span>
                <span className="flex-1 text-slate-800">{item.label}</span>
              </Link>
            ))}
            <button
              onClick={handleDrawerShare}
              disabled={sharing}
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 disabled:opacity-50"
            >
              <span className="text-slate-600"><ShareIcon /></span>
              <span className="text-slate-800">{sharing ? 'Opening WhatsApp...' : 'Share Frianzo'}</span>
            </button>
          </nav>

          <div className="border-t p-3">
            <button
              onClick={handleDrawerLogout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 font-medium text-red-600 hover:bg-red-50"
            >
              <PowerIcon />
              <span>Logout</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
