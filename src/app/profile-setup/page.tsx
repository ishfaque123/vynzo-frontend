'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { submitProfileSetup, checkUsernameAvailability } from '@/lib/api/authApi';
import { useAuth } from '@/lib/auth/useAuth';
import CountryPicker from '@/components/CountryPicker';
import Toast from '@/components/Toast';

export default function ProfileSetupPage() {
  const { user, loading: authLoading, verified } = useAuth();
  const [form, setForm] = useState({ username: '', displayName: '', dateOfBirth: '', country: '', bio: '', gender: '', customGender: '', phone: '' });
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [loading, setLoading] = useState(false);
  const [countryError, setCountryError] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const usernameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();

  const USERNAME_REGEX = /^[a-zA-Z0-9_.]{3,30}$/;

  // Live username validation + availability (debounced)
  function handleUsernameChange(value: string) {
    const clean = value.toLowerCase().replace(/\s/g, '');
    setForm({ ...form, username: clean });
    if (usernameTimer.current) clearTimeout(usernameTimer.current);
    if (!clean) { setUsernameStatus('idle'); return; }
    if (!USERNAME_REGEX.test(clean)) { setUsernameStatus('invalid'); return; }
    setUsernameStatus('checking');
    const checkName = clean;
    usernameTimer.current = setTimeout(async () => {
      try {
        const available = await checkUsernameAvailability(checkName);
        // Only update if user hasn't typed something new
        setUsernameStatus((prev) => prev === 'checking' ? (available ? 'available' : 'taken') : prev);
      } catch {
        setUsernameStatus('idle');
      }
    }, 500);
  }

  useEffect(() => {
    if (verified && user?.profileCompleted) {
      router.replace('/');
    }
  }, [verified, user, router]);

  function isAtLeast13(dobStr: string): boolean {
    const dob = new Date(dobStr);
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const hadBirthday = now.getMonth() > dob.getMonth() || (now.getMonth() === dob.getMonth() && now.getDate() >= dob.getDate());
    if (!hadBirthday) age -= 1;
    return age >= 13;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!USERNAME_REGEX.test(form.username)) {
      setToast({ message: 'Username must be 3-30 characters: letters, numbers, underscore, or period.', type: 'error' });
      return;
    }
    if (usernameStatus === 'taken') {
      setToast({ message: 'This username is taken. Please choose another.', type: 'error' });
      return;
    }
    if (!isAtLeast13(form.dateOfBirth)) {
      setToast({ message: 'You must be at least 13 years old to use Frianzo.', type: 'error' });
      return;
    }
    // Country is required: auto-detect often fails and leaves country
    // null, which breaks the country-based Home Feed and Reels ranking.
    if (!form.country) {
      setCountryError(true);
      setToast({ message: 'Please select your country.', type: 'error' });
      return;
    }
    setLoading(true);
    const result = await submitProfileSetup(form as any);
    setLoading(false);

    if (!result.success) {
      setToast({ message: result.error.message, type: 'error' });
      return;
    }
    router.push('/');
  }

  if (authLoading || user?.profileCompleted) {
    return <div className="flex justify-center py-10" role="status" aria-label="Loading profile"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" /></div>;
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-semibold">Complete your profile</h1>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <label className="mb-2 flex items-center gap-1.5 text-sm text-slate-600"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-slate-400"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> Full name</label>
          <input
            placeholder="Enter your full name"
            value={form.displayName}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            className="h-12 w-full rounded-lg border px-4 py-3"
            required
          />
        </div>

        <div>
          <label className="mb-2 flex items-center gap-1.5 text-sm text-slate-600"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-slate-400"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/></svg> Username</label>
          <input
            placeholder="Choose a username"
            value={form.username}
            onChange={(e) => handleUsernameChange(e.target.value)}
            className={`h-12 w-full rounded-lg border px-4 py-3 ${usernameStatus === 'taken' || usernameStatus === 'invalid' ? 'border-red-400' : usernameStatus === 'available' ? 'border-green-400' : ''}`}
            required
          />
          {usernameStatus === 'checking' && <p className="mt-1 text-xs text-slate-400">Checking availability...</p>}
          {usernameStatus === 'available' && <p className="mt-1 text-xs text-green-600">✓ Username available</p>}
          {usernameStatus === 'taken' && <p className="mt-1 text-xs text-red-500">✗ Username taken, try another</p>}
          {usernameStatus === 'invalid' && form.username && <p className="mt-1 text-xs text-red-500">3-30 chars: letters, numbers, _ or .</p>}
        </div>


        <div>
          <label className="mb-2 flex items-center gap-1.5 text-sm text-slate-600"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-slate-400"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> Date of birth</label>
          <input
            type="date"
            value={form.dateOfBirth}
            onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
            max={(() => { const d = new Date(); d.setFullYear(d.getFullYear() - 13); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })()}
            className="h-12 w-full rounded-lg border px-4 py-3"
            required
          />
          <p className="mt-1 text-xs text-slate-400">You must be at least 13 years old to use Frianzo.</p>
        </div>

        <div>
          <label className="mb-2 block text-sm text-slate-600">Country</label>
          <CountryPicker
            value={form.country}
            onChange={(code) => { setForm({ ...form, country: code }); setCountryError(false); }}
            error={countryError}
          />
        </div>

        <div>
          <label className="mb-2 flex items-center gap-1.5 text-sm text-slate-600"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-slate-400"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> Gender</label>
          <select
            value={form.gender}
            onChange={(e) => setForm({ ...form, gender: e.target.value })}
            className="h-12 w-full rounded-lg border px-4 py-3"
          >
            <option value="">Select gender</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="custom">Custom</option>
          </select>
          {form.gender === 'custom' && (
            <input
              placeholder="Describe your gender"
              value={form.customGender}
              onChange={(e) => setForm({ ...form, customGender: e.target.value })}
              maxLength={30}
              className="mt-2 h-12 w-full rounded-lg border px-4 py-3"
            />
          )}
        </div>

        <div>
          <label className="mb-2 flex items-center gap-1.5 text-sm text-slate-600"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-slate-400"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg> Phone number</label>
          <input
            type="tel"
            placeholder="Enter your contact number"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/[^0-9+\-\s]/g, "") })}
            className="h-12 w-full rounded-lg border px-4 py-3"
          />
        </div>

        <div>
          <label className="mb-2 flex items-center gap-1.5 text-sm text-slate-600"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-slate-400"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg> Bio</label>
          <textarea
            placeholder="Write something about yourself"
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            maxLength={300}
            rows={4}
            className="h-12 w-full rounded-lg border px-4 py-3"
          />
          <p className="mt-1 text-right text-xs text-slate-400">{form.bio.length}/300</p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="h-12 w-full rounded-lg bg-slate-900 py-3 text-white disabled:opacity-50"
        >
          {loading ? 'Saving...' : 'Complete profile'}
        </button>
      </form>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
