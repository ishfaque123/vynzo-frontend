'use client';
import Avatar from './Avatar';
import WholeImage from '@/components/WholeImage';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { viewStatus, fetchStatusViewers, deleteStatus, toggleStatusLike, replyToStatus, muteStories, unmuteStories } from '@/lib/api/statusApi';
import StoryStickers from './StoryStickers';
import VerifiedBadge from './VerifiedBadge';

const ITEM_DURATION_MS = 5000; // photo / text statuses only

function CloseIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
function TrashIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
    </svg>
  );
}
function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill={filled ? '#f43f5e' : 'none'} stroke={filled ? '#f43f5e' : 'currentColor'} strokeWidth="2">
      <path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z" />
    </svg>
  );
}
function SendIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}
function MuteIcon() {  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  );
}
function UnmuteIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.5 8.5a5 5 0 010 7" /><path d="M18.5 5.5a9 9 0 010 13" />
    </svg>
  );
}

// A video status is timed by the ACTUAL video — its own length and its own
// playback position drive the progress bar and the move to the next item
// (via the browser's native 'timeupdate'/'ended' events), instead of the
// fixed 5-second timer used for photo/text statuses. That fixed timer was
// what cut every video off at 5 seconds no matter how long it really was.
// Long-pressing to "pause" also now actually pauses the video itself, not
// just the progress bar.
// Claude advice (owner approved 2026-12-26): no skeleton in the status
// viewer. A blurred thumbnail with a 40% black overlay fills the screen
// and a small white circular spinner sits in the exact centre. The
// spinner only appears if the media is not ready after 300ms, so fast
// loads never flash it. After 8 seconds a "Slow connection" note shows.
function StatusSpinner({ thumb }: { thumb?: string }) {
  const [show, setShow] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t1 = setTimeout(() => setShow(true), 300);
    const t2 = setTimeout(() => setSlow(true), 8000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  return (
    <div className="absolute inset-0" style={{ backgroundColor: '#121212' }} aria-label="Loading status">
      {thumb ? (
        <WholeImage src={thumb} alt="" className="absolute inset-0 h-full w-full object-contain opacity-70 blur-xl" />
      ) : null}
      <div className="absolute inset-0 bg-black/40" />
      {show && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <svg width="40" height="40" viewBox="0 0 40 40" className="animate-spin" style={{ animationDuration: '900ms' }} role="status" aria-label="Loading">
            <circle cx="20" cy="20" r="17" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="80 107" />
          </svg>
          {slow && <p className="mt-3 text-sm text-white">Slow connection…</p>}
        </div>
      )}
    </div>
  );
}

