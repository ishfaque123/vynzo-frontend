'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { submitProfileSetup, checkUsernameAvailability } from '@/lib/api/authApi';
import { updateAvatar } from '@/lib/api/userApi';
import { useAuth } from '@/lib/auth/useAuth';
import CountryPicker from '@/components/CountryPicker';
import Toast from '@/components/Toast';
import FindFriendsStep from './FindFriendsStep';

export default function ProfileSetupPage() {
  const { user, loading: authLoading, verified } = useAuth();
  const [form, setForm] = useState({ username: '', displayName: '', dateOfBirth: '', country: '', bio: '', gender: '', customGender: '', phone: '' });
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [loading, setLoading] = useState(false);
  const [countryError, setCountryError] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'error'>('idle');
  const [usernameSuggestions, setUsernameSuggestions] = useState<string[]>([]);
  const [step, setStep] = useState<'form' | 'photo' | 'friends'>('form');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const usernameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suggestionsFor = useRef<string>('');
  const photoInputRef = useRef<HTMLInputElement>(null);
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
        // Network/API failure is not "available" and not "taken": say so
        // clearly and let the server decide on submit.
        setUsernameStatus((prev) => prev === 'checking' ? 'error' : prev);
      }
    }, 500);
  }

  // When a username is taken, suggest up to 3 available alternatives.
  // Only plain numeric/underscore suffixes: never suggest names that imply
  // an official Frianzo account (no "the." or ".official").
  function buildUsernameCandidates(base: string): string[] {
    const b = base.length > 26 ? base.slice(0, 26) : base;
    const raw = [`${b}123`, `${b}_`, `${b}1`, `${b}01`, `${b}_1`];
    const out: string[] = [];
    for (const c of raw) {
      if (c === base) continue;
      if (!USERNAME_REGEX.test(c)) continue;
      if (out.includes(c)) continue;
      out.push(c);
    }
    return out;
  }

  useEffect(() => {
    // Always record the newest username first, so any in-flight suggestion
    // check for an older username drops its result instead of showing it.
    suggestionsFor.current = form.username;
    if (usernameStatus !== 'taken' || !form.username) { setUsernameSuggestions([]); return; }
    const base = form.username;
    const candidates = buildUsernameCandidates(base);
    (async () => {
      const results = await Promise.all(candidates.map(async (c) => {
        try { return (await checkUsernameAvailability(c)) ? c : null; } catch { return null; }
      }));
      if (suggestionsFor.current !== base) return;
      setUsernameSuggestions(results.filter(Boolean).slice(0, 3) as string[]);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usernameStatus, form.username]);

  // Revoke the photo preview blob when it is replaced or when this page
  // unmounts, so object URLs never leak.
  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  useEffect(() => {
    if (step === 'form' && verified && user?.profileCompleted) {
      router.replace('/');
    }
  }, [verified, user, router, step]);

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
    if (usernameStatus === 'checking') {
      setToast({ message: 'Checking your username, please wait a moment.', type: 'error' });
      return;
    }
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
    // Form saved: move to the optional profile-photo step.
    setStep('photo');
  }

  function handlePhotoSelect(file: File | undefined) {
    if (!file) return;
    // accept="image/*" is only a picker hint: validate for real.
    if (!file.type.startsWith('image/')) {
      setToast({ message: 'Please choose a valid image file.', type: 'error' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setToast({ message: 'Photo must be smaller than 5 MB.', type: 'error' });
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    // Reset the input so selecting the same file again still fires onChange.
    if (photoInputRef.current) photoInputRef.current.value = '';
  }

  async function handlePhotoAction() {
    if (photoUploading) return;
    if (!photoFile) {
      photoInputRef.current?.click();
      return;
    }
    setPhotoUploading(true);
    try {
      const result = await updateAvatar(photoFile);
      if (result?.success) {
        // Photo saved: move to the Find Friends step.
        setStep('friends');
        return;
      }
      setToast({ message: result?.error?.message || 'Photo upload failed. Please try again.', type: 'error' });
    } catch {
      setToast({ message: 'Photo upload failed. Please try again.', type: 'error' });
    } finally {
      setPhotoUploading(false);
    }
  }

  function handleSkipPhoto() {
    // The photo is optional, but the Find Friends step still shows.
    setStep('friends');
  }

  function handleFinishSetup() {
    router.replace('/');
  }

  if (authLoading || (step === 'form' && user?.profileCompleted)) {
    return <div className="flex justify-center py-10" role="status" aria-label="Loading profile"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" /></div>;
  }

  // Step 2: optional profile photo (after the form, before the Home Feed).
  if (step === 'photo') {
    return (
      <div className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-2xl font-semibold">Add a profile photo</h1>
        <p className="mt-2 text-sm text-slate-500">Optional — help people recognise you on Frianzo.</p>

        <div className="mt-10 flex flex-col items-center">
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            aria-label="Choose a profile photo"
            className="relative h-40 w-40 rounded-full bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1877F2]"
          >
            {photoPreview ? (
              <img src={photoPreview} alt="Profile photo preview" className="h-full w-full rounded-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-slate-400">
                <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
              </span>
            )}
            <span className="absolute -bottom-1 -right-1 flex h-10 w-10 items-center justify-center rounded-full bg-[#1877F2] text-white shadow">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            </span>
          </button>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
          />

          <button
            type="button"
            onClick={handlePhotoAction}
            disabled={photoUploading}
            aria-live="polite"
            className="mt-10 h-[50px] w-full rounded-lg bg-[#1877F2] text-base font-semibold text-white disabled:opacity-50"
          >
            {photoUploading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="h-5 w-5 animate-spin text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg>
                Uploading...
              </span>
            ) : photoFile ? 'Save photo' : 'Choose photo'}
          </button>

          <button
            type="button"
            onClick={handleSkipPhoto}
            className="mt-4 text-sm text-slate-500 hover:text-slate-700"
          >
            Skip for now
          </button>
        </div>

        {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      </div>
    );
  }

  // Step 3: Find Friends (after the photo step, before the Home Feed).
  // Skip and Done both go to the Home Feed. A returning user never sees
  // this step again: profileCompleted is already true, so the redirect
  // above sends them straight to the Home Feed instead.
  if (step === 'friends') {
    return <FindFriendsStep onFinish={handleFinishSetup} />;
  }

  const usernameAvailable = usernameStatus === 'available';
  const usernameError = usernameStatus === 'taken' || usernameStatus === 'invalid';
  const submitDisabled = loading || usernameStatus === 'taken' || usernameStatus === 'invalid' || usernameStatus === 'checking';

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-semibold">Complete your profile</h1>
      <p className="mt-2 text-sm text-slate-500">Add a few details to finish setting up your Frianzo profile.</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <label className="mb-2 block text-sm text-slate-600">Full name</label>
          <input
            placeholder="Enter your full name"
            value={form.displayName}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            className="h-12 w-full rounded-lg border px-4 py-3"
            required
          />
        </div>

        <div>
          <label className={`mb-2 block text-sm ${usernameError ? 'text-red-600' : 'text-slate-600'}`}>
            Username
          </label>
          <input
            placeholder="Choose a username"
            value={form.username}
            onChange={(e) => handleUsernameChange(e.target.value)}
            className={`h-12 w-full rounded-lg border px-4 py-3 outline-none ${usernameError ? 'border-2 !border-red-500 focus:ring-2 focus:ring-red-500' : usernameAvailable ? 'border-2 !border-green-500 focus:ring-2 focus:ring-green-500' : 'focus:ring-2 focus:ring-[#1877F2]'}`}
            required
          />
          {usernameStatus === 'checking' && <p className="mt-1 text-xs text-slate-400" aria-live="polite">Checking availability...</p>}
          {usernameStatus === 'error' && <p className="mt-1 text-xs text-amber-600" aria-live="polite">Could not check availability. Please try again.</p>}
          {usernameStatus === 'taken' && (
            <div className="mt-1" aria-live="polite">
              <p className="text-xs text-red-500">Username already taken</p>
              {usernameSuggestions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {usernameSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleUsernameChange(s)}
                      className="rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-600 hover:border-[#1877F2] hover:text-[#1877F2] focus:outline-none focus:ring-2 focus:ring-[#1877F2]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {usernameStatus === 'invalid' && form.username && <p className="mt-1 text-xs text-red-500" aria-live="polite">3-30 chars: letters, numbers, _ or .</p>}
        </div>

        <div>
          <label className="mb-2 block text-sm text-slate-600">Date of birth</label>
          <input
            type="date"
            value={form.dateOfBirth}
            onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
            max={(() => { const d = new Date(); d.setFullYear(d.getFullYear() - 13); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })()}
            className="h-12 w-full rounded-lg border px-4 py-3"
            required
          />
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
          <label className="mb-2 block text-sm text-slate-600">Gender</label>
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
          <label className="mb-2 block text-sm text-slate-600">Phone number</label>
          <input
            type="tel"
            placeholder="Enter your contact number"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/[^0-9+\-\s]/g, "") })}
            className="h-12 w-full rounded-lg border px-4 py-3"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm text-slate-600">Bio</label>
          <textarea
            placeholder="Write something about yourself"
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            maxLength={300}
            rows={4}
            className="w-full rounded-lg border px-4 py-3"
          />
        </div>

        <button
          type="submit"
          disabled={submitDisabled}
          className="h-[50px] w-full rounded-lg bg-[#1877F2] text-base font-semibold text-white disabled:opacity-50"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="h-5 w-5 animate-spin text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg>
              Completing profile...
            </span>
          ) : 'Complete profile'}
        </button>
      </form>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
