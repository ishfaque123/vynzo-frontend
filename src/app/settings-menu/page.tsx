'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { logoutRequest, fetchMe, getSavedAccounts, switchAccountRequest } from '@/lib/api/authApi';
import { updateProfile } from '@/lib/api/userApi';
import { clearOfflineCache } from '@/lib/offline/feedCache';
import Avatar from '@/components/Avatar';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

interface Account {
  id: string;
  username: string | null;
  displayName: string | null;
  profilePictureUrl: string | null;
  unreadNotifications?: number;
}

function MonetizationIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18" /><circle cx="12" cy="14.5" r="1.5" />
    </svg>
  );
}
function ChartIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  );
}
function LeaderboardIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M8 21h8M12 17.5V21M7 4h10v4.5a5 5 0 01-10 0z" />
      <path d="M7 5.5H4.2A2.7 2.7 0 007 10M17 5.5h2.8A2.7 2.7 0 0117 10" />
    </svg>
  );
}

function ReferralsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.6-3.2 3.2-5 6.5-5s5.9 1.8 6.5 5" />
      <path d="M16 5.2a3.5 3.5 0 010 6.3M18.6 15.3c1.6.9 2.6 2.4 2.9 4.7" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
    </svg>
  );
}
function VerificationIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 3l7 3.5v5.2c0 4.4-3 7.6-7 9.3-4-1.7-7-4.9-7-9.3V6.5L12 3z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}
function StarIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="12 2 15 9 22 9.5 17 14.5 18.5 22 12 18 5.5 22 7 14.5 2 9.5 9 9 12 2" />
    </svg>
  );
}
function MuteIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  );
}
function BlockIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" /><line x1="5.5" y1="5.5" x2="18.5" y2="18.5" />
    </svg>
  );
}
function CommentIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
    </svg>
  );
}
function SwitchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 014-4h14" />
      <polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 01-4 4H3" />
    </svg>
  );
}
function ShieldIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4z" />
    </svg>
  );
}
function DeviceIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="7" y="2" width="10" height="20" rx="2" /><line x1="11" y1="18" x2="13" y2="18" />
    </svg>
  );
}
function ThemeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}
function DataSaverIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 3" />
    </svg>
  );
}
function BellIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M6 8a6 6 0 1112 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 003.4 0" />
    </svg>
  );
}
function ClockIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15 15" />
    </svg>
  );
}
function EditIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}
function PowerIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M18.36 6.64a9 9 0 11-12.73 0" /><line x1="12" y1="2" x2="12" y2="12" />
    </svg>
  );
}
function TrashIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
      <path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
    </svg>
  );
}
function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`transition-transform ${open ? 'rotate-180' : ''}`}>
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const lastToggleRef = useRef(0);
  function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastToggleRef.current < 300) return;
    lastToggleRef.current = now;
    onChange(!checked);
  }
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={handleClick} className={`relative h-6 w-11 flex-shrink-0 rounded-full transition-colors ${checked ? 'bg-green-500' : 'bg-slate-300'}`}>
      <span className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  );
}

function PermissionSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const options = [
    { value: 'everyone', label: 'Everyone' },
    { value: 'followers', label: 'Followers' },
    { value: 'none', label: 'No one' },
  ];
  return (
    <div className="flex gap-1.5">
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)} className={`flex-1 rounded-full border py-1.5 text-xs font-medium ${value === o.value ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 text-slate-600'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const menuItems = [
  { label: 'Admin', href: '/admin/dashboard', Icon: ShieldIcon },

  { label: 'Professional Dashboard', href: '/settings-menu/dashboard', Icon: ChartIcon },
  { label: 'Leaderboard', href: '/leaderboard', Icon: LeaderboardIcon },
  { label: 'Monetization', href: '/settings-menu/monetization', Icon: MonetizationIcon },
  { label: 'Referrals', href: '/referrals', Icon: ReferralsIcon },
  { label: 'Verification', href: '/settings-menu/verification', Icon: VerificationIcon },
  { label: 'Your Activity', href: '/settings-menu/activity', Icon: ClockIcon },
  { label: 'Close Friends', href: '/settings-menu/close-friends', Icon: StarIcon },
  { label: 'Muted Stories', href: '/settings-menu/muted-stories', Icon: MuteIcon },
];

const securityItems = [
  { label: 'Edit Profile', href: '/settings', Icon: EditIcon },
  { label: 'Blocked Accounts', href: '/settings-menu/blocked', Icon: BlockIcon },
  { label: 'Devices', href: '/settings-menu/devices', Icon: DeviceIcon },
  { label: 'Theme', href: '/settings-menu/theme', Icon: ThemeIcon },
  { label: 'Data Saver', href: '/settings-menu/data-saver', Icon: DataSaverIcon },
  { label: 'My Interests', href: '/settings-menu/interests', Icon: ThemeIcon },
  { label: 'Notifications', href: '/settings-menu/notifications', Icon: BellIcon },
];

export default function SettingsMenuPage() {
  const router = useRouter();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);

  useEffect(() => {
    const native = (window as any).FrianzoNative;
    if (native?.isBiometricAvailable?.()) {
      setBiometricAvailable(true);
      setBiometricEnabled(native.isBiometricEnabled?.() === true);
    }
  }, []);
  const [privacySheetOpen, setPrivacySheetOpen] = useState(false);
  const [privacyLoading, setPrivacyLoading] = useState(false);
  const [messagePermission, setMessagePermission] = useState('everyone');
  const [tagPermission, setTagPermission] = useState('everyone');
  const [showOnlineStatus, setShowOnlineStatus] = useState(true);
  const [isPrivate, setIsPrivate] = useState(false);

  // The Admin menu entry must only be visible to admin users.
  useEffect(() => {
    let cancelled = false;
    fetchMe()
      .then((me) => {
        if (!cancelled) setIsAdmin(me?.data?.user?.role === 'admin' || me?.data?.user?.role === 'superadmin');
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function openPrivacySheet() {
    setPrivacySheetOpen(true);
    setPrivacyLoading(true);
    const me = await fetchMe();
    const u = me?.data?.user;
    if (u) {
      setMessagePermission(u.messagePermission || 'everyone');
      setTagPermission(u.tagPermission || 'everyone');
      setShowOnlineStatus(u.showOnlineStatus !== false);
      setIsPrivate(!!u.isPrivate);
    }
    setPrivacyLoading(false);
  }

  function handleMessagePermission(v: string) {
    setMessagePermission(v);
    updateProfile({ messagePermission: v as 'everyone' | 'followers' | 'none' });
  }
  function handleTagPermission(v: string) {
    setTagPermission(v);
    updateProfile({ tagPermission: v as 'everyone' | 'followers' | 'none' });
  }
  function handleShowOnlineStatus(v: boolean) {
    setShowOnlineStatus(() => v);
    updateProfile({ showOnlineStatus: v });
  }
  function handleIsPrivate(v: boolean) {
    setIsPrivate(() => v);
    updateProfile({ isPrivate: v });
  }

  const [switchSheetOpen, setSwitchSheetOpen] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [addingAccount, setAddingAccount] = useState(false);
  const popupTimerRef = useRef<number | null>(null);

  async function loadAccounts() {
    setAccountsLoading(true);
    setAccountsError(null);
    try {
      const [me, list] = await Promise.all([fetchMe(), getSavedAccounts()]);
      setActiveId(me?.data?.user?.id ?? null);
      setAccounts(list?.data?.accounts ?? []);
    } catch {
      setAccountsError('Could not load accounts. Please try again.');
    } finally {
      setAccountsLoading(false);
    }
  }

  function openSwitchSheet() {
    setSwitchSheetOpen(true);
    setSwitchError(null);
    void loadAccounts();
  }

  // Close the switch sheet on Escape.
  useEffect(() => {
    if (!switchSheetOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setSwitchSheetOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [switchSheetOpen]);

  // Stop polling the login popup if the component unmounts.
  useEffect(() => {
    return () => {
      if (popupTimerRef.current) window.clearInterval(popupTimerRef.current);
    };
  }, []);

  async function handleSelectAccount(accountId: string) {
    if (switchingId) return;
    setSwitchingId(accountId);
    setSwitchError(null);
    const result = await switchAccountRequest(accountId);
    if (result?.success) {
      // switchAccountRequest() already broadcast 'frianzo-account-switched',
      // so every useAuth instance reloads the new user. Client-side
      // transition (no full page reload) keeps the switch feeling instant.
      setSwitchSheetOpen(false);
      setSwitchingId(null);
      router.push('/');
      router.refresh();
    } else {
      setSwitchingId(null);
      setSwitchError('Could not switch account. Please try again.');
    }
  }

  function handleAddAccount() {
    // Google double-click fix (2026-11-01): the fallback path below
    // returned before setAddingAccount(true), so in the app (where the
    // URL is intercepted and the page never navigates away) repeat taps
    // fired repeat sign-ins. Lock first, like the login page.
    if (addingAccount) return;
    setAddingAccount(true);
    const url = `${API_URL}/api/auth/google/start?switch=1`;
    // Prefer a popup (desktop browsers): the sheet stays put and the new
    // account appears in the list when the popup closes. The Android
    // WebView and popup blockers don't support window.open (returns null),
    // so fall back to a full-page navigation there.
    let popup: Window | null = null;
    try {
      popup = window.open(url, 'frianzo-add-account', 'width=520,height=680,menubar=no,toolbar=no');
    } catch {
      popup = null;
    }
    if (!popup) {
      // No popup (app / popup blocker): the page stays mounted in the
      // app, so release the lock after 8s — the app-side single-flight
      // guard covers the native flow itself, and a cancelled picker must
      // never leave this button dead. On the web this navigation leaves
      // the page, so the timer is moot.
      window.setTimeout(() => setAddingAccount(false), 8000);
      window.location.href = url;
      return;
    }
    if (popupTimerRef.current) window.clearInterval(popupTimerRef.current);
    popupTimerRef.current = window.setInterval(() => {
      if (popup && popup.closed) {
        if (popupTimerRef.current) window.clearInterval(popupTimerRef.current);
        popupTimerRef.current = null;
        setAddingAccount(false);
        // A completed login saves the new account against this device
        // server-side — refresh the list so it appears right here.
        void loadAccounts();
      }
    }, 600);
  }

  async function handleLogout() {
    setLoggingOut(true);
    const result = await logoutRequest();
    if (result?.success) {
      // Force the WebView to persist the cleared cookie to disk right now,
      // so closing the app immediately after logging out can't bring the
      // old session back on next launch.
      (window as any).FrianzoNative?.flushCookies?.();
      // Hard navigation (not router.push): guarantees a clean slate — no
      // surviving React state, query cache, or in-memory auth from the old
      // session. This is the permanent fix for the broken-session issue
      // seen after rapid account switching + logout. Destination is the
      // guest FEED (2026-11-29, owner spec), never /login.
      window.location.href = '/';
      return;
    }
    setLoggingOut(false);
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <h1 className="mb-4 text-xl font-semibold">Settings</h1>
      <div className="mb-3 divide-y rounded-lg border">
        {menuItems
          .filter((item) => item.label !== 'Admin' || isAdmin)
          .map((item) => (
          <Link key={item.href} href={item.href} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
            <span className="text-slate-600"><item.Icon /></span>
            <span className="text-slate-800">{item.label}</span>
          </Link>
        ))}

        <div>
          <button onClick={() => setSecurityOpen((v) => !v)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
            <span className="text-slate-600"><ShieldIcon /></span>
            <span className="flex-1 text-slate-800">Login &amp; Security</span>
            <span className="text-slate-400"><ChevronIcon open={securityOpen} /></span>
          </button>

          {securityOpen && (
            <div className="divide-y bg-slate-50">
              <button onClick={openPrivacySheet} className="flex w-full items-center gap-3 py-2.5 pl-11 pr-4 text-left hover:bg-slate-100">
                <span className="text-slate-500"><LockIcon /></span>
                <span className="text-sm text-slate-700">Account Privacy</span>
              </button>
              {securityItems.map((item) => (
                <Link key={item.href} href={item.href} className="flex items-center gap-3 py-2.5 pl-11 pr-4 hover:bg-slate-100">
                  <span className="text-slate-500"><item.Icon /></span>
                  <span className="text-sm text-slate-700">{item.label}</span>
                </Link>
              ))}
              {biometricAvailable && (
                <button
                  onClick={() => {
                    const native = (window as any).FrianzoNative;
                    const next = !biometricEnabled;
                    native?.setBiometricEnabled?.(next);
                    setBiometricEnabled(next);
                  }}
                  className="flex w-full items-center gap-3 py-2.5 pl-11 pr-4 text-left hover:bg-slate-100"
                >
                  <span className="text-slate-500">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 11c0 3.5-2.5 6.5-5.5 8M12 11c0 3.5 2.5 6.5 5.5 8M12 11V7M8.5 8.5C7 10 6 12 6 14.5M15.5 8.5C17 10 18 12 18 14.5M12 7c-1.5 0-2.5 1-2.5 2.5M12 7c1.5 0 2.5 1 2.5 2.5" />
                      <path d="M7 21v-2.5M17 21v-2.5M12 21v-4" strokeLinecap="round" />
                    </svg>
                  </span>
                  <span className="flex-1 text-sm text-slate-700">Fingerprint Login</span>
                  <span className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${biometricEnabled ? 'bg-blue-600' : 'bg-slate-300'}`}>
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${biometricEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                  </span>
                </button>
              )}
              <Link href="/settings-menu/delete-account" className="flex items-center gap-3 py-2.5 pl-11 pr-4 hover:bg-slate-100">
                <span className="text-red-500"><TrashIcon /></span>
                <span className="text-sm font-medium text-red-600">Delete Account</span>
              </Link>
            </div>
          )}
        </div>

        <button onClick={openSwitchSheet} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
          <span className="text-slate-600"><SwitchIcon /></span>
          <span className="text-slate-800">Switch / Add Account</span>
        </button>
      </div>

      <div className="mb-3 divide-y rounded-lg border">
        <button onClick={() => setShowLogoutConfirm(true)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
          <span className="text-red-600"><PowerIcon /></span>
          <span className="font-medium text-red-600">Logout</span>
        </button>
      </div>

      <div className="mb-3 divide-y rounded-lg border">
        <Link href="/privacy" className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
          <span className="text-slate-600"><ShieldIcon /></span>
          <span className="text-slate-800">Privacy Policy</span>
        </Link>
        <Link href="/terms" className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
          <span className="text-slate-600"><ShieldIcon /></span>
          <span className="text-slate-800">Terms of Service</span>
        </Link>
      </div>

      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={() => setShowLogoutConfirm(false)}>
          <div className="w-full max-w-xs rounded-xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <p className="mb-1 font-semibold">Log out?</p>
            <p className="mb-4 text-sm text-slate-500">You'll need to sign in again to use Frianzo.</p>
            <div className="flex gap-2">
              <button onClick={() => setShowLogoutConfirm(false)} className="flex-1 rounded-lg border py-2 text-sm font-medium">Cancel</button>
              <button onClick={handleLogout} disabled={loggingOut} className="flex-1 rounded-lg bg-red-600 py-2 text-sm font-medium text-white disabled:opacity-50">
                {loggingOut ? 'Logging out...' : 'Log out'}
              </button>
            </div>
          </div>
        </div>
      )}

      {privacySheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setPrivacySheetOpen(false)}>
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 text-center text-sm font-semibold text-slate-800">Account Privacy</p>
            {privacyLoading ? (
              <div className="flex justify-center py-6" role="status" aria-label="Loading accounts"><div className="h-7 w-7 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" /></div>
            ) : (
              <div className="mb-4 space-y-3">
                <div className="rounded-lg border p-3">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-800">Private account</span>
                    <ToggleSwitch checked={isPrivate} onChange={handleIsPrivate} />
                  </div>
                  <p className="text-xs text-slate-500">Only people who follow you can see your posts.</p>
                </div>
                <div className="rounded-lg border p-3">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-800">Show online status</span>
                    <ToggleSwitch checked={showOnlineStatus} onChange={handleShowOnlineStatus} />
                  </div>
                  <p className="text-xs text-slate-500">Let others see when you're active or your last seen time.</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="mb-2 text-sm font-medium text-slate-800">Who can message you</p>
                  <PermissionSelect value={messagePermission} onChange={handleMessagePermission} />
                </div>
                <div className="rounded-lg border p-3">
                  <p className="mb-2 text-sm font-medium text-slate-800">Who can tag you</p>
                  <PermissionSelect value={tagPermission} onChange={handleTagPermission} />
                </div>
                <Link href="/settings-menu/comments" onClick={() => setPrivacySheetOpen(false)} className="flex items-center gap-3 rounded-lg border px-3 py-3 hover:bg-slate-50">
                  <span className="text-slate-500"><CommentIcon /></span>
                  <span className="text-sm text-slate-700">Comments</span>
                </Link>
              </div>
            )}
            <button onClick={() => setPrivacySheetOpen(false)} className="w-full rounded-full border py-2.5 text-sm font-medium text-slate-700">Close</button>
          </div>
        </div>
      )}

      {switchSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setSwitchSheetOpen(false)}>
          <div className="w-full max-w-xl rounded-t-2xl bg-white p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 text-center text-sm font-semibold text-slate-800">Switch account</p>
            {accountsLoading ? (
              <div className="flex justify-center py-6" role="status" aria-label="Loading accounts"><div className="h-7 w-7 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" /></div>
            ) : accountsError ? (
              <div className="mb-3 rounded-lg border px-4 py-6 text-center">
                <p className="mb-3 text-sm text-red-600">{accountsError}</p>
                <button onClick={() => void loadAccounts()} className="rounded-full border px-4 py-1.5 text-sm font-medium text-slate-700">Try again</button>
              </div>
            ) : (
              <div className="mb-3 max-h-[45vh] divide-y overflow-y-auto rounded-lg border">
                {accounts.map((acc) => {
                  const isActive = acc.id === activeId;
                  return (
                    <button key={acc.id} onClick={() => !isActive && handleSelectAccount(acc.id)} disabled={isActive || switchingId !== null} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 disabled:opacity-60">
                      <span className="relative h-9 w-9 flex-shrink-0">
                        <Avatar url={acc.profilePictureUrl} name={acc.displayName || acc.username} px={36} />
                        {acc.unreadNotifications != null && acc.unreadNotifications > 0 && (
                          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#f02849] px-1 text-[10px] font-semibold text-white">
                            {acc.unreadNotifications > 99 ? '99+' : acc.unreadNotifications}
                          </span>
                        )}
                      </span>
                      <span className="flex-1">
                        <span className="block text-sm font-medium text-slate-800">{acc.displayName || acc.username || 'Vynzo user'}</span>
                      </span>
                      {isActive && <span className="text-xs font-medium text-slate-400">Active</span>}
                      {switchingId === acc.id && <span className="text-xs text-slate-400">Switching...</span>}
                    </button>
                  );
                })}
                {accounts.length === 0 && <p className="px-4 py-3 text-sm text-slate-500">No saved accounts yet.</p>}
              </div>
            )}
            {switchError && <p className="mb-2 text-center text-sm text-red-600">{switchError}</p>}
            <div className="flex gap-2">
              <button onClick={() => setSwitchSheetOpen(false)} className="flex-1 rounded-full border py-2.5 text-sm font-medium text-slate-700">Cancel</button>
              <button onClick={handleAddAccount} disabled={addingAccount || accounts.length >= 5} className="flex-1 rounded-full bg-slate-900 py-2.5 text-sm font-medium text-white disabled:opacity-60">{accounts.length >= 5 ? 'Maximum 5 accounts' : addingAccount ? 'Waiting for login...' : '+ Add account'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