function VideoStatusPlayer({
  src,
  poster,
  paused,
  onProgress,
  onEnded,
}: {
  src: string;
  poster?: string;
  paused: boolean;
  onProgress: (pct: number) => void;
  onEnded: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isMuted, setIsMuted] = useState(false);
  // The video stays hidden until its first frame is actually ready to be
  // seen (onLoadedData) — while it loads, only a blurred poster (or a dark
  // loading state) shows, never a half-loaded / partially rendered video.
  const [ready, setReady] = useState(false);
  const [buffering, setBuffering] = useState(false);

  useEffect(() => {
    setReady(false);
    setBuffering(false);
    const video = videoRef.current;
    if (!video) return;
    video.muted = false;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        video.muted = true;
        setIsMuted(true);
        video.play().catch(() => {});
      });
    }
  }, [src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (paused) video.pause();
    else video.play().catch(() => {});
  }, [paused]);

  function handleTimeUpdate() {
    const video = videoRef.current;
    if (!video || !video.duration) return;
    onProgress(video.currentTime / video.duration);
  }

  function handleReady() {
    setReady(true);
  }

  function toggleMute(e: React.MouseEvent) {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  }

  return (
    <div className="absolute inset-0 bg-black">
      {(!ready || buffering) && <StatusSpinner thumb={poster} />}
      <video
        ref={videoRef}
        src={src}
        poster={poster || undefined}
        playsInline
        onTimeUpdate={handleTimeUpdate}
        onLoadedData={handleReady}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => { setBuffering(false); handleReady(); }}
        onEnded={onEnded}
        className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-200 ${ready ? 'opacity-100' : 'opacity-0'}`}
      />
      <button
        onClick={toggleMute}
        className="absolute bottom-24 right-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white"
        aria-label={isMuted ? 'Unmute' : 'Mute'}
      >
        {isMuted ? <MuteIcon /> : <UnmuteIcon />}
      </button>
    </div>
  );
}

// A photo status is fitted into the FULL viewer area (absolute inset-0 +
// object-contain, black around it — the Facebook/Instagram pattern), so the
// entire photo is always visible, top to bottom, whatever its shape.
// The photo itself stays hidden until it has fully loaded (onLoad): while
// it loads, a blurred thumbnail shows if the status has one, otherwise a
// dark blurred placeholder with a spinner — never a half-downloaded image painting
// in piece by piece. onReady also tells the parent it may start the
// auto-advance timer, so a slow photo is never skipped before it is seen.
// A failed load counts as ready too, so a broken URL can never freeze the
// viewer on the spinner.
function PhotoStatusImage({
  src,
  thumb,
  onReady,
}: {
  src: string;
  thumb?: string;
  onReady: () => void;
}) {
  const [ready, setReady] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setReady(false);
  }, [src]);

  // If the image was already fully cached, its load event can fire before
  // React attaches onLoad — check the element directly so a cached photo
  // still reveals (and still starts the timer).
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setReady(true);
      onReady();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  function handleReady() {
    setReady(true);
    onReady();
  }

  return (
    <div className="absolute inset-0 bg-black">
      {!ready && <StatusSpinner thumb={thumb} />}
      <img
        ref={imgRef}
        src={src}
        alt=""
        onLoad={handleReady}
        onError={handleReady}
        className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-200 ${ready ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}

function timeAgo(dateStr: string) {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return 'now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h`;
}

