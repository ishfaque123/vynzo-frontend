'use client';
import SharedAvatar from '@/components/Avatar';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import { takePendingComposeImage } from '@/lib/pendingComposeImage';
import { startPendingPostUpload } from '@/lib/pendingPostUpload';
import { setPendingReelVideo } from '@/lib/pendingReelVideo';
import { fetchReelsConfig, fetchMyReelStatus } from '@/lib/api/reelApi';
import { fetchMyPostStatus } from '@/lib/api/postApi';
import LimitCompleteCard from '@/components/LimitCompleteCard';
import { compressImageFile } from '@/lib/compressImage';

const API_URL = process.env.NEXT_PUBLIC_API_URL;
const MAX_LENGTH = 200;
const MAX_TAGS = 2;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const BACKGROUND_OPTIONS = [
  { value: 'sunset' as const, label: 'Sunset', className: 'bg-gradient-to-br from-orange-400 via-pink-500 to-purple-600' },
  { value: 'ocean' as const, label: 'Ocean', className: 'bg-gradient-to-br from-cyan-400 via-blue-500 to-indigo-600' },
  { value: 'violet' as const, label: 'Violet', className: 'bg-gradient-to-br from-violet-500 via-fuchsia-500 to-pink-500' },
  { value: 'mint' as const, label: 'Mint', className: 'bg-gradient-to-br from-emerald-300 via-teal-400 to-cyan-500' },
  { value: 'peach' as const, label: 'Peach', className: 'bg-gradient-to-br from-yellow-300 via-orange-400 to-rose-500' },
  { value: 'night' as const, label: 'Night', className: 'bg-gradient-to-br from-slate-700 via-slate-900 to-black' },
  { value: 'rose' as const, label: 'Rose', className: 'bg-gradient-to-br from-rose-400 via-red-500 to-pink-600' },
  { value: 'sky' as const, label: 'Sky', className: 'bg-gradient-to-br from-sky-300 via-blue-400 to-indigo-500' },
];

function BackIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="20" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
    </svg>
  );
}
function CloseIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="6" y1="6" x2="18" y2="18" /><line x1="6" y1="18" x2="18" y2="6" />
    </svg>
  );
}
function ImageIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
    </svg>
  );
}
function RemoveIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <line x1="6" y1="6" x2="18" y2="18" /><line x1="6" y1="18" x2="18" y2="6" />
    </svg>
  );
}
function VideoIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" />
    </svg>
  );
}
function VideoNotice({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-5" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <p className="mb-4 text-sm leading-6 text-slate-700">{message}</p>
        <button type="button" onClick={onClose} className="w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">OK</button>
      </div>
    </div>
  );
}
function LocationIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" />
    </svg>
  );
}
function TagIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="9" cy="8" r="3" /><path d="M2 20c0-3.3 3-5.5 7-5.5s7 2.2 7 5.5" /><circle cx="18" cy="7" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}
function GlobeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 010 18 14 14 0 010-18z" />
    </svg>
  );
}
function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" />
    </svg>
  );
}
function CommentIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 11.5a8.4 8.4 0 01-9 8.5 8.8 8.8 0 01-4.1-1L3 20l1.5-4.2A8.3 8.3 0 013 11.5 8.5 8.5 0 0112 3a8.5 8.5 0 019 8.5z" />
    </svg>
  );
}
function FeelingIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" /><path d="M8 14s1.5 2 4 2 4-2 4-2" />
      <circle cx="9" cy="10" r="0.5" fill="currentColor" /><circle cx="15" cy="10" r="0.5" fill="currentColor" />
    </svg>
  );
}
function ChevronDownIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}
function Avatar({ url, name, size = 10 }: { url?: string; name?: string; size?: number }) {
  return <SharedAvatar url={url} name={name} px={size === 10 ? 40 : 32} />;
}

const FEELING_OPTIONS = ['Happy', 'Loved', 'Excited', 'Grateful', 'Blessed', 'Relaxed'];

