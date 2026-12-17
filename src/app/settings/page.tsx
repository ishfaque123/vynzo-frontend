'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/lib/auth/useAuth';
import GuestGate from '@/components/GuestGate';
import { updateProfile } from '@/lib/api/userApi';
import { compressImageFile } from '@/lib/compressImage';
import { useRouter } from 'next/navigation';
import { COUNTRIES } from '@/lib/countries';
import Toast from '@/components/Toast';
import { getContactsPrivacy, updateContactsPrivacy } from '@/lib/api/suggestionApi';

const API_URL = process.env.NEXT_PUBLIC_API_URL;
const COOLDOWN_DAYS = 30;

const PROVINCES_BY_COUNTRY: Record<string, Record<string, string[]>> = {
  Pakistan: {
    Sindh: ['Karachi', 'Hyderabad', 'Sukkur', 'Larkana', 'Nawabshah', 'Khairpur', 'Mirpurkhas'],
    Punjab: ['Lahore', 'Faisalabad', 'Rawalpindi', 'Multan', 'Gujranwala', 'Sialkot', 'Bahawalpur'],
    'Khyber Pakhtunkhwa': ['Peshawar', 'Abbottabad', 'Mardan', 'Swat', 'Kohat'],
    Balochistan: ['Quetta', 'Gwadar', 'Turbat', 'Khuzdar'],
    Islamabad: ['Islamabad'],
    'Gilgit-Baltistan': ['Gilgit', 'Skardu'],
    'Azad Kashmir': ['Muzaffarabad', 'Mirpur'],
  },
  India: {
    Maharashtra: ['Mumbai', 'Pune', 'Nagpur', 'Nashik'],
    Delhi: ['New Delhi'],
    Karnataka: ['Bangalore', 'Mysore', 'Hubli'],
    'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai'],
    'Uttar Pradesh': ['Lucknow', 'Kanpur', 'Agra', 'Varanasi'],
    Punjab: ['Amritsar', 'Ludhiana', 'Jalandhar'],
    Gujarat: ['Ahmedabad', 'Surat', 'Vadodara'],
    'West Bengal': ['Kolkata', 'Howrah'],
    Telangana: ['Hyderabad'],
    Rajasthan: ['Jaipur', 'Jodhpur', 'Udaipur'],
  },
  'United States': {
    California: ['Los Angeles', 'San Francisco', 'San Diego', 'Sacramento'],
    'New York': ['New York City', 'Buffalo', 'Albany'],
    Texas: ['Houston', 'Dallas', 'Austin', 'San Antonio'],
    Florida: ['Miami', 'Orlando', 'Tampa'],
    Illinois: ['Chicago', 'Springfield'],
    Washington: ['Seattle', 'Spokane'],
    Georgia: ['Atlanta', 'Savannah'],
    Arizona: ['Phoenix', 'Tucson'],
    'New Jersey': ['Newark', 'Jersey City'],
    Virginia: ['Richmond', 'Virginia Beach'],
  },
  Iran: {
    Tehran: ['Tehran', 'Rey'],
    Isfahan: ['Isfahan', 'Kashan'],
    Fars: ['Shiraz'],
    Khorasan: ['Mashhad'],
    Khuzestan: ['Ahvaz'],
    Tabriz: ['Tabriz'],
  },
  'Saudi Arabia': {
    Riyadh: ['Riyadh', 'Al Kharj'],
    Makkah: ['Mecca', 'Jeddah', 'Taif'],
    Madinah: ['Medina'],
    'Eastern Province': ['Dammam', 'Khobar', 'Dhahran'],
    Asir: ['Abha'],
  },
  'United Arab Emirates': {
    Dubai: ['Dubai'],
    'Abu Dhabi': ['Abu Dhabi', 'Al Ain'],
    Sharjah: ['Sharjah'],
    Ajman: ['Ajman'],
    'Ras Al Khaimah': ['Ras Al Khaimah'],
    Fujairah: ['Fujairah'],
    'Umm Al Quwain': ['Umm Al Quwain'],
  },
  Afghanistan: {
    Kabul: ['Kabul'],
    Herat: ['Herat'],
    Kandahar: ['Kandahar'],
    Balkh: ['Mazar-i-Sharif'],
    Nangarhar: ['Jalalabad'],
  },
  'United Kingdom': {
    England: ['London', 'Manchester', 'Birmingham', 'Liverpool'],
    Scotland: ['Edinburgh', 'Glasgow', 'Aberdeen'],
    Wales: ['Cardiff', 'Swansea'],
    'Northern Ireland': ['Belfast'],
  },
  Canada: {
    Ontario: ['Toronto', 'Ottawa', 'Mississauga'],
    Quebec: ['Montreal', 'Quebec City'],
    'British Columbia': ['Vancouver', 'Victoria'],
    Alberta: ['Calgary', 'Edmonton'],
    Manitoba: ['Winnipeg'],
  },
  Bangladesh: {
    Dhaka: ['Dhaka', 'Gazipur', 'Narayanganj', 'Tangail'],
    Chattogram: ['Chattogram', 'Cox\'s Bazar', 'Cumilla', 'Feni'],
    Khulna: ['Khulna', 'Jashore', 'Kushtia'],
    Rajshahi: ['Rajshahi', 'Bogura', 'Pabna'],
    Barishal: ['Barishal', 'Patuakhali'],
    Sylhet: ['Sylhet', 'Moulvibazar', 'Habiganj'],
    Rangpur: ['Rangpur', 'Dinajpur'],
    Mymensingh: ['Mymensingh', 'Jamalpur'],
  },
  Germany: {
    Berlin: ['Berlin'],
    Bavaria: ['Munich', 'Nuremberg', 'Augsburg'],
    Hamburg: ['Hamburg'],
    'North Rhine-Westphalia': ['Cologne', 'Dusseldorf', 'Dortmund', 'Essen'],
    'Baden-Wurttemberg': ['Stuttgart', 'Mannheim', 'Karlsruhe'],
    Hesse: ['Frankfurt', 'Wiesbaden', 'Kassel'],
    Saxony: ['Dresden', 'Leipzig'],
    'Lower Saxony': ['Hanover', 'Braunschweig'],
  },
};

