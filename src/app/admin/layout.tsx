'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import { buildLoginUrl } from '@/lib/auth/requireLogin';
import PendingBoostsBadge from './PendingBoostsBadge';

const items = [
  ['Dashboard', '/admin'],
  ['Users', '/admin/users'],
  ['Monetization', '/admin/monetization'],
  ['Verification', '/admin/verification'],
  ['Boosts', '/admin/boosts'],
  ['Posts', '/admin/posts'],
  ['Comments', '/admin/comments'],
  ['Reports', '/admin/reports'],
  ['Issue Reports', '/admin/issue-reports'],
  ['Messenger', '/admin/messages'],
  ['Moderation', '/admin/moderation'],
  ['Sessions & Devices', '/admin/sessions'],
  ['Notifications', '/admin/notifications'],
  ['Audit Logs', '/admin/audit-logs'],
  ['Settings', '/admin/settings'],
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, verified } = useAuth();
  // Admin client gate (2026-11-29): /admin/* had NO client gate at all —
  // a guest saw the full admin chrome (sidebar, all sections) and only
  // failed on the data load. Guests are redirected to
  // /login?next=<admin page> once the server-confirmed auth check
  // settles. The admin check itself stays server-side (API 401s for
  // non-admins); this gate only keeps guests from ever seeing admin
  // chrome. While auth is unresolved, NOTHING renders — no sidebar, no
  // header — so a guest never flashes the admin shell either.
  useEffect(() => {
    if (!loading && verified && !user) {
      router.replace(buildLoginUrl(pathname ?? '/admin'));
    }
  }, [loading, verified, user, router, pathname]);

  if (!verified || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100" role="status" aria-label="Loading">
        <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-slate-300 border-t-slate-900" />
      </div>
    );
  }
  if (!user) return null;

  const current = items.find(([, href]) => href === '/admin' ? pathname === '/admin' : pathname.startsWith(href));
  return <div className="min-h-screen bg-slate-100 dark:bg-slate-900">
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r bg-slate-950 text-white lg:flex lg:flex-col">
      <div className="border-b border-white/10 px-5 py-5"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Frianzo</p><h1 className="mt-1 text-xl font-bold">Admin Panel</h1></div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">{items.map(([label,href])=>{const active=href==='/admin'?pathname==='/admin':pathname.startsWith(href);return <Link key={href} href={href} className={`block rounded-xl px-3 py-2.5 text-sm font-medium ${active?'bg-white text-slate-950':'text-slate-300 hover:bg-white/10 hover:text-white'}`}>{label}{href==='/admin/boosts'&&<PendingBoostsBadge/>}</Link>})}</nav>
      <div className="border-t border-white/10 p-4 text-xs text-slate-400">Restricted admin area</div>
    </aside>
    <div className="lg:pl-64">
      <header className="sticky top-0 z-30 border-b bg-white/95 px-4 py-3 backdrop-blur dark:border-white/10 dark:bg-slate-900/95 md:px-6">
        <div className="flex items-center justify-between"><div><p className="text-xs font-medium uppercase tracking-wider text-slate-400">Frianzo Admin</p><p className="text-sm font-semibold text-slate-900 dark:text-white">{current?.[0]||'Admin Panel'}</p></div><Link href="/" className="rounded-xl border px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10">Back to app</Link></div>
        <nav className="mt-3 -mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:hidden" style={{scrollbarWidth:'none'}}>{items.map(([label,href])=><Link key={href} href={href} className={`flex-shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium ${pathname===href?'bg-slate-900 text-white dark:bg-white dark:text-slate-900':'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'}`}>{label}{href==='/admin/boosts'&&<PendingBoostsBadge/>}</Link>)}</nav>
      </header>
      <main className="min-h-[calc(100vh-65px)] p-4 md:p-6">{children}</main>
    </div>
  </div>;
}