const COMMENT_AUDIENCE_OPTIONS = [
  { value: 'everyone' as const, label: 'Everyone', desc: 'Anyone can comment' },
  { value: 'followers' as const, label: 'Followers', desc: 'Only your followers can comment' },
  { value: 'only_me' as const, label: 'Only me', desc: 'Comments are disabled for everyone else' },
];

const AUDIENCE_OPTIONS = [
  { value: 'public' as const, label: 'Public', desc: 'Anyone on Frianzo', icon: <GlobeIcon /> },
  { value: 'private' as const, label: 'Only me', desc: 'Only you can see this', icon: <LockIcon /> },
];

function ComposeForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [content, setContent] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [backgroundStyle, setBackgroundStyle] = useState<typeof BACKGROUND_OPTIONS[number]['value'] | null>(null);
  const [backgroundPickerOpen, setBackgroundPickerOpen] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Daily upload limit (owner order 2026-11-30): when the user hits the
  // 1/day limit and tries again, show the "Limit Complete" card — title
  // plus one line naming the limit — instead of plain error text.
  // 'post' renders inline where the submit banner was; 'reel' renders
  // as a centred card, where the video notice was.
  const [limitCard, setLimitCard] = useState<'post' | 'reel' | null>(null);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [videoNotice, setVideoNotice] = useState<string | null>(null);
  const [location, setLocation] = useState<string | null>(null);
  const [feeling, setFeeling] = useState<string | null>(null);
  const [feelingPickerOpen, setFeelingPickerOpen] = useState(false);
  // Feeling is appended to the post text, so it counts toward the limit.
  // Never slice it off silently: over the limit, Post stays disabled and
  // the counter shows the real total in red.
  const feelingSuffix = feeling ? `— feeling ${feeling.toLowerCase()}` : '';
  const finalContent = [content.trim(), feelingSuffix].filter(Boolean).join(' ');
  const overLimit = finalContent.length > MAX_LENGTH;
  const [locatingGps, setLocatingGps] = useState(false);

  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [audiencePickerOpen, setAudiencePickerOpen] = useState(false);
  const [commentAudience, setCommentAudience] = useState<'everyone' | 'followers' | 'only_me'>('everyone');
  const [commentAudiencePickerOpen, setCommentAudiencePickerOpen] = useState(false);

  const [taggedUsers, setTaggedUsers] = useState<{ id: string; displayName: string; username: string; profilePictureUrl?: string }[]>([]);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);
  const [tagQuery, setTagQuery] = useState('');
  const [tagResults, setTagResults] = useState<any[]>([]);
  const [tagSearching, setTagSearching] = useState(false);
  const tagSearchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tagSearchAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (tagSearchTimer.current) clearTimeout(tagSearchTimer.current);
      if (tagSearchAbort.current) tagSearchAbort.current.abort();
    };
  }, []);

  // Scrolling inside Create post must never trigger the browser's
  // pull-to-refresh spinner reload: when the inner scroll area hits
  // its top, the gesture was chaining to the page and reloading the
  // composer (owner 2027-01-02). Block overscroll on html/body while
  // this page is open and restore the previous values on leave, so
  // the rest of the app keeps its normal behaviour.
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overscrollBehavior;
    const prevBody = body.style.overscrollBehavior;
    html.style.overscrollBehavior = 'none';
    body.style.overscrollBehavior = 'none';
    return () => {
      html.style.overscrollBehavior = prevHtml;
      body.style.overscrollBehavior = prevBody;
    };
  }, []);

  useEffect(() => {
    const pending = takePendingComposeImage();
    if (pending) {
      (async () => {
        const light = await compressImageFile(pending);
        if (light.size > MAX_IMAGE_SIZE) {
          setVideoNotice('Photo is too large. Please choose a photo smaller than 5 MB.');
          return;
        }
        setImage(light);
        setImagePreview(URL.createObjectURL(light));
      })();
    }
  }, []);

  // Content shared from the Android share sheet: the native app stages the
  // file and serves it at /__share/<token> (?share=<token>&name=<name>), or
  // passes shared text via ?shared_text=. Attach it using the same flows as
  // a manually picked file.
  useEffect(() => {
    const sharedText = searchParams.get('shared_text');
    if (sharedText) {
      setContent((prev) => (prev ? prev : sharedText));
    }
    const token = searchParams.get('share');
    if (!token) return;
    const name = searchParams.get('name') || 'shared';
    let cancelled = false;
    fetch(`/__share/${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (cancelled || !blob || blob.size === 0) return;
        const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
        if ((blob.type || '').startsWith('video/')) {
          handleVideoPicked(file);
        } else {
          handlePickImage(file);
        }
      })
      .catch(() => {
        // If the staged file is gone, just open a blank composer.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [content]);

  async function handlePickImage(file: File) {
    const light = await compressImageFile(file);
    if (light.size > MAX_IMAGE_SIZE) {
      setVideoNotice('Photo is too large. Please choose a photo smaller than 5 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImage(light);
    setBackgroundStyle(null);
    setImagePreview(URL.createObjectURL(light));
  }
  async function handleVideoPicked(file: File) {
    if (!file.type.startsWith('video/')) {
      setVideoNotice('Please select a video file.');
      return;
    }
    const [config, status] = await Promise.all([fetchReelsConfig(), fetchMyReelStatus()]);
    const enabled = !!(config.success && config.data?.enabled);
    if (!enabled) {
      setVideoNotice('Video reels are not available right now.');
      return;
    }
    const remaining = status.success ? Number(status.data?.remaining) : 0;
    if (!Number.isFinite(remaining) || remaining <= 0) {
      setLimitCard('reel');
      return;
    }
    const maxDuration = Number(config.data?.maxDurationSec) > 0 ? Number(config.data.maxDurationSec) : 60;

    const objectUrl = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      const duration = probe.duration;
      URL.revokeObjectURL(objectUrl);
      probe.removeAttribute('src');
      probe.load();
      if (!Number.isFinite(duration) || duration <= 0) {
        setVideoNotice('Could not read the video duration. Please choose another video.');
        return;
      }
      if (duration > maxDuration) {
        setVideoNotice(`Reels must be ${maxDuration} seconds or shorter.`);
        return;
      }
      setPendingReelVideo(file, duration);
      router.push('/reels/new');
    };
    probe.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      probe.removeAttribute('src');
      probe.load();
      setPendingReelVideo(file, 0); router.push('/reels/new');
    };
    probe.src = objectUrl;
  }

  function handleUseLocation() {
    if (locatingGps) return;
    setLocatingGps(true);

    const fail = (message: string) => {
      setLocatingGps(false);
      setVideoNotice(message);
    };
    const reverse = async (latitude: number, longitude: number) => {
      try {
        const res = await fetch(`${API_URL}/api/geo/reverse?lat=${latitude}&lng=${longitude}`, { credentials: 'include' });
        const result = await res.json();
        if (result.success && result.data.location) {
          setLocation(result.data.location);
          setLocatingGps(false);
        } else {
          fail('Could not find your location. Please try again.');
        }
      } catch {
        fail('Could not find your location. Please try again.');
      }
    };

    // Android app v27+: native GPS bridge (real device location, no
    // typing). Older app / browser: standard web geolocation.
    const native = (window as any).FrianzoNative;
    if (native && typeof native.requestLocation === 'function') {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        window.removeEventListener('frianzo-location', onNativeLocation as EventListener);
        fail('Could not find your location. Please try again.');
      }, 25000);
      const onNativeLocation = (event: CustomEvent) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        window.removeEventListener('frianzo-location', onNativeLocation as EventListener);
        const detail = event.detail || {};
        if (typeof detail.lat === 'number' && typeof detail.lng === 'number') {
          reverse(detail.lat, detail.lng);
        } else if (detail.error === 'gps_off') {
          fail('Device location is off. Turn it on, then tap Location again.');
        } else if (detail.error === 'denied' || detail.error === 'denied_settings') {
          fail('Location permission is off. Allow location for Frianzo, then tap Location again.');
        } else {
          fail('Could not find your location. Please try again.');
        }
      };
      window.addEventListener('frianzo-location', onNativeLocation as EventListener);
      native.requestLocation();
      return;
    }

    if (!navigator.geolocation) {
      fail('Location is not available on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => { reverse(pos.coords.latitude, pos.coords.longitude); },
      () => {
        fail('Location permission is off. Allow location, then tap Location again.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }
  function removeLocation() {
    setLocation(null);
  }

  function removeImage() {
    setImage(null);
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleTagSearch(q: string) {
    setTagQuery(q);
    if (tagSearchTimer.current) clearTimeout(tagSearchTimer.current);
    if (tagSearchAbort.current) tagSearchAbort.current.abort();
    if (!q.trim()) {
      setTagResults([]);
      setTagSearching(false);
      return;
    }
    setTagSearching(true);
    tagSearchTimer.current = setTimeout(async () => {
      const controller = new AbortController();
      tagSearchAbort.current = controller;
      try {
        const res = await fetch(`${API_URL}/api/users/search?q=${encodeURIComponent(q)}`, { credentials: 'include', signal: controller.signal });
        const result = await res.json();
        if (result.success) setTagResults(result.data.users);
      } catch (err: any) {
        if (err?.name !== 'AbortError') console.error('tag search failed', err);
      } finally {
        if (tagSearchAbort.current === controller) {
          setTagSearching(false);
          tagSearchAbort.current = null;
        }
      }
    }, 300);
  }
  function addTag(u: any) {
    if (taggedUsers.length >= MAX_TAGS || taggedUsers.some((t) => t.id === u.id) || u.id === user?.id) return;
    setTaggedUsers((prev) => [...prev, { id: u.id, displayName: u.displayName, username: u.username, profilePictureUrl: u.profilePictureUrl }]);
  }
  function removeTag(id: string) {
    setTaggedUsers((prev) => prev.filter((t) => t.id !== id));
  }
  function closeTagPicker() {
    setTagPickerOpen(false);
    setTagQuery('');
    setTagResults([]);
  }

  function handleClose() {
    if (submitting) return;
    if (content.trim() || image || taggedUsers.length > 0 || feeling) {
      setDiscardConfirmOpen(true);
      return;
    }
    router.back();
  }

  async function handleSubmit() {
    if ((!content.trim() && !image && !feeling) || submitting || overLimit) return;

    setSubmitError(null);

    // Daily post limit (owner order 2026-11-30): check before starting
    // the background upload, mirroring the reel pre-check in
    // handleVideoPicked. A failed status fetch lets the post through
    // (fail open — the server enforces the limit anyway), so a status
    // blip never locks the user out of posting.
    const postStatus = await fetchMyPostStatus();
    const postRemaining = postStatus.success ? Number(postStatus.data?.remaining) : null;
    if (postRemaining !== null && (!Number.isFinite(postRemaining) || postRemaining <= 0)) {
      setLimitCard('post');
      return;
    }

    const formData = new FormData();
    formData.append('content', finalContent);
    formData.append('visibility', visibility);
    formData.append('commentAudience', commentAudience);
    if (backgroundStyle && !image) formData.append('backgroundStyle', backgroundStyle);
    formData.append('taggedUserIds', JSON.stringify(taggedUsers.map((t) => t.id)));
    if (location) formData.append('location', location);
    if (image) formData.append('image', image);

    // Facebook-style handoff: the Shell-level holder in
    // lib/pendingPostUpload runs the upload in the background (its
    // progress shows in the Shell posting bar), and the user goes
    // straight to the feed instead of waiting on this page. The local
    // submitting flag stays as this composer's double-submit guard.
    setSubmitting(true);
    if (!startPendingPostUpload(formData, imagePreview)) {
      setSubmitting(false);
      setSubmitError('A post is already being published. Please wait for it to finish.');
      return;
    }
    router.push('/');
  }

  const currentAudience = AUDIENCE_OPTIONS.find((a) => a.value === visibility)!;
  const currentCommentAudience = COMMENT_AUDIENCE_OPTIONS.find((a) => a.value === commentAudience)!;

  return (
    <div className="mx-auto flex h-[100dvh] max-w-xl flex-col overflow-x-hidden overscroll-none">
      <div className="flex items-center gap-1 border-b px-2 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top,0px))]">
        <button onClick={handleClose} aria-label="Back" disabled={submitting} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-800 disabled:opacity-40">
          <BackIcon />
        </button>
        <h1 className="flex-1 text-xl font-bold text-slate-900">Create post</h1>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={(!content.trim() && !image && !feeling) || submitting || overLimit}
          className="flex h-11 shrink-0 items-center rounded-full px-3 text-base font-bold text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting ? 'Posting...' : 'Post'}
        </button>
      </div>

      {limitCard === 'post' && (
        <div className="mx-4 mt-3">
          <LimitCompleteCard kind="post" onClose={() => setLimitCard(null)} />
        </div>
      )}

      {submitError && (
        <div className="mx-4 mt-3 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0">
            <circle cx="12" cy="12" r="9" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span className="flex-1">{submitError}</span>
          <button type="button" onClick={() => setSubmitError(null)} aria-label="Dismiss error" className="shrink-0 text-red-400 hover:text-red-600">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="6" y1="6" x2="18" y2="18" /><line x1="6" y1="18" x2="18" y2="6" />
            </svg>
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        <div className="flex items-center gap-3">
          <Avatar url={user?.profilePictureUrl} name={user?.displayName} />
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-slate-900">{user?.displayName || user?.username}</p>
            <button
              type="button"
              onClick={() => setAudiencePickerOpen(true)}
              disabled={submitting}
              className="mt-1 flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 disabled:opacity-40"
            >
              {currentAudience.icon}
              {currentAudience.label}
              <ChevronDownIcon />
            </button>
          </div>
        </div>

        {feeling && (
          <p className="mt-2 text-sm text-slate-500">
            — feeling <span className="font-medium text-slate-700">{feeling.toLowerCase()}</span>
            <button type="button" onClick={() => setFeeling(null)} aria-label="Remove feeling" className="ml-1 text-slate-400">×</button>
          </p>
        )}

        {taggedUsers.length > 0 && (
          <p className="mt-2 text-sm text-slate-500">
            with{' '}
            {taggedUsers.map((t, i) => (
              <span key={t.id}>
                <span className="font-medium text-slate-700">{t.displayName}</span>
                <button type="button" onClick={() => removeTag(t.id)} className="ml-0.5 text-slate-400">×</button>
                {i < taggedUsers.length - 1 ? ', ' : ''}
              </span>
            ))}
          </p>
        )}

        {location && (
          <p className="mt-2 flex items-center gap-1 text-sm text-slate-500">
            <span className="text-slate-500"><LocationIcon /></span>
            <span className="font-medium text-slate-700">{location}</span>
            <button type="button" onClick={removeLocation} aria-label="Remove location" className="ml-0.5 text-slate-400">×</button>
          </p>
        )}

        {backgroundStyle && !image ? (
          <div className={`mt-3 flex min-h-56 items-center justify-center rounded-2xl p-6 text-center ${BACKGROUND_OPTIONS.find((b) => b.value === backgroundStyle)?.className}`}>
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value.slice(0, MAX_LENGTH))}
              placeholder="What's on your mind?"
              rows={4}
              maxLength={MAX_LENGTH}
              autoFocus
              disabled={submitting}
              className="w-full resize-none overflow-hidden border-none !bg-transparent p-0 text-center text-2xl font-bold text-white outline-none placeholder:text-white/70"
            />
          </div>
        ) : (
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value.slice(0, MAX_LENGTH))}
          placeholder="What's on your mind?"
          rows={5}
          maxLength={MAX_LENGTH}
          autoFocus
          disabled={submitting}
          className="mt-4 min-h-40 w-full resize-none overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-4 text-lg outline-none placeholder:text-slate-400"
        />
        )}

        {imagePreview && (
          <div className="relative mt-2 overflow-hidden rounded-xl">
            <img src={imagePreview} alt="" className="max-h-96 w-full object-cover" />
            {!submitting && (
              <button
                onClick={removeImage}
                aria-label="Remove photo"
                className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white"
              >
                <RemoveIcon />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="border-t px-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handlePickImage(e.target.files[0])}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="video/*"
          capture="environment"
          className="hidden"
          onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) handleVideoPicked(file); }}
        />
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={submitting}
            className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 px-1 py-2 text-[13px] font-bold sm:gap-2 sm:px-2 sm:text-sm text-slate-900 disabled:opacity-40"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-500 text-white"><ImageIcon /></span>
            Photo
          </button>
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={submitting}
            className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 px-1 py-2 text-[13px] font-bold sm:gap-2 sm:px-2 sm:text-sm text-slate-900 disabled:opacity-40"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white"><VideoIcon /></span>
            Reel
          </button>
          <button
            type="button"
            onClick={() => setFeelingPickerOpen(true)}
            disabled={submitting}
            className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 px-1 py-2 text-[13px] font-bold sm:gap-2 sm:px-2 sm:text-sm text-slate-900 disabled:opacity-40"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400 text-white"><FeelingIcon /></span>
            <span className="truncate">{feeling || 'Feeling'}</span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setBackgroundPickerOpen(true)}
            disabled={submitting || !!image}
            aria-label="Add text background"
            className="flex h-9 items-center justify-center rounded-full border border-slate-200 px-3 text-sm font-bold text-slate-600 disabled:opacity-40"
          >
            Aa
          </button>
          <button
            type="button"
            onClick={() => setTagPickerOpen(true)}
            disabled={submitting || taggedUsers.length >= MAX_TAGS}
            aria-label="Tag people"
            className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-slate-200 px-3 text-sm font-medium text-slate-600 disabled:opacity-40"
          >
            <TagIcon /> Tag
          </button>
          <button
            type="button"
            onClick={handleUseLocation}
            disabled={submitting || locatingGps}
            aria-label="Add your location"
            className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-slate-200 px-3 text-sm font-medium text-slate-600 disabled:opacity-40"
          >
            {locatingGps ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" /> : <LocationIcon />} Location
          </button>
          <button
            type="button"
            onClick={() => setCommentAudiencePickerOpen(true)}
            disabled={submitting}
            className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-slate-200 px-3 text-sm font-medium text-slate-600 disabled:opacity-40"
          >
            <CommentIcon /> Comments: {currentCommentAudience.label}
          </button>
          <span className={`ml-auto text-xs ${overLimit ? "font-semibold text-red-600" : "text-slate-400"}`}>{finalContent.length}/{MAX_LENGTH}</span>
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={(!content.trim() && !image && !feeling) || submitting || overLimit}
          className="mt-3 w-full rounded-2xl bg-blue-600 py-3.5 text-base font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting ? 'Posting...' : 'Post'}
        </button>
      </div>

      {videoNotice && <VideoNotice message={videoNotice} onClose={() => setVideoNotice(null)} />}

      {limitCard === 'reel' && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-5" onClick={() => setLimitCard(null)}>
          <div className="w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <LimitCompleteCard kind="reel" onClose={() => setLimitCard(null)} />
          </div>
        </div>
      )}

      {feelingPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setFeelingPickerOpen(false)}>
          <div className="w-full max-w-xl rounded-t-2xl bg-white p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 text-center text-sm font-semibold text-slate-800">How are you feeling?</p>
            <div className="grid grid-cols-2 gap-2">
              {FEELING_OPTIONS.map((opt) => (
                <button key={opt} type="button" onClick={() => { setFeeling(opt); setFeelingPickerOpen(false); }} className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-left text-sm font-semibold text-slate-800 ${feeling === opt ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400 text-white"><FeelingIcon /></span>
                  {opt}
                </button>
              ))}
            </div>
            {feeling && (
              <button type="button" onClick={() => { setFeeling(null); setFeelingPickerOpen(false); }} className="mt-3 w-full rounded-xl border px-4 py-2 text-sm font-semibold text-slate-700">No feeling</button>
            )}
          </div>
        </div>
      )}

      {backgroundPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setBackgroundPickerOpen(false)}>
          <div className="w-full max-w-xl rounded-t-2xl bg-white p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 text-center text-sm font-semibold text-slate-800">Choose a background</p>
            <div className="grid grid-cols-4 gap-2">
              {BACKGROUND_OPTIONS.map((opt) => (
                <button key={opt.value} type="button" onClick={() => { setBackgroundStyle(opt.value); setBackgroundPickerOpen(false); }} className={`h-16 rounded-xl ${opt.className} ${backgroundStyle === opt.value ? 'ring-2 ring-blue-600 ring-offset-2' : ''}`} aria-label={opt.label} />
              ))}
            </div>
            <button type="button" onClick={() => { setBackgroundStyle(null); setBackgroundPickerOpen(false); }} className="mt-3 w-full rounded-xl border px-4 py-2 text-sm font-semibold text-slate-700">No background</button>
          </div>
        </div>
      )}

      {discardConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setDiscardConfirmOpen(false)}>
          <div className="w-full max-w-xl rounded-t-2xl bg-white p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <p className="mb-1 text-center text-base font-semibold text-slate-900">Discard post?</p>
            <p className="mb-4 text-center text-sm text-slate-500">Your photo and caption will be lost.</p>
            <button type="button" onClick={() => { setDiscardConfirmOpen(false); router.back(); }} className="w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white">Discard</button>
            <button type="button" onClick={() => setDiscardConfirmOpen(false)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700">Keep editing</button>
          </div>
        </div>
      )}

      {audiencePickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setAudiencePickerOpen(false)}>
          <div className="w-full max-w-xl rounded-t-2xl bg-white p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 text-center text-sm font-semibold text-slate-800">Who can see this post?</p>
            <div className="space-y-1">
              {AUDIENCE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => { setVisibility(opt.value); setAudiencePickerOpen(false); }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left ${visibility === opt.value ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                >
                  <span className="text-slate-600">{opt.icon}</span>
                  <span>
                    <span className="block text-sm font-medium text-slate-900">{opt.label}</span>
                    <span className="block text-xs text-slate-500">{opt.desc}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {commentAudiencePickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setCommentAudiencePickerOpen(false)}>
          <div className="w-full max-w-xl rounded-t-2xl bg-white p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 text-center text-sm font-semibold text-slate-800">Who can comment on this post?</p>
            <div className="space-y-1">
              {COMMENT_AUDIENCE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => { setCommentAudience(opt.value); setCommentAudiencePickerOpen(false); }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left ${commentAudience === opt.value ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                >
                  <CommentIcon />
                  <span>
                    <span className="block text-sm font-medium text-slate-900">{opt.label}</span>
                    <span className="block text-xs text-slate-500">{opt.desc}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tagPickerOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-white">
          <div className="flex items-center gap-3 border-b px-4 py-3">
            <button onClick={closeTagPicker} aria-label="Close" className="text-slate-600"><CloseIcon /></button>
            <input
              value={tagQuery}
              onChange={(e) => handleTagSearch(e.target.value)}
              placeholder="Search people to tag"
              autoFocus
              className="flex-1 rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <p className="px-4 pt-2 text-xs text-slate-400">You can tag up to {MAX_TAGS} people.</p>
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-2">
            {tagSearching && <div className="flex justify-center py-3"><div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" /></div>}
            {tagResults.map((u) => {
              const already = taggedUsers.some((t) => t.id === u.id);
              const disabled = already || u.id === user?.id || (taggedUsers.length >= MAX_TAGS && !already);
              return (
                <button
                  key={u.id}
                  onClick={() => { addTag(u); closeTagPicker(); }}
                  disabled={disabled}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left disabled:opacity-40"
                >
                  <Avatar url={u.profilePictureUrl} name={u.displayName} size={9} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-900">{u.displayName}</span>
                    <span className="block truncate text-xs text-slate-500">@{u.username}</span>
                  </span>
                  {already && <span className="ml-auto text-xs font-medium text-blue-600">Tagged</span>}
                </button>
              );
            })}
            {!tagSearching && tagQuery && tagResults.length === 0 && (
              <p className="py-4 text-center text-sm text-slate-500">No users found.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ComposePage() {
  return (
    <Suspense fallback={null}>
      <ComposeForm />
    </Suspense>
  );
}