function cooldownInfo(lastChanged?: string | null) {
  if (!lastChanged) return { locked: false, daysLeft: 0 };
  const daysSince = (Date.now() - new Date(lastChanged).getTime()) / (1000 * 60 * 60 * 24);
  if (daysSince >= COOLDOWN_DAYS) return { locked: false, daysLeft: 0 };
  return { locked: true, daysLeft: Math.ceil(COOLDOWN_DAYS - daysSince) };
}

function Avatar({ url, name }: { url?: string; name?: string }) {
  // Gated reveal (2026-12-15): a CSS background of the full-size photo
  // painted top-to-bottom on slow connections. Letter shows while the
  // photo downloads; the whole photo fades in at once when ready.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { setLoaded(false); }, [url]);
  return (
    <div className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-slate-200 text-2xl font-semibold text-slate-600">
      {name?.[0]?.toUpperCase() || '?'}
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" draggable={false} ref={(el) => { if (el?.complete && el.naturalWidth > 0) setLoaded(true); }} onLoad={() => setLoaded(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`} />
      )}
    </div>
  );
}

export default function SettingsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({
    username: '', displayName: '', bio: '', gender: '', website: '', phone: '', province: '', city: '', country: '',
  });
  const [avatarUrl, setAvatarUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [coverLoaded, setCoverLoaded] = useState(false);
  useEffect(() => { setCoverLoaded(false); }, [coverUrl]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [contactsPrivacy, setContactsPrivacy] = useState<{ contactDiscoverable: boolean; findByEmail: boolean } | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      // Country-feed fix 2026-11-02: stored values may be a full name
      // (old) or a code (new); the select now stores the code.
      const storedCountry = user.country || '';
      const countryCode = COUNTRIES.find((c) => c.name === storedCountry)?.code || storedCountry;
      setForm({
        username: user.username || '',
        displayName: user.displayName || '',
        bio: user.bio || '',
        gender: user.gender || '',
        website: user.website || '',
        phone: user.phone || '',
        province: user.province || '',
        city: user.city || '',
        country: countryCode,
      });
      setAvatarUrl(user.profilePictureUrl || '');
      setCoverUrl(user.coverPhotoUrl || '');
    }
  }, [user]);

  useEffect(() => {
    if (user) getContactsPrivacy().then((p) => { if (p) setContactsPrivacy(p); });
  }, [user]);

  async function toggleContactsPrivacy(key: 'contactDiscoverable' | 'findByEmail') {
    if (!contactsPrivacy) return;
    const next = { ...contactsPrivacy, [key]: !contactsPrivacy[key] };
    setContactsPrivacy(next);
    const saved = await updateContactsPrivacy({ [key]: next[key] });
    if (!saved) {
      setContactsPrivacy(contactsPrivacy);
      setToast({ message: 'Could not save. Please try again.', type: 'error' });
    } else {
      setContactsPrivacy(saved);
    }
  }

  const countryName = COUNTRIES.find((c) => c.code === form.country)?.name || form.country;
  const provinceMap = PROVINCES_BY_COUNTRY[countryName];
  const provinceOptions = provinceMap ? Object.keys(provinceMap) : [];
  const cityOptions = provinceMap?.[form.province] || [];
  const usernameLock = cooldownInfo(user?.usernameChangedAt);
  const nameLock = cooldownInfo(user?.displayNameChangedAt);

  async function handleUpload(file: File, type: 'avatar' | 'cover') {
    setUploading(true);
    const formData = new FormData();
    formData.append('image', await compressImageFile(file));
    const res = await fetch(`${API_URL}/api/upload/${type}`, { method: 'POST', credentials: 'include', body: formData });
    const result = await res.json();
    setUploading(false);
    if (!result.success) { setToast({ message: result.error.message, type: 'error' }); return; }
    if (type === 'avatar') setAvatarUrl(result.data.profilePictureUrl);
    else setCoverUrl(result.data.coverPhotoUrl);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const result = await updateProfile(form as any);
    setSaving(false);
    if (!result.success) { setToast({ message: result.error.message, type: 'error' }); return; }
    setToast({ message: 'Profile updated successfully.', type: 'success' });
  }

  if (loading) return <div className="flex justify-center py-10" role="status" aria-label="Loading settings"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" /></div>;
  if (!user) return <GuestGate title="Settings need an account" message="Sign in to change your settings." />;

  return (
    <div className="mx-auto max-w-md px-4 pb-8">
      <div
        className="relative -mx-4 h-32 cursor-pointer overflow-hidden bg-slate-200"
        onClick={() => coverInputRef.current?.click()}
      >
        {/* Gated reveal: a CSS background paints top-to-bottom while
            downloading; this img stays hidden until fully loaded. */}
        {coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverUrl} alt="" draggable={false} ref={(el) => { if (el?.complete && el.naturalWidth > 0) setCoverLoaded(true); }} onLoad={() => setCoverLoaded(true)}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${coverLoaded ? 'opacity-100' : 'opacity-0'}`} />
        )}
        <div className="absolute inset-0 flex items-center justify-center bg-black/20 text-sm text-white">
          {uploading ? 'Uploading...' : 'Tap to change cover photo'}
        </div>
        <input ref={coverInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0], 'cover')} />
      </div>

      <div className="relative z-0 -mt-10 mb-4 flex justify-center">
        <div onClick={() => avatarInputRef.current?.click()} className="cursor-pointer">
          <Avatar url={avatarUrl} name={form.displayName} />
        </div>
        <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0], 'avatar')} />
      </div>

      <h1 className="mb-4 text-xl font-semibold">Edit Profile</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm text-slate-600">Username</label>
          <input
            value={form.username}
            disabled={usernameLock.locked}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            className="w-full rounded-lg border px-4 py-2 disabled:bg-slate-100 disabled:text-slate-400"
          />
          {usernameLock.locked && (
            <p className="mt-1 text-xs text-slate-400">You can change this again in {usernameLock.daysLeft} day(s).</p>
          )}
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-600">Full Name</label>
          <input
            value={form.displayName}
            disabled={nameLock.locked}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            className="w-full rounded-lg border px-4 py-2 disabled:bg-slate-100 disabled:text-slate-400"
          />
          {nameLock.locked && (
            <p className="mt-1 text-xs text-slate-400">You can change this again in {nameLock.daysLeft} day(s).</p>
          )}
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-600">Bio</label>
          <textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} maxLength={300} className="w-full rounded-lg border px-4 py-2" rows={3} />
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-600">Gender</label>
          <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="w-full rounded-lg border px-4 py-2">
            <option value="">Select</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="custom">Custom</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-600">Country</label>
          <select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value, province: '', city: '' })} className="w-full rounded-lg border px-4 py-2">
            <option value="">Select your country</option>
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-600">Province</label>
          {provinceOptions.length > 0 ? (
            <select value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value, city: '' })} className="w-full rounded-lg border px-4 py-2">
              <option value="">Select</option>
              {form.province && !provinceOptions.includes(form.province) && (<option value={form.province}>{form.province}</option>)}
              {provinceOptions.map((p) => (<option key={p} value={p}>{p}</option>))}
            </select>
          ) : (
            <input value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} placeholder="Province / State" className="w-full rounded-lg border px-4 py-2" />
          )}
        </div>
        {(form.province || provinceOptions.length === 0) && (
          <div>
            <label className="mb-1 block text-sm text-slate-600">City</label>
            {cityOptions.length > 0 ? (
              <select value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full rounded-lg border px-4 py-2">
                <option value="">Select</option>
                {form.city && !cityOptions.includes(form.city) && (<option value={form.city}>{form.city}</option>)}
                {cityOptions.map((c) => (<option key={c} value={c}>{c}</option>))}
              </select>
            ) : (
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" className="w-full rounded-lg border px-4 py-2" />
            )}
          </div>
        )}
        <div>
          <label className="mb-1 block text-sm text-slate-600">Website</label>
          <input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://" className="w-full rounded-lg border px-4 py-2" />
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-600">Contact Number</label>
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border px-4 py-2" />
        </div>



        <button type="submit" disabled={saving} className="w-full rounded-lg bg-slate-900 py-2 font-medium text-white disabled:opacity-50">
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>

      {contactsPrivacy && (
        <div className="mt-8 space-y-4">
          <h2 className="text-lg font-semibold">Contacts</h2>
          <label className="flex items-center justify-between gap-4">
            <span className="text-sm">Let contacts find me by name</span>
            <input type="checkbox" checked={contactsPrivacy.contactDiscoverable} onChange={() => toggleContactsPrivacy('contactDiscoverable')} className="h-5 w-5" />
          </label>
          <label className="flex items-center justify-between gap-4">
            <span className="text-sm">Let contacts find me by email</span>
            <input type="checkbox" checked={contactsPrivacy.findByEmail} onChange={() => toggleContactsPrivacy('findByEmail')} className="h-5 w-5" />
          </label>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
