'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import GuestGate from '@/components/GuestGate';
import { fetchUserProfile, updateProfile } from '@/lib/api/userApi';
import Toast from '@/components/Toast';

const INTRO_PRIVACY_DEFAULTS: Record<string, boolean> = {
  category: true, location: true, dateOfBirth: true, gender: true, website: true,
  facebook: true, instagram: true, youtube: true, tiktok: true, phone: false, email: false,
};

// 13 categories (owner order 2026-12-02): "Creator" (not "Video Creator"),
// "Influencer" (not "Public Figure"), plus Musician, Gamer, Education,
// Sports, Food, Comedy. "No category" is the empty value, shown first.
const PROFILE_CATEGORIES = ['Personal', 'Creator', 'Business', 'Artist', 'Influencer', 'Musician', 'Gamer', 'Education', 'Sports', 'Food', 'Comedy', 'Other'];

function PrivacyToggle({ isPublic, onChange }: { isPublic: boolean; onChange: (value: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!isPublic)}
      className={`flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold ${isPublic ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'}`}
    >
      {isPublic ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
      )}
      {isPublic ? 'Public' : 'Locked'}
    </button>
  );
}

// Category picker: a compact centred dialog (owner-approved design
// 2026-12-02), NOT the native <select> — the native Android dialog has
// large rows and cannot be restyled. Rows are 56px with 17px text and a
// 20px radio circle on the right; the list scrolls (max 70vh). Closes on
// option tap, overlay tap, Escape, and the Android back button (a history
// entry is pushed on open so back closes the dialog instead of leaving
// the page).
function CategoryDropdown({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const pushedRef = useRef(false);

  function openDialog() {
    setOpen(true);
    try {
      window.history.pushState({ frianzoCategory: true }, '');
      pushedRef.current = true;
    } catch { /* history unavailable — dialog still works, back just leaves the page */ }
  }

  function closeDialog() {
    if (!open) return;
    setOpen(false);
    if (pushedRef.current) {
      pushedRef.current = false;
      try { window.history.back(); } catch { /* ignore */ }
    }
  }

  function pick(val: string) {
    onChange(val);
    closeDialog();
  }

  // Android back button: a back press pops our history entry; close the
  // dialog instead of leaving the page. The listener checks the ref (not
  // the `open` state) so it never acts on a pop it did not cause, and it
  // is registered once — a stale `open` closure must not decide this.
  useEffect(() => {
    const onPop = () => {
      if (pushedRef.current) {
        pushedRef.current = false;
        setOpen(false);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Escape closes.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeDialog(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open ]);

  const options = ['', ...PROFILE_CATEGORIES];

  return (
    <div>
      <button
        type="button"
        onClick={() => (open ? closeDialog() : openDialog())}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-[52px] w-full items-center justify-between rounded-[10px] border border-slate-300 bg-white px-3 text-left text-sm text-slate-900 outline-none focus:border-[#1877F2]"
      >
        <span className={value ? 'text-slate-900' : 'text-slate-400'}>
          {value || 'No category'}
        </span>
        <span className="ml-2 shrink-0 text-slate-400">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
          onClick={closeDialog}
          role="presentation"
        >
          <div
            className="w-[calc(100vw-32px)] max-w-sm overflow-hidden rounded-2xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
            role="listbox"
            aria-label="Category"
          >
            <ul className="max-h-[70vh] overflow-y-auto py-1">
              {options.map((opt) => {
                const selected = opt === value;
                return (
                  <li key={opt || 'none'} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onClick={() => pick(opt)}
                      className={`flex h-14 w-full items-center justify-between px-4 text-left text-[17px] ${selected ? 'font-semibold text-slate-900' : 'text-slate-700'}`}
                    >
                      <span>{opt || 'No category'}</span>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-[#1877F2]' : 'border-slate-300'}`}
                        aria-hidden="true"
                      >
                        {selected && <span className="h-2.5 w-2.5 rounded-full bg-[#1877F2]" />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default function EditProfilePage() {
  const router = useRouter();
  const { user: currentUser, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [form, setForm] = useState({
    displayName: '',
    bio: '',
    website: '',
    city: '',
    province: '',
    category: '',
    facebook: '',
    instagram: '',
    youtube: '',
    tiktok: '',
  });
  const [privacy, setPrivacy] = useState<Record<string, boolean>>(INTRO_PRIVACY_DEFAULTS);

  useEffect(() => {
    if (authLoading) return;
    if (!currentUser?.username) {
      // Logged out: nothing to load — release the skeleton so the
      // login gate below can render instead of spinning forever.
      setLoading(false);
      return;
    }
    fetchUserProfile(currentUser.username).then((result) => {
      if (result.success) {
        const u = result.data.user;
        const intro = u.intro || {};
        setForm({
          displayName: u.displayName || '',
          bio: u.bio || '',
          website: u.website || '',
          city: u.city || '',
          province: u.province || '',
          category: intro.category || '',
          facebook: intro.facebook || '',
          instagram: intro.instagram || '',
          youtube: intro.youtube || '',
          tiktok: intro.tiktok || '',
        });
        setPrivacy({ ...INTRO_PRIVACY_DEFAULTS, ...(u.introPrivacy || {}) });
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [currentUser?.username, authLoading]);

  function set(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
  }

  function setCategory(value: string) {
    setForm((prev) => ({ ...prev, category: value }));
  }

  function togglePrivacy(key: string) {
    return (value: boolean) => setPrivacy((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    if (saving) return;
    if (!form.displayName.trim()) {
      setToast({ message: 'Please enter your name.', type: 'error' });
      return;
    }
    setSaving(true);
    try {
      const result = await updateProfile({
        displayName: form.displayName.trim(),
        bio: form.bio.trim(),
        website: form.website.trim(),
        city: form.city.trim(),
        province: form.province.trim(),
        category: form.category || null,
        socialLinks: {
          facebook: form.facebook.trim(),
          instagram: form.instagram.trim(),
          youtube: form.youtube.trim(),
          tiktok: form.tiktok.trim(),
        },
        introPrivacy: privacy,
      } as any);
      if (result.success) {
        setToast({ message: 'Profile updated.', type: 'success' });
        setTimeout(() => router.back(), 800);
      } else {
        setToast({ message: result.error?.message || 'Could not update profile.', type: 'error' });
      }
    } catch {
      setToast({ message: 'Could not update profile. Please try again.', type: 'error' });
    } finally {
      setSaving(false);
    }
  }

  if (loading || authLoading) {
    return (
      <div className="mx-auto max-w-xl p-4">
        <div className="h-6 w-32 animate-pulse rounded bg-slate-200" />
        <div className="mt-6 space-y-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-11 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  if (!currentUser) return <GuestGate title="Edit profile needs an account" message="Sign in to edit your profile." />;

  const inputCls = 'w-full h-[52px] rounded-[10px] border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#1877F2]';
  const textareaCls = 'w-full min-h-[96px] rounded-[10px] border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-[#1877F2] resize-none';
  const labelCls = 'mb-2 block text-sm font-medium text-slate-700';

  return (
    <div className="mx-auto max-w-xl pb-24">
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
        <button onClick={() => router.back()} aria-label="Go back" className="flex h-9 w-9 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <h1 className="text-base font-semibold text-slate-900">Edit Profile</h1>
      </div>

      <div className="space-y-5 p-4">
        <div>
          <label className={labelCls}>Name</label>
          <input value={form.displayName} onChange={set('displayName')} maxLength={50} placeholder="Your name" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Bio</label>
          <textarea value={form.bio} onChange={set('bio')} maxLength={300} rows={3} placeholder="Tell people about yourself" className={textareaCls} />
          <p className="mt-1 text-right text-xs text-slate-400">{form.bio.length}/300</p>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-sm font-medium text-slate-700">Website</label>
            <PrivacyToggle isPublic={!!privacy.website} onChange={togglePrivacy('website')} />
          </div>
          <input value={form.website} onChange={set('website')} maxLength={200} placeholder="https://example.com" inputMode="url" className={inputCls} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">City</label>
              <PrivacyToggle isPublic={!!privacy.location} onChange={togglePrivacy('location')} />
            </div>
            <input value={form.city} onChange={set('city')} maxLength={50} placeholder="City" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Province</label>
            <input value={form.province} onChange={set('province')} maxLength={50} placeholder="Province" className={inputCls} />
          </div>
        </div>

        <div className="border-t border-slate-200 pt-7">
          <h2 className="text-base font-semibold text-slate-900">Personal Details</h2>

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">Category</label>
              <PrivacyToggle isPublic={!!privacy.category} onChange={togglePrivacy('category')} />
            </div>
            <CategoryDropdown value={form.category} onChange={setCategory} />
          </div>

          {([
            ['facebook', 'Facebook', 'facebook.com/username'],
            ['instagram', 'Instagram', '@username'],
            ['youtube', 'YouTube', '@channel or channel link'],
            ['tiktok', 'TikTok', '@username'],
          ] as const).map(([field, label, placeholder]) => (
            <div key={field} className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <label className="text-sm font-medium text-slate-700">{label}</label>
                <PrivacyToggle isPublic={!!privacy[field]} onChange={togglePrivacy(field)} />
              </div>
              <input value={form[field]} onChange={set(field)} maxLength={200} placeholder={placeholder} className={inputCls} />
            </div>
          ))}

          <div className="mt-6 space-y-4">
            {([
              ['dateOfBirth', 'Date of birth', ''],
              ['gender', 'Gender', ''],
              ['phone', 'Phone number', 'Locked by default. Make it public only if you want people to contact you.'],
              ['email', 'Email address', 'Locked by default. Make it public only if you want people to contact you.'],
            ] as const).map(([key, label, hint]) => (
              <div key={key}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-700">{label}</span>
                  <PrivacyToggle isPublic={!!privacy[key]} onChange={togglePrivacy(key)} />
                </div>
                {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
