'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import { buildLoginUrl } from '@/lib/auth/requireLogin';
import PendingBoostsBadge from './PendingBoostsBadge';
import { useTheme } from '@/components/ThemeProvider';

// Professional line icons (inline SVG, no emoji). One path set per section.
const ICONS: Record<string, string[]> = {
  dashboard: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
  users: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
  monetization: ['M12 2v20', 'M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6'],
  verification: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'm9 12 2 2 4-4'],
  boosts: ['m13 2-9 12h7l-1 8 9-12h-7l1-8z'],
  posts: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'],
  comments: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
  reports: ['M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z', 'M4 22v-7'],
  issues: ['M12 9v4', 'M12 17h.01', 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'],
  messenger: ['M21 11.5a8.4 8.4 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1L3 20l1.1-5.2A8.5 8.5 0 1 1 21 11.5z'],
  moderation: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'],
  sessions: ['M5 2h14a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z', 'M12 18h.01'],
  notifications: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.9 1.9 0 0 0 3.4 0'],
  audit: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6', 'M9 13h6', 'M9 17h6'],
  settings: ['M4 21v-7', 'M4 10V3', 'M12 21v-9', 'M12 8V3', 'M20 21v-5', 'M20 12V3', 'M1 14h6', 'M9 8h6', 'M17 16h6'],
};

function NavIcon({ name }: { name: string }) {
  return (
    <svg
      className="h-5 w-5 flex-shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {(ICONS[name] || ICONS.dashboard).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

const items: Array<[string, string, string]> = [
  ['Dashboard', '/admin/dashboard', 'dashboard'],
  ['Users', '/admin/users', 'users'],
  ['Monetization', '/admin/monetization', 'monetization'],
  ['Verification', '/admin/verification', 'verification'],
  ['Boosts', '/admin/boosts', 'boosts'],
  ['Posts', '/admin/posts', 'posts'],
  ['Comments', '/admin/comments', 'comments'],
  ['Reports', '/admin/reports', 'reports'],
  ['Issue Reports', '/admin/issue-reports', 'issues'],
  ['Messenger', '/admin/messages', 'messenger'],
  ['Moderation', '/admin/moderation', 'moderation'],
  ['Sessions & Devices', '/admin/sessions', 'sessions'],
  ['Notifications', '/admin/notifications', 'notifications'],
  ['Audit Logs', '/admin/audit-logs', 'audit'],
  ['Settings', '/admin/settings', 'settings'],
];

function isActive(pathname: string, href: string) {
  if (href === '/admin/dashboard') return pathname === '/admin' || pathname.startsWith('/admin/dashboard');
  return pathname.startsWith(href);
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/admin';
  const router = useRouter();
  const { user, loading, verified } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const [isDark, setIsDark] = useState(false);

  // Effective theme (system counts too): read the class ThemeProvider set.
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, [theme]);

  // No pull-to-refresh anywhere in admin: pulling down from the header
  // or the page top must not reload the panel. Normal scrolling stays;
  // only the overscroll reload gesture is removed, and the previous
  // values come back when leaving admin.
  useEffect(() => {
    const root = document.documentElement;
    const previousOverscroll = document.body.style.overscrollBehavior;
    const previousRootOverscroll = root.style.overscrollBehavior;
    document.body.style.overscrollBehavior = 'none';
    root.style.overscrollBehavior = 'none';
    return () => {
      document.body.style.overscrollBehavior = previousOverscroll;
      root.style.overscrollBehavior = previousRootOverscroll;
    };
  }, []);

  // Admin client gate: guests never see admin chrome. The admin check
  // itself stays server-side (API 401s for non-admins).
  useEffect(() => {
    if (!loading && verified && !user) {
      router.replace(buildLoginUrl(pathname));
    }
  }, [loading, verified, user, router, pathname]);

  // Close the mobile menu on page change and lock body scroll while open.
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const root = document.documentElement;
    const previousOverflow = document.body.style.overflow;
    const previousRootOverflow = root.style.overflow;
    document.body.style.overflow = 'hidden';
    root.style.overflow = 'hidden';
    // Pull-to-refresh is already off for all of admin (effect above),
    // so scrolling the menu back to the top cannot reload the page.
    const desktop = window.matchMedia('(min-width: 1024px)');
    const onDesktopChange = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    desktop.addEventListener('change', onDesktopChange);
    window.addEventListener('keydown', onEscape);
    onDesktopChange();
    return () => {
      desktop.removeEventListener('change', onDesktopChange);
      window.removeEventListener('keydown', onEscape);
      document.body.style.overflow = previousOverflow;
      root.style.overflow = previousRootOverflow;
    };
  }, [menuOpen]);

  if (!verified || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 dark:bg-slate-900" role="status" aria-label="Loading">
        <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-slate-300 border-t-slate-900 dark:border-slate-700 dark:border-t-white" />
      </div>
    );
  }
  if (!user) return null;

  const current = items.find(([, href]) => isActive(pathname, href));

  const nav = (withBadge: boolean) => (
    <nav
      className="flex-1 touch-pan-y space-y-1 overflow-y-auto overscroll-contain p-3"
      style={{ WebkitOverflowScrolling: 'touch', overscrollBehaviorY: 'contain' }}
    >
      {items.map(([label, href, icon]) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setMenuOpen(false)}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-[46px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
              active ? 'bg-white text-slate-950 dark:bg-blue-600 dark:text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <NavIcon name={icon} />
            <span className="flex-1">{label}</span>
            {withBadge && href === '/admin/boosts' && <PendingBoostsBadge />}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen overscroll-none bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-white">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-white/10 bg-slate-950 text-white lg:flex lg:flex-col">
        <div className="border-b border-white/10 px-5 py-5">
          <h1 className="text-xl font-bold">Admin Panel</h1>
        </div>
        {nav(!menuOpen)}
      </aside>

      {/* Mobile left menu (3-lines button) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 overscroll-none lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 h-full w-full touch-none bg-black/60"
            onClick={() => setMenuOpen(false)}
          />
          <aside role="dialog" aria-modal="true" aria-label="Admin menu" className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overscroll-contain bg-slate-950 text-white shadow-xl">
            <div className="flex touch-none items-center justify-between border-b border-white/10 px-5 py-4">
              <h1 className="text-lg font-bold">Admin Panel</h1>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMenuOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>
            {nav(true)}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 overscroll-none border-b bg-white/95 px-4 py-3 backdrop-blur dark:border-white/10 dark:bg-slate-900/95 md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10 lg:hidden"
            >
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 6h16" />
                <path d="M4 12h16" />
                <path d="M4 18h16" />
              </svg>
            </button>
            <p className="flex-1 truncate text-base font-semibold">{current?.[0] || 'Admin Panel'}</p>
            <button
              type="button"
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-pressed={isDark}
              title={isDark ? 'Light theme' : 'Dark theme'}
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
            >
              {isDark ? (
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" />
                </svg>
              ) : (
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" />
                </svg>
              )}
            </button>
            <Link
              href="/"
              className="flex min-h-[44px] flex-shrink-0 items-center rounded-xl border px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
            >
              Back to app
            </Link>
          </div>
        </header>
        <main className="min-h-[calc(100vh-65px)] p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
