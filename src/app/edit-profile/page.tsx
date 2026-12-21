'use client';
import WholeImage from '@/components/WholeImage';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import GuestGate from '@/components/GuestGate';
import { fetchUserProfile, updateProfile, updateAvatar, updateCover } from '@/lib/api/userApi';
import Avatar from '@/components/Avatar';
import Toast from '@/components/Toast';

const INTRO_PRIVACY_DEFAULTS: Record<string, boolean> = {
  category: true, relationshipStatus: true, location: true, dateOfBirth: true, gender: true, website: true,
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

// Crop section (owner order 2026-12-20), Facebook-normal style: the
// whole photo stays visible on a black stage. Only the part inside
// the frame — a circle for the profile photo, the wide frame for the
// cover — is bright; everything outside the frame is dimmed, and a
// thirds grid sits inside the frame. Drag moves the photo, pinch
// (or mouse wheel / double-tap) zooms it. No zoom slider, like
// Facebook. Done exports only the framed part as a JPEG.
type CropTarget = 'avatar' | 'cover';

function PhotoCropper({ target, file, uploading, onCancel, onDone }: {
  target: CropTarget;
  file: File;
  uploading: boolean;
  onCancel: () => void;
  onDone: (cropped: File) => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [url] = useState(() => URL.createObjectURL(file));
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [stage, setStage] = useState<{ w: number; h: number } | null>(null);
  // view.x/view.y: photo top-left relative to the frame top-left.
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; midX: number; midY: number; view: { zoom: number; x: number; y: number } } | null>(null);
  const centredRef = useRef(false);

  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  // Measure the stage (it is responsive) and keep measuring on resize.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStage((prev) => {
      const next = { w: el.clientWidth, h: el.clientHeight };
      return prev && prev.w === next.w && prev.h === next.h ? prev : next;
    });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Frame geometry, centred on the stage.
  const frame = stage
    ? target === 'avatar'
      ? (() => { const s = Math.max(160, Math.min(stage.w - 48, stage.h - 48, 340)); return { w: s, h: s }; })()
      : (() => { const w = Math.max(240, Math.min(stage.w - 32, (stage.h - 48) * (851 / 315), 560)); return { w, h: w * (315 / 851) }; })()
    : null;
  const frameX = stage && frame ? (stage.w - frame.w) / 2 : 0;
  const frameY = stage && frame ? (stage.h - frame.h) / 2 : 0;

  const baseScale = natural && frame ? Math.max(frame.w / natural.w, frame.h / natural.h) : 0;
  const dispW = natural ? natural.w * baseScale * view.zoom : 0;
  const dispH = natural ? natural.h * baseScale * view.zoom : 0;

  function clampView(next: { zoom: number; x: number; y: number }) {
    if (!natural || !frame) return next;
    const zoom = Math.min(4, Math.max(1, next.zoom));
    const w = natural.w * baseScale * zoom;
    const h = natural.h * baseScale * zoom;
    // The photo must always cover the whole frame: no empty gap inside.
    return {
      zoom,
      x: Math.min(0, Math.max(frame.w - w, next.x)),
      y: Math.min(0, Math.max(frame.h - h, next.y)),
    };
  }

  // Centre the photo when it first loads; clamp it again on resize.
  useEffect(() => {
    if (!natural || !frame) return;
    if (!centredRef.current) {
      centredRef.current = true;
      setView(clampView({
        zoom: 1,
        x: (frame.w - natural.w * baseScale) / 2,
        y: (frame.h - natural.h * baseScale) / 2,
      }));
    } else {
      setView((v) => clampView(v));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [natural, stage?.w, stage?.h]);

  // Zoom around a stage point (pinch midpoint / cursor / frame centre),
  // so the photo point under the fingers stays under the fingers.
  function zoomAt(nextZoom: number, stageX: number, stageY: number, from = viewRef.current) {
    const zoom = Math.min(4, Math.max(1, nextZoom));
    const anchorX = stageX - frameX;
    const anchorY = stageY - frameY;
    const ratio = zoom / from.zoom;
    setView(clampView({
      zoom,
      x: anchorX - (anchorX - from.x) * ratio,
      y: anchorY - (anchorY - from.y) * ratio,
    }));
  }

  function stagePoint(e: React.PointerEvent | React.MouseEvent | React.WheelEvent) {
    const rect = stageRef.current?.getBoundingClientRect();
    return { x: e.clientX - (rect?.left || 0), y: e.clientY - (rect?.top || 0) };
  }

  function onPointerDown(e: React.PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
        view: viewRef.current,
      };
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const start = pinchRef.current;
      if (start.dist <= 0) return;
      const rect = stageRef.current?.getBoundingClientRect();
      // Zoom around where the pinch started, then follow the
      // midpoint if the two fingers also move together.
      const zoom = Math.min(4, Math.max(1, start.view.zoom * (dist / start.dist)));
      const anchorX = start.midX - (rect?.left || 0) - frameX;
      const anchorY = start.midY - (rect?.top || 0) - frameY;
      const ratio = zoom / start.view.zoom;
      setView(clampView({
        zoom,
        x: anchorX - (anchorX - start.view.x) * ratio + ((a.x + b.x) / 2 - start.midX),
        y: anchorY - (anchorY - start.view.y) * ratio + ((a.y + b.y) / 2 - start.midY),
      }));
      return;
    }
    if (pointersRef.current.size === 1) {
      setView((v) => clampView({ ...v, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y }));
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
  }

  async function handleDone() {
    if (!natural || !frame || uploading) return;
    const scale = baseScale * view.zoom;
    const sx = -view.x / scale;
    const sy = -view.y / scale;
    const sw = frame.w / scale;
    const sh = frame.h / scale;
    const outW = target === 'avatar' ? 800 : 1600;
    const outH = Math.round(outW * (frame.h / frame.w));
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) return;
    onDone(new File([blob], target === 'avatar' ? 'profile-photo.jpg' : 'cover-photo.jpg', { type: 'image/jpeg' }));
  }

  // Dim everything outside the frame: full-stage rect with the frame
  // shape cut out of it (even-odd fill).
  const dimPath = stage && frame
    ? target === 'avatar'
      ? `M0 0H${stage.w}V${stage.h}H0Z M${frameX + frame.w / 2} ${frameY} a${frame.w / 2} ${frame.h / 2} 0 1 0 0.001 0Z`
      : `M0 0H${stage.w}V${stage.h}H0Z M${frameX + 16} ${frameY}H${frameX + frame.w - 16}a16 16 0 0 1 16 16V${frameY + frame.h - 16}a16 16 0 0 1-16 16H${frameX + 16}a16 16 0 0 1-16-16V${frameY + 16}a16 16 0 0 1 16-16Z`
    : '';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="flex items-center justify-between px-4 py-3">
        <button type="button" onClick={onCancel} disabled={uploading} className="text-sm font-medium text-white disabled:opacity-50">
          Cancel
        </button>
        <p className="text-sm font-semibold text-white">{target === 'avatar' ? 'Profile photo' : 'Cover photo'}</p>
        <button
          type="button"
          onClick={handleDone}
          disabled={uploading || !natural}
          className="rounded-full bg-[#1877F2] px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {uploading ? 'Uploading...' : 'Done'}
        </button>
      </div>

      <div
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(e) => { const p = stagePoint(e); zoomAt(viewRef.current.zoom * Math.exp(-e.deltaY * 0.0015), p.x, p.y); }}
        onDoubleClick={(e) => { const p = stagePoint(e); zoomAt(viewRef.current.zoom > 1.05 ? 1 : 2, p.x, p.y); }}
        className="relative flex-1 touch-none select-none overflow-hidden"
      >
        {/* Whole photo, not clipped to the frame: the part outside
            the frame stays visible under the dim layer below. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <WholeImage
          src={url}
          alt=""
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="pointer-events-none absolute max-w-none"
          style={natural && frame
            ? { width: dispW, height: dispH, left: frameX + view.x, top: frameY + view.y }
            : { inset: 0, width: '100%', height: '100%', objectFit: 'contain' }}
        />

        {stage && frame && (
          <>
            <svg className="pointer-events-none absolute inset-0" width={stage.w} height={stage.h} aria-hidden="true">
              <path d={dimPath} fill="rgba(0,0,0,0.6)" fillRule="evenodd" />
            </svg>
            {/* Frame outline + thirds grid, clipped to the frame shape. */}
            <div
              className={`pointer-events-none absolute overflow-hidden border-2 border-white/90 ${
                target === 'avatar' ? 'rounded-full' : 'rounded-2xl'
              }`}
              style={{ left: frameX, top: frameY, width: frame.w, height: frame.h }}
            >
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
            </div>
          </>
        )}
      </div>

      <div className="px-8 pb-10 pt-3">
        <p className="text-center text-xs text-white/70">Drag to move. Pinch to zoom.</p>
      </div>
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
    relationshipStatus: '',
    facebook: '',
    instagram: '',
    youtube: '',
    tiktok: '',
  });
  const [privacy, setPrivacy] = useState<Record<string, boolean>>(INTRO_PRIVACY_DEFAULTS);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [crop, setCrop] = useState<{ target: CropTarget; file: File } | null>(null);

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
          relationshipStatus: intro.relationshipStatus || '',
          facebook: intro.facebook || '',
          instagram: intro.instagram || '',
          youtube: intro.youtube || '',
          tiktok: intro.tiktok || '',
        });
        setPrivacy({ ...INTRO_PRIVACY_DEFAULTS, ...(u.introPrivacy || {}) });
        setAvatarUrl(u.profilePictureUrl || '');
        setCoverUrl(u.coverPhotoUrl || '');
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

  // Profile/cover photo change (owner order 2026-12-20): picking a
  // photo opens the crop section first so the user sets the fit;
  // Done uploads the cropped photo through the same system as the
  // own-profile page — updateAvatar/updateCover compress the file and
  // POST to /api/users/me/avatar|cover, then notify auth listeners so
  // the new photo shows everywhere at once. Uploads save immediately;
  // they are not part of the Save Changes form below.
  function handlePhotoPick(target: CropTarget) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        setToast({ message: target === 'avatar' ? 'Photo is too large. Maximum size is 5MB.' : 'Cover photo is too large. Maximum size is 5MB.', type: 'error' });
        return;
      }
      setCrop({ target, file });
    };
  }

  async function handleCropDone(cropped: File) {
    if (!crop) return;
    const target = crop.target;
    const setUploading = target === 'avatar' ? setUploadingAvatar : setUploadingCover;
    setUploading(true);
    try {
      const result = target === 'avatar' ? await updateAvatar(cropped) : await updateCover(cropped);
      if (result.success) {
        if (target === 'avatar') setAvatarUrl(result.data.user.profilePictureUrl || '');
        else setCoverUrl(result.data.user.coverPhotoUrl || '');
        setCrop(null);
        setToast({ message: target === 'avatar' ? 'Profile photo updated.' : 'Cover photo updated.', type: 'success' });
      } else {
        setToast({ message: result.error?.message || 'Could not update photo.', type: 'error' });
      }
    } catch {
      setToast({ message: 'Could not update photo. Please try again.', type: 'error' });
    } finally {
      setUploading(false);
    }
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
        relationshipStatus: form.relationshipStatus || null,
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
          <div className="relative h-36 overflow-hidden rounded-2xl bg-slate-200">
            {coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <WholeImage src={coverUrl} alt="Cover photo" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: 'url(/images/default-cover.svg)' }} />
            )}
            <input ref={coverInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoPick('cover')} />
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              disabled={uploadingCover}
              className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              {uploadingCover ? 'Uploading...' : 'Edit cover'}
            </button>
          </div>
          <div className="relative z-10 -mt-10 ml-4 h-20 w-20">
            <div className="h-20 w-20 overflow-hidden rounded-full border-4 border-white bg-slate-200">
              <Avatar url={avatarUrl} name={form.displayName || currentUser.username} px={72} />
            </div>
            <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoPick('avatar')} />
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={uploadingAvatar}
              aria-label="Change profile photo"
              className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-slate-900 text-white disabled:opacity-50"
            >
              {uploadingAvatar ? (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              )}
            </button>
          </div>
        </div>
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
            <label className={labelCls}>Province</label>
            <input value={form.province} onChange={set('province')} maxLength={50} placeholder="Province" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>City</label>
            <input value={form.city} onChange={set('city')} maxLength={50} placeholder="City" className={inputCls} />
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

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">Relationship status</label>
              <PrivacyToggle isPublic={!!privacy.relationshipStatus} onChange={togglePrivacy('relationshipStatus')} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(['Single', 'Married'] as const).map((status) => {
                const selected = form.relationshipStatus === status;
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setForm((prev) => ({ ...prev, relationshipStatus: selected ? '' : status }))}
                    className={`h-[52px] rounded-[10px] border text-sm font-medium ${
                      selected
                        ? 'border-[#1877F2] bg-blue-50 text-[#1877F2]'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    {status}
                  </button>
                );
              })}
            </div>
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

      {crop && (
        <PhotoCropper
          target={crop.target}
          file={crop.file}
          uploading={crop.target === 'avatar' ? uploadingAvatar : uploadingCover}
          onCancel={() => setCrop(null)}
          onDone={handleCropDone}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
