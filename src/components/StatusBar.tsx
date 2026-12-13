'use client';

import { useEffect, useRef, useState } from 'react';
import { fetchStatusFeed, createStatus, createStatusWithProgress } from '@/lib/api/statusApi';
import StatusViewer from './StatusViewer';
import StickerComposer, { DraftSticker } from './StickerComposer';
import { useDraggableStickers, DraggableStickerLayer } from './useDraggableStickers';
import StickerSheets, { SheetKind } from './StickerSheets';
import { StickerFaceIcon } from './StickerIcons';
import Toast from './Toast';
import Skeleton from './Skeleton';
import VerifiedBadge from './VerifiedBadge';
import { avatarThumbUrl } from './Avatar';

const BG_COLORS = ['#1e293b', '#7c3aed', '#be185d', '#0369a1', '#15803d', '#b45309'];

// STORIES CACHE (2026-12-13): keep the last stories row in module
// scope, keyed by user id, so returning to the feed paints the real
// row instantly instead of 5 skeleton circles. A background fetch
// still refreshes it silently; the skeleton shows only when this
// user has no cached row yet. Another account never sees this cache.
let storiesCache: { userId: string; groups: any[] } | null = null;

function PlusBadge() {
  return (
    <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-blue-600 text-white">
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
        <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
      </svg>
    </span>
  );
}
function ImageIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
    </svg>
  );
}
function TextIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="4 7 4 4 20 4 20 7" /><line x1="9" y1="20" x2="15" y2="20" /><line x1="12" y1="4" x2="12" y2="20" />
    </svg>
  );
}