export default function StatusViewer({
  groups,
  startGroupIndex,
  currentUserId,
  onClose,
  onDeleted,
  onMuted,
}: {
  groups: any[];
  startGroupIndex: number;
  currentUserId: string;
  onClose: () => void;
  onDeleted: (statusId: string) => void;
  onMuted?: (userId: string, muted: boolean) => void;
}) {
  const [groupIndex, setGroupIndex] = useState(startGroupIndex);
  const [itemIndex, setItemIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const router = useRouter();
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [viewers, setViewers] = useState<any[]>([]);
  const [likedOverrides, setLikedOverrides] = useState<Record<string, boolean>>({});
  const [viewCountOverrides, setViewCountOverrides] = useState<Record<string, number>>({});
  // True once the current photo has fully loaded (text statuses need no
  // media, so they are never gated on this). The auto-advance timer below
  // waits for it, so a photo is never shown half-loaded or skipped unseen.
  const [mediaReady, setMediaReady] = useState(false);
  const viewedRef = useRef<Set<string>>(new Set());
  const frameRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const elapsedRef = useRef<number>(0);

  const group = groups[groupIndex];
  const item = group?.items?.[itemIndex];
  const isMine = group?.userId === currentUserId;
  const isLiked = item ? likedOverrides[item.id] ?? !!item.liked : false;

  useEffect(() => {
    setMuted(!!group?.muted);
    setMenuOpen(false);
  }, [groupIndex]);

  useEffect(() => {
    setMediaReady(false);
  }, [groupIndex, itemIndex]);

  // Preload the next 2 statuses (photo fully, video metadata/poster) so
  // moving forward rarely waits on the network. Claude advice: this helps
  // more than any spinner design.
  useEffect(() => {
    const flat: any[] = [];
    groups.forEach((g: any) => (g.items || []).forEach((it: any) => flat.push(it)));
    let seenCurrent = false;
    let preloaded = 0;
    for (const it of flat) {
      if (preloaded >= 2) break;
      if (!seenCurrent) {
        if (item && it.id === item.id) seenCurrent = true;
        continue;
      }
      if (!it.mediaUrl || it.mediaType === 'text') continue;
      if (it.mediaType === 'video') {
        const v = document.createElement('video');
        v.preload = 'metadata';
        v.src = it.mediaUrl;
        if (it.thumbnailUrl) { const im = new Image(); im.src = it.thumbnailUrl; }
      } else {
        const im = new Image();
        im.src = it.mediaUrl;
      }
      preloaded += 1;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupIndex, itemIndex]);
  const isVideo = item?.mediaType === 'video';
  const viewCount = item ? viewCountOverrides[item.id] ?? item.viewCount ?? 0 : 0;

  async function handleLike() {
    if (!item || isMine) return;
    setLikedOverrides((prev) => ({ ...prev, [item.id]: !isLiked }));
    const result = await toggleStatusLike(item.id);
    if (result.success) {
      setLikedOverrides((prev) => ({ ...prev, [item.id]: result.data.liked }));
    }
  }

  function goNextItem() {
    if (!group) return;
    if (itemIndex < group.items.length - 1) {
      setItemIndex((i) => i + 1);
    } else if (groupIndex < groups.length - 1) {
      setGroupIndex((g) => g + 1);
      setItemIndex(0);
    } else {
      onClose();
    }
  }
  function goPrevItem() {
    if (itemIndex > 0) {
      setItemIndex((i) => i - 1);
    } else if (groupIndex > 0) {
      const prevGroup = groups[groupIndex - 1];
      setGroupIndex((g) => g - 1);
      setItemIndex(prevGroup.items.length - 1);
    }
  }

  // Progress timer for photo/text items only — video items drive their own
  // progress from the <video> element's playback (see VideoStatusPlayer).
  // A photo's 5 seconds only start once the photo has fully loaded and is
  // actually on screen (mediaReady, set by PhotoStatusImage) — before that
  // the viewer shows the loading placeholder and the bar stays at 0.
  useEffect(() => {
    setProgress(0);
    elapsedRef.current = 0;
    if (isVideo) return;
    if (item?.mediaType !== 'text' && !mediaReady) return;
    if (paused) return;
    startRef.current = performance.now();

    function tick(now: number) {
      const elapsed = elapsedRef.current + (now - startRef.current);
      const pct = Math.min(1, elapsed / ITEM_DURATION_MS);
      setProgress(pct);
      if (pct >= 1) {
        goNextItem();
        return;
      }
      frameRef.current = requestAnimationFrame(tick);
    }
    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupIndex, itemIndex, paused, isVideo, mediaReady]);

  function pause() {
    cancelAnimationFrame(frameRef.current);
    elapsedRef.current += performance.now() - startRef.current;
    setPaused(true);
  }
  function resume() {
    setPaused(false);
  }

  useEffect(() => {
    if (!item || isMine || viewedRef.current.has(item.id)) return;
    viewedRef.current.add(item.id);
    viewStatus(item.id);
  }, [item, isMine]);

  async function handleSendReply() {
    if (!replyText.trim() || sendingReply || !group || !item || group.canReply === false) return;
    setSendingReply(true);
    // Server checks friendship/blocks and sends the message itself;
    // the reply box being visible is not the permission.
    const result = await replyToStatus(item.id, replyText.trim());
    setSendingReply(false);
    if (result.success) {
      setReplyText('');
      router.push(`/messages/${result.data.conversationId}`);
    }
  }

  async function openViewers() {
    if (!item) return;
    pause();
    setViewersOpen(true);
    const result = await fetchStatusViewers(item.id);
    if (result.success) {
      setViewers(result.data.viewers);
      setViewCountOverrides((prev) => ({ ...prev, [item.id]: result.data.viewers.length }));
    }
  }

  async function handleMuteToggle() {
    if (!group) return;
    setMenuOpen(false);
    resume();
    const result = muted ? await unmuteStories(group.userId) : await muteStories(group.userId);
    if (result.success) {
      setMuted(!muted);
      onMuted?.(group.userId, !muted);
    }
  }

  async function handleDelete() {
    if (!item) return;
    pause();
    setConfirmDelete(true);
  }

  async function confirmDeleteStatus() {
    if (!item) return;
    setConfirmDelete(false);
    const result = await deleteStatus(item.id);
    if (result.success) {
      onDeleted(item.id);
      goNextItem();
    }
  }

  if (!group || !item) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black">
      <div className="relative flex h-full w-full max-w-xl flex-col">
        <div className="absolute left-0 right-0 top-0 z-10 flex gap-1 p-2">
          {group.items.map((it: any, i: number) => (
            <div key={it.id} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/30">
              <div
                className="h-full bg-white"
                style={{ width: i < itemIndex ? '100%' : i === itemIndex ? `${progress * 100}%` : '0%' }}
              />
            </div>
          ))}
        </div>

        <div className="absolute left-0 right-0 top-4 z-10 flex items-center justify-between px-3 pt-2">
          <div className="flex items-center gap-2">
            <Avatar url={group.user?.profilePictureUrl} name={group.user?.displayName || group.user?.username} px={32} originalOnly />
            <span className="flex items-center gap-1 text-sm font-medium text-white">{isMine ? 'Your status' : group.user?.displayName}{!isMine && group.user?.isVerified && <VerifiedBadge size="sm" />}</span>
            <span className="text-xs text-white/60">{timeAgo(item.createdAt)}</span>
          </div>
          <div className="flex items-center gap-3">
            {isMine && (
              <button onClick={handleDelete} className="text-white/80" aria-label="Delete">
                <TrashIcon />
              </button>
            )}
            {!isMine && (
              <div className="relative">
                <button onClick={() => { pause(); setMenuOpen((v) => !v); }} className="text-white" aria-label="More options">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
                </button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-20" onClick={() => { setMenuOpen(false); resume(); }} />
                    <div className="absolute right-0 top-8 z-30 w-48 overflow-hidden rounded-xl bg-white shadow-2xl">
                      <button
                        onClick={handleMuteToggle}
                        className="flex w-full items-center px-4 py-3 text-left text-sm text-slate-800 hover:bg-slate-50"
                      >
                        {muted ? 'Unmute stories' : 'Mute stories'}
                      </button>
                      <button
                        onClick={() => { setMenuOpen(false); resume(); }}
                        className="flex w-full items-center px-4 py-3 text-left text-sm text-slate-800 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
            <button onClick={onClose} className="text-white" aria-label="Close">
              <CloseIcon />
            </button>
          </div>
        </div>

        <div
          className="relative flex flex-1 items-center justify-center"
          style={{ backgroundColor: item.mediaType === 'text' ? item.bgColor || '#1e293b' : '#000' }}
          onMouseDown={pause}
          onMouseUp={resume}
          onTouchStart={pause}
          onTouchEnd={resume}
          onClick={(e) => {
            const x = e.clientX;
            const width = (e.currentTarget as HTMLDivElement).clientWidth;
            if (x < width / 3) goPrevItem();
            else goNextItem();
          }}
        >
          {item.mediaType === 'text' ? (
            <p className="max-w-[85%] whitespace-pre-wrap break-words text-center text-2xl font-semibold text-white">
              {item.textContent}
            </p>
          ) : item.mediaType === 'video' ? (
            <VideoStatusPlayer key={item.id} src={item.mediaUrl} poster={item.thumbnailUrl} paused={paused} onProgress={setProgress} onEnded={goNextItem} />
          ) : (
            <PhotoStatusImage key={item.id} src={item.mediaUrl} thumb={item.thumbnailUrl} onReady={() => setMediaReady(true)} />
          )}
          <StoryStickers
            stickers={item.stickers || []}
            isOwner={isMine}
            onStickerUpdate={(id, patch) => {
              const g = groups[groupIndex];
              if (!g) return;
              const it = g.items[itemIndex];
              if (!it || !it.stickers) return;
              it.stickers = it.stickers.map((s: any) => (s.id === id ? { ...s, ...patch } : s));
            }}
          />
        </div>

        {!isMine && group.canReply === false && (
          // Status rule (owner order 2026-12-26): only friends get the
          // reply box. Everyone else who can see a public status gets
          // the Like button only.
          <div className="absolute bottom-6 right-3 z-10 flex items-center">
            <button
              onClick={handleLike}
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-black/30 text-white"
              aria-label="Like story"
            >
              <HeartIcon filled={isLiked} />
            </button>
          </div>
        )}

        {!isMine && group.canReply !== false && (
          <div className="absolute bottom-6 left-3 right-3 z-10 flex items-center gap-2">
            <input
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onFocus={pause}
              onKeyDown={(e) => e.key === 'Enter' && handleSendReply()}
              placeholder={`Reply to ${group.user?.displayName || 'status'}...`}
              className="flex-1 rounded-full border border-white/40 bg-black/30 px-4 py-2.5 text-sm text-white placeholder-white/60 outline-none"
            />
            <button
              onClick={handleLike}
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-black/30 text-white"
              aria-label="Like story"
            >
              <HeartIcon filled={isLiked} />
            </button>
            <button
              onClick={handleSendReply}
              disabled={sendingReply || !replyText.trim()}
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-black/30 text-white disabled:opacity-40"
              aria-label="Send reply"
            >
              <SendIcon />
            </button>
          </div>
        )}

        {isMine && (
          <div className="absolute bottom-5 left-0 right-0 z-10 flex justify-center">
            <button
              onClick={openViewers}
              className="flex items-center gap-2 rounded-full bg-black/30 px-4 py-2.5 text-white/90"
            >
              <span className="scale-125"><EyeIcon /></span>
              <span className="text-sm font-semibold leading-none">{viewCount}</span>
            </button>
          </div>
        )}

        {viewersOpen && (
          <div
            className="absolute inset-0 z-20 flex items-end justify-center bg-black/50"
            onClick={() => {
              setViewersOpen(false);
              resume();
            }}
          >
            <div
              className="max-h-[60vh] w-full overflow-y-auto rounded-t-2xl bg-white p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="mb-3 text-center text-sm font-semibold text-slate-800">
                {viewers.length} {viewers.length === 1 ? 'view' : 'views'}
              </p>
              {viewers.length === 0 ? (
                <p className="py-4 text-center text-sm text-slate-400">No views yet.</p>
              ) : (
                <div className="divide-y">
                  {viewers.map((v: any) => (
                    <div key={v.id} className="flex items-center gap-3 py-2.5">
                      <Avatar url={v.profilePictureUrl} name={v.displayName || v.username} px={36} originalOnly />
                      <span className="flex flex-1 items-center gap-1 text-sm text-slate-800">{v.displayName || v.username}{v.isVerified && <VerifiedBadge size="xs" />}</span>
                      {v.liked && <HeartIcon filled />}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {confirmDelete && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/50 px-8" onClick={() => { setConfirmDelete(false); resume(); }}>
            <div className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <p className="mb-1 text-base font-semibold text-slate-900">Delete this status?</p>
              <p className="mb-4 text-sm leading-6 text-slate-600">It will be removed for everyone.</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setConfirmDelete(false); resume(); }} className="flex-1 rounded-xl border px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
                <button type="button" onClick={confirmDeleteStatus} className="flex-1 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white">Delete</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