export default function StatusBar({ user, offline = false }: { user: any; offline?: boolean }) {
  // Guest feed (2026-11-29, phase 1): the stories row is hidden for
  // guests — stories are following-scoped and close-friends-gated, so
  // there is nothing public to show. Returning null here (before any
  // fetch or user.id dereference) also makes the component null-safe:
  // it used to dereference user.id unconditionally, which crashed the
  // moment HomeClient rendered with user = null.
  if (!user) return null;
  const cachedGroups = storiesCache && typeof user.id === 'string' && user.id && storiesCache.userId === user.id ? storiesCache.groups : null;
  const [groups, setGroups] = useState<any[]>(cachedGroups ?? []);
  const [loading, setLoading] = useState(!cachedGroups);
  const [viewerOpenIndex, setViewerOpenIndex] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [textComposerOpen, setTextComposerOpen] = useState(false);
  const [textValue, setTextValue] = useState('');
  const [bgColor, setBgColor] = useState(BG_COLORS[0]);
  const [visibility, setVisibility] = useState<'everyone' | 'close_friends'>('everyone');
  const [posting, setPosting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [composerMedia, setComposerMedia] = useState<{ url: string; type: 'image' | 'video'; file: File } | null>(null);
  const [textSheet, setTextSheet] = useState<SheetKind>(null);
  const textStickers = useDraggableStickers();
  const fileInputRef = useRef<HTMLInputElement>(null);

  function load() {
    // Skeleton only with nothing cached for this user; a cached row
    // stays on screen while the fetch refreshes it silently.
    if (!(storiesCache && typeof user.id === 'string' && user.id && storiesCache.userId === user.id)) setLoading(true);
    fetchStatusFeed().then((result) => {
      if (result.success) {
        if (typeof user.id === 'string' && user.id) storiesCache = { userId: user.id, groups: result.data.feed };
        setGroups(result.data.feed);
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }
  useEffect(() => {
    if (offline) {
      setLoading(false);
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offline, user.id]);

  const myGroup = groups.find((g) => g.userId === user?.id);
  const otherGroups = groups.filter((g) => g.userId !== user?.id);

  function handleAvatarClick() {
    if (offline) return;
    if (myGroup && myGroup.items.length > 0) {
      const idx = groups.findIndex((g) => g.userId === user?.id);
      setViewerOpenIndex(idx);
    } else {
      setPickerOpen(true);
    }
  }

  async function handlePickPhoto(file: File) {
    setPickerOpen(false);
    // Open the sticker composer instead of uploading immediately.
    const url = URL.createObjectURL(file);
    setComposerMedia({ url, type: file.type.startsWith('video/') ? 'video' : 'image', file });
  }

  async function handleComposerPost(stickers: DraftSticker[]) {
    if (!composerMedia || posting) return;
    const payload = stickers.map((s) => ({ type: s.type, posX: s.posX, posY: s.posY, data: s.data }));
    setPosting(true);
    setUploadProgress(0);
    const result = await createStatusWithProgress(
      { media: composerMedia.file, visibility, stickers: payload },
      setUploadProgress
    );
    setPosting(false);
    setUploadProgress(null);
    URL.revokeObjectURL(composerMedia.url);
    if (result.success) {
      setComposerMedia(null);
      load();
    } else {
      setToast({ message: result.error?.message || 'Could not post your status. Please try again.', type: 'error' });
    }
  }

  async function handlePostText() {
    if (!textValue.trim() || posting) return;
    setPosting(true);
    const payload = textStickers.stickers.map((s) => ({ type: s.type, posX: s.posX, posY: s.posY, data: s.data }));
    const result = await createStatus({ textContent: textValue.trim(), bgColor, visibility, stickers: payload });
    setPosting(false);
    if (result.success) {
      setTextComposerOpen(false);
      setTextValue('');
      textStickers.clearStickers();
      setTextSheet(null);
      load();
    } else {
      setToast({ message: result.error?.message || 'Could not post your status. Please try again.', type: 'error' });
    }
  }

  function handleOtherClick(groupUserId: string) {
    const idx = groups.findIndex((g) => g.userId === groupUserId);
    setViewerOpenIndex(idx);
  }

  if (loading) {
    // Reserve the stories row height while loading so the feed below
    // does not jump when the real row arrives. Item heights mirror the
    // loaded row: 56px circle, 4px gap, ~17px label line, mb-3 / pb-1.
    return (
      <div className="mb-3 flex gap-3 overflow-hidden pb-1" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex flex-shrink-0 flex-col items-center gap-1">
            <Skeleton className="h-14 w-14 rounded-full" />
            <Skeleton className="h-[17px] w-10" />
          </div>
        ))}
      </div>
    );
  }
  // Empty groups fall through: "Your status" still shows so there is
  // always a way to post the first one.

  return (
    <>
      <div className="mb-3 flex gap-3 overflow-x-auto pb-1">
        <button onClick={handleAvatarClick} disabled={offline} className="flex flex-shrink-0 flex-col items-center gap-1 disabled:opacity-60">
          <span className="relative">
            <span
              className={`flex h-14 w-14 items-center justify-center rounded-full p-0.5 ${
                myGroup && myGroup.items.length > 0 ? 'bg-slate-300' : ''
              }`}
            >
              <span className="relative block h-full w-full overflow-hidden rounded-full border-2 border-white bg-slate-200">
                {user.profilePictureUrl && (
                  <img
                    src={avatarThumbUrl(user.profilePictureUrl) || user.profilePictureUrl}
                    alt=""
                    onError={(e) => { const img = e.currentTarget; const full = user.profilePictureUrl; if (full && img.src !== full) img.src = full; }}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
              </span>
            </span>
            <PlusBadge />
          </span>
          <span className="max-w-[60px] truncate text-[11px] text-slate-600">Your status</span>
        </button>

        {otherGroups.map((g) => (
          <button key={g.userId} onClick={() => handleOtherClick(g.userId)} className="flex flex-shrink-0 flex-col items-center gap-1">
            <span
              className={`flex h-14 w-14 items-center justify-center rounded-full p-0.5 ${
                g.hasUnseen ? 'bg-gradient-to-tr from-amber-400 to-pink-600' : 'bg-slate-300'
              }`}
            >
              <span className="relative block h-full w-full overflow-hidden rounded-full border-2 border-white bg-slate-200">
                {g.user?.profilePictureUrl && (
                  <img
                    src={avatarThumbUrl(g.user.profilePictureUrl) || g.user.profilePictureUrl}
                    alt=""
                    onError={(e) => { const img = e.currentTarget; const full = g.user?.profilePictureUrl; if (full && img.src !== full) img.src = full; }}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
              </span>
            </span>
            <span className="flex max-w-[68px] items-center gap-0.5">
              <span className="truncate text-[11px] text-slate-600">{g.user?.displayName}</span>
              {g.user?.isVerified && <VerifiedBadge size="xs" />}
            </span>
          </button>
        ))}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (file.type.startsWith('video/')) {
            const probe = document.createElement('video');
            probe.preload = 'metadata';
            probe.onloadedmetadata = () => {
              URL.revokeObjectURL(probe.src);
              if (probe.duration > 60) {
                setToast({ message: 'Status videos must be 60 seconds or shorter.', type: 'error' });
                return;
              }
              handlePickPhoto(file);
            };
            probe.src = URL.createObjectURL(file);
          } else {
            handlePickPhoto(file);
          }
        }}
      />

      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setPickerOpen(false)}>
          <div className="w-full max-w-xl rounded-t-2xl bg-white p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 text-center text-sm font-semibold text-slate-800">Add to your status</p>
            <div className="mb-3 flex rounded-lg border p-1 text-sm">
              <button
                onClick={() => setVisibility('everyone')}
                className={`flex-1 rounded-md py-1.5 font-medium ${visibility === 'everyone' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
              >
                Everyone
              </button>
              <button
                onClick={() => setVisibility('close_friends')}
                className={`flex-1 rounded-md py-1.5 font-medium ${visibility === 'close_friends' ? 'bg-green-600 text-white' : 'text-slate-600'}`}
              >
                Close Friends
              </button>
            </div>
            <div className="space-y-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left hover:bg-slate-50"
              >
                <ImageIcon />
                <span className="text-sm text-slate-800">Photo or video</span>
              </button>
              <button
                onClick={() => {
                  setPickerOpen(false);
                  setTextComposerOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left hover:bg-slate-50"
              >
                <TextIcon />
                <span className="text-sm text-slate-800">Text status</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {textComposerOpen && (
        <div className="fixed inset-0 z-50 flex flex-col" style={{ backgroundColor: bgColor }}>
          <div className="flex items-center justify-between p-4">
            <button onClick={() => { setTextComposerOpen(false); textStickers.clearStickers(); setTextSheet(null); }} className="text-white">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
            <button
              onClick={() => setTextSheet('types')}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-white"
              aria-label="Add sticker"
            >
              <StickerFaceIcon size={22} />
            </button>
            <button
              onClick={handlePostText}
              disabled={!textValue.trim() || posting}
              className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-slate-900 disabled:opacity-50"
            >
              {posting ? 'Posting...' : 'Post'}
            </button>
          </div>
          <div
            ref={textStickers.areaRef}
            className="relative flex flex-1 items-center justify-center overflow-hidden px-6"
            onTouchMove={textStickers.onDrag}
            onTouchEnd={textStickers.endDrag}
            onMouseMove={(e) => textStickers.onDrag(e)}
            onMouseUp={textStickers.endDrag}
            onMouseLeave={textStickers.endDrag}
          >
            <textarea
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              maxLength={500}
              placeholder="Type a status"
              rows={4}
              className="w-full resize-none !bg-transparent text-center text-2xl font-semibold text-white placeholder-white/60 outline-none"
            />
            <DraggableStickerLayer api={textStickers} />
          </div>
          <div className="relative flex justify-center gap-2 p-4">
            {BG_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setBgColor(c)}
                className={`h-8 w-8 rounded-full border-2 ${bgColor === c ? 'border-white' : 'border-transparent'}`}
                style={{ backgroundColor: c }}
              />
            ))}
            <StickerSheets sheet={textSheet} setSheet={setTextSheet} onAdd={textStickers.addSticker} />
          </div>
        </div>
      )}

      {uploadProgress !== null && (
        <div className="fixed left-1/2 top-3 z-[70] w-[90%] max-w-xs -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 shadow-lg">
          <div className="flex items-center justify-between text-xs text-white">
            <span>Posting your status...</span>
            <span className="font-semibold">{uploadProgress}%</span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-white transition-all" style={{ width: `${uploadProgress}%` }} />
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {composerMedia && (
        <StickerComposer
          mediaUrl={composerMedia.url}
          mediaType={composerMedia.type}
          posting={posting}
          onPost={handleComposerPost}
          onClose={() => {
            URL.revokeObjectURL(composerMedia.url);
            setComposerMedia(null);
          }}
        />
      )}

      {viewerOpenIndex !== null && (
        <StatusViewer
          groups={groups}
          startGroupIndex={viewerOpenIndex}
          currentUserId={user?.id}
          onClose={() => {
            setViewerOpenIndex(null);
            load();
          }}
          onDeleted={() => load()}
          onMuted={() => load()}
        />
      )}
    </>
  );
}
