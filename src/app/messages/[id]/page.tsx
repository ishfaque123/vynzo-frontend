'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/useAuth';
import { fetchMessages, fetchConversations, uploadChatMedia, acceptMessageRequest, deleteConversation as apiDeleteConversation } from '@/lib/api/messageApi';
import { CHAT_WALLPAPERS as WALLPAPERS, chatWallpaperStyle, chatWallpaperSwatchStyle } from '@/lib/chatWallpapers';
import { blockUser, unblockUser, fetchBlockStatus, reportUser } from '@/lib/api/userApi';
import { getSocket } from '@/lib/socket';
import { takePendingMessageText } from '@/lib/pendingMessageText';
import VerifiedBadge from '@/components/VerifiedBadge';

function BackIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}
function SendIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M2 21l21-9L2 3v7l15 2-15 2v7z" />
    </svg>
  );
}
function MoreIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}
function ForwardIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 12h12" /><path d="M12 6l6 6-6 6" />
    </svg>
  );
}

function ReplyIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 8l-5 4 5 4" /><path d="M5 12h8a6 6 0 016 6v1" />
    </svg>
  );
}
function PinIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 3h6l1 5 3 3-5 1v8l-2-2-2 2v-8l-5-1 3-3 1-5z" />
    </svg>
  );
}
function DeleteIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M7 7l1 13h8l1-13" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
    </svg>
  );
}
function EditIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17 3a2.8 2.8 0 114 4L7.5 20.5 2 22l1.5-5.5z" />
    </svg>
  );
}
function CloseIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="6" y1="6" x2="18" y2="18" /><line x1="6" y1="18" x2="18" y2="6" />
    </svg>
  );
}
function TypingDots() {
  return (
    <span className="inline-flex items-center gap-0.5">
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-green-600" style={{ animationDelay: '0ms' }} />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-green-600" style={{ animationDelay: '150ms' }} />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-green-600" style={{ animationDelay: '300ms' }} />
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
function MicIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10v1a7 7 0 0014 0v-1" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
}
function PlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}
function PauseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <rect x="6" y="5" width="4" height="14" /><rect x="14" y="5" width="4" height="14" />
    </svg>
  );
}
function formatDuration(totalSeconds: number) {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, totalSeconds) : 0;
  const m = Math.floor(safe / 60);
  const sec = Math.floor(safe % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

function VoiceMessagePlayer({ url, duration, isMine }: { url: string; duration?: number | null; isMine: boolean }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [peaks, setPeaks] = useState<number[]>([]);
  const BAR_COUNT = 32;

  useEffect(() => {
    let cancelled = false;
    async function computePeaks() {
      try {
        const res = await fetch(url);
        const buf = await res.arrayBuffer();
        const AC = window.AudioContext || (window as any).webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        const audioBuf = await ctx.decodeAudioData(buf);
        const data = audioBuf.getChannelData(0);
        const block = Math.max(1, Math.floor(data.length / BAR_COUNT));
        const raw: number[] = [];
        for (let i = 0; i < BAR_COUNT; i++) {
          let max = 0;
          for (let j = 0; j < block; j += 8) {
            const v = Math.abs(data[i * block + j] || 0);
            if (v > max) max = v;
          }
          raw.push(max);
        }
        const top = Math.max(...raw, 0.01);
        if (!cancelled) setPeaks(raw.map((p) => Math.max(0.18, p / top)));
        ctx.close().catch(() => {});
      } catch {
        if (!cancelled) setPeaks([]);
      }
    }
    computePeaks();
    return () => { cancelled = true; };
  }, [url]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const player = audio;
    function onTime() {
      setCurrentTime(player.currentTime);
      if (player.duration) setProgress(player.currentTime / player.duration);
    }
    function onEnded() {
      setPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    }
    player.addEventListener('timeupdate', onTime);
    player.addEventListener('ended', onEnded);
    return () => {
      player.removeEventListener('timeupdate', onTime);
      player.removeEventListener('ended', onEnded);
    };
  }, []);

  async function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    try {
      await audio.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  }

  const displaySeconds = currentTime > 0 ? currentTime : duration || 0;

  return (
    <div className="flex min-w-[168px] items-center gap-2 py-1">
      <audio ref={audioRef} src={url} preload="metadata" className="hidden" />
      <button
        onClick={toggle}
        className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${isMine ? 'bg-green-700/20 text-green-900' : 'bg-slate-300 text-slate-700'}`}
        aria-label={playing ? 'Pause' : 'Play'}
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>
      <div
        className="flex h-8 flex-1 cursor-pointer items-center gap-[2px]"
        onClick={(e) => {
          const audio = audioRef.current;
          if (!audio || !audio.duration) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
          audio.currentTime = ratio * audio.duration;
        }}
        role="slider"
        aria-label="Seek voice message"
      >
        {(peaks.length ? peaks : Array(BAR_COUNT).fill(0.3)).map((p, i) => {
          const played = i / BAR_COUNT <= progress;
          return (
            <span
              key={i}
              className={`w-[3px] rounded-full ${played ? (isMine ? 'bg-green-700' : 'bg-slate-700') : (isMine ? 'bg-green-700/25' : 'bg-slate-400/50')}`}
              style={{ height: `${Math.round(p * 28) + 4}px` }}
            />
          );
        })}
      </div>
      <span className="flex-shrink-0 text-[11px]">{formatDuration(displaySeconds)}</span>
    </div>
  );
}

function ClockIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#8b9a8f" strokeWidth="2" strokeLinecap="round" className="flex-shrink-0">
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="animate-spin flex-shrink-0">
      <path d="M21 12a9 9 0 1 1-6.2-8.56" />
    </svg>
  );
}

// WhatsApp-style ticks: one grey = sent, two grey = delivered, two blue = read.
function Ticks({ status }: { status: 'sent' | 'delivered' | 'read' }) {
  const color = status === 'read' ? '#4fc3f7' : '#8b9a8f';
  if (status === 'sent') {
    return (
      <svg width="13" height="10" viewBox="0 0 16 11" fill="none" className="flex-shrink-0">
        <path d="M1 5.5L5 9.5L15 1" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width="17" height="10" viewBox="0 0 20 11" fill="none" className="flex-shrink-0">
      <path d="M1 5.5L5 9.5L15 1" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 5.5L10 9.5L20 1" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  mediaUrl?: string | null;
  mediaType?: 'image' | 'voice' | null;
  voiceDuration?: number | null;
  isDeleted?: boolean;
  editedAt?: string | null;
  replyToId?: string | null;
  replyTo?: { id: string; content: string; mediaType?: string | null; sender?: { displayName: string; username: string } | null } | null;
  pinnedAt?: string | null;
  pinnedById?: string | null;
  isForwarded?: boolean | null;
  reactions?: { userId: string; emoji: string }[];
  createdAt: string;
  sender?: { id: string; username: string; displayName: string; profilePictureUrl?: string };
  // Client-only send state for optimistic (local) entries. Server messages
  // never carry this; a local entry is replaced by its server message as
  // soon as the send resolves.
  localStatus?: 'sending' | 'failed';
}

// Server send rejections whose reason the user should read (blocked,
// restricted, rate-limited...). Their text is shown as a subtle inline
// notice above the composer — never as the red toast pill.
const SEND_POLICY_ERRORS: Record<string, string> = {
  BLOCKED: "You can't send messages to this user.",
  MESSAGES_DISABLED: 'This user is not accepting messages.',
  MESSAGES_RESTRICTED: 'This user only accepts messages from followers.',
  RATE_LIMITED: 'You are sending too fast. Please slow down.',
  LINK_SPAM_RESTRICTED: 'Too many links. Messaging restricted for 1 hour due to spam.',
  MESSAGING_RESTRICTED: 'Messaging temporarily restricted due to spam.',
  ACCOUNT_SUSPENDED: 'Your account has been suspended.',
  INVALID_MEDIA_URL: 'Invalid media. Please try uploading again.',
};

// Bookkeeping for one optimistic (local) message entry, keyed by the
// entry's local id.
interface PendingSend {
  payload: {
    conversationId: string;
    content: string;
    replyToId?: string;
    mediaUrl?: string;
    mediaType?: 'image' | 'voice';
    voiceDuration?: number;
  };
  // True while an emit for this entry is still waiting for its ack. A
  // timed-out entry can still be ack-pending (the emit sits in the
  // socket's offline buffer), and re-emitting then would duplicate it.
  ackPending: boolean;
  settled: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  onSettled?: () => void;
}
interface OtherUser {
  id: string;
  username: string;
  displayName: string;
  profilePictureUrl?: string;
  isOnline: boolean;
  isVerified?: boolean;
  lastActiveAt?: string | null;
}
interface Toast {
  message: string;
  type: 'success' | 'error';
}

const REPORT_REASONS: { value: string; label: string }[] = [
  { value: 'spam', label: 'Spam' },
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'hate_speech', label: 'Hate speech' },
  { value: 'violence', label: 'Violence' },
  { value: 'nudity', label: 'Nudity or sexual content' },
  { value: 'misinformation', label: 'Misinformation' },
  { value: 'other', label: 'Something else' },
];

function formatLastSeen(dateStr?: string | null) {
  if (!dateStr) return 'Offline';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Last seen just now';
  if (mins < 60) return `Last seen ${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Last seen ${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `Last seen ${days}d ago`;
}

const URL_REGEX = /(https?:\/\/[^\s]+)/g;

function renderMessageText(text: string, isMine: boolean) {
  const parts = text.split(URL_REGEX);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <a
        key={i}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className={isMine ? 'text-blue-700 underline' : 'text-blue-600 underline'}
      >
        {part}
      </a>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

function formatMessageTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateSeparator(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMsgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayDiff = Math.round((startOfToday.getTime() - startOfMsgDay.getTime()) / 86400000);
  if (dayDiff <= 0) return 'Today';
  if (dayDiff === 1) return 'Yesterday';
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' as const }),
  });
}

function messageStatus(
  message: Message,
  otherLastReadAt: Date | null,
  otherLastDeliveredAt: Date | null
): 'sent' | 'delivered' | 'read' {
  const createdAt = new Date(message.createdAt);
  if (otherLastReadAt && otherLastReadAt >= createdAt) return 'read';
  if (otherLastDeliveredAt && otherLastDeliveredAt >= createdAt) return 'delivered';
  return 'sent';
}

export default function ChatPage() {
  const params = useParams();
  const router = useRouter();
  const conversationId = params.id as string;
  const { user } = useAuth();

  const [messages, setMessages] = useState<Message[]>([]);
  const [otherUser, setOtherUser] = useState<OtherUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [text, setText] = useState('');
  const composerRef = useRef<HTMLTextAreaElement>(null);
  function resetComposerHeight() {
    if (composerRef.current) composerRef.current.style.height = 'auto';
  }
  const [sending, setSending] = useState(false);
  const [sendNotice, setSendNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const sendingRef = useRef(false);
  const sendNoticeTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSendsRef = useRef<Map<string, PendingSend>>(new Map());
  const localIdCounterRef = useRef(0);
  const messagesRef = useRef<Message[]>([]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  const [otherTyping, setOtherTyping] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [disappearing, setDisappearing] = useState<number | null>(null);
  // Message requests: true while MY side of this conversation is an
  // unaccepted request — the composer is replaced by the Accept/Delete
  // bar and nothing in the chat is ever marked read from here.
  const [requestPending, setRequestPending] = useState(false);
  const requestPendingRef = useRef(false);
  const [requestActionLoading, setRequestActionLoading] = useState(false);
  const [confirmDeleteRequest, setConfirmDeleteRequest] = useState(false);
  function setRequestPendingBoth(value: boolean) {
    requestPendingRef.current = value;
    setRequestPending(value);
  }
  function emitRead(socket: any) {
    if (!requestPendingRef.current) socket.emit('conversation:read', { conversationId });
  }
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockActionLoading, setBlockActionLoading] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string | null>(null);
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [otherLastReadAt, setOtherLastReadAt] = useState<Date | null>(null);
  const [otherLastDeliveredAt, setOtherLastDeliveredAt] = useState<Date | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [deleteMenuFor, setDeleteMenuFor] = useState<Message | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [blockSheetOpen, setBlockSheetOpen] = useState(false);
  const [actionMenuFor, setActionMenuFor] = useState<Message | null>(null);
  const [actionMenuPosition, setActionMenuPosition] = useState<{ left: number; top: number } | null>(null);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [forwardPickerOpen, setForwardPickerOpen] = useState(false);
  const [forwarding, setForwarding] = useState(false);
  const [forwardTargets, setForwardTargets] = useState<any[]>([]);
  const [selectedForwardTargetIds, setSelectedForwardTargetIds] = useState<string[]>([]);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [pinnedBannerIndex, setPinnedBannerIndex] = useState(0);
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  // BLUR-UP (2026-11-30, Option 2): the full image stays hidden until its
  // onLoad fires, so a baseline JPEG never reveals top-to-bottom. A blurred
  // copy of the same image shows meanwhile (chat media has no thumb
  // variant); the sharp image crossfades in. No spinner.
  const [viewingImageLoaded, setViewingImageLoaded] = useState(false);
  const [viewingImageFailed, setViewingImageFailed] = useState(false);
  useEffect(() => { setViewingImageLoaded(false); setViewingImageFailed(false); }, [viewingImage]);
  const [wallpaper, setWallpaper] = useState<string>('default');
  const [wallpaperOpen, setWallpaperOpen] = useState(false);
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const update = () => setIsDarkTheme(root.classList.contains('dark'));
    update();
    const obs = new MutationObserver(update);
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    // A wallpaper picked for this specific chat (per-chat picker) wins.
    // Otherwise the account-level Chat wallpaper from Messages Settings
    // applies; with neither, the chat keeps the default background.
    try {
      const saved = localStorage.getItem(`frianzo_wallpaper_${conversationId}`);
      if (saved) {
        setWallpaper(saved);
        return;
      }
    } catch { /* ignore */ }
    if (user?.chatWallpaper) setWallpaper(user.chatWallpaper);
  }, [conversationId, user?.chatWallpaper]);
  useEffect(() => {
    // Click-to-message prefill (e.g. the Blue Tick feed ad): the ad stores
    // the first message before opening this chat; place it in the composer
    // once, ready for the user to send.
    try {
      const raw = sessionStorage.getItem('frianzo_prefill_message');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { conversationId?: string; text?: string };
      if (parsed.conversationId === conversationId && parsed.text) {
        setText(parsed.text);
        sessionStorage.removeItem('frianzo_prefill_message');
      }
    } catch { /* ignore */ }
  }, [conversationId]);
  function pickWallpaper(id: string) {
    setWallpaper(id);
    setWallpaperOpen(false);
    try {
      if (id === 'default') localStorage.removeItem(`frianzo_wallpaper_${conversationId}`);
      else localStorage.setItem(`frianzo_wallpaper_${conversationId}`, id);
    } catch { /* ignore */ }
  }
  useEffect(() => {
    if (!viewingImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewingImage(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewingImage]);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; id: string } | null>(null);
  const [swipeDx, setSwipeDx] = useState<{ id: string; dx: number } | null>(null);
  const swipeDxRef = useRef<{ id: string; dx: number } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const firstMessageIdRef = useRef<string | null>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingDeleteRef = useRef<{ id: string; timer: ReturnType<typeof setTimeout> | null } | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function showToast(message: string, type: 'success' | 'error') {
    if (toastTimeout.current) clearTimeout(toastTimeout.current);
    setToast({ message, type });
    toastTimeout.current = setTimeout(() => setToast(null), 3000);
  }

  // The local tombstone update the message:deleted broadcast performs —
  // shared so a delete-for-everyone can apply it the moment its own ack
  // lands instead of waiting for the broadcast to come back around.
  function applyDeletedMessage(messageId: string) {
    setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, isDeleted: true, content: '', mediaUrl: null, mediaType: null } : m)));
  }

  function settlePendingDelete(id: string) {
    const record = pendingDeleteRef.current;
    if (record && record.id === id) {
      if (record.timer) clearTimeout(record.timer);
      pendingDeleteRef.current = null;
    }
    setDeletingId((prev) => (prev === id ? null : prev));
  }

  // Single-message delete with real in-flight feedback: the bubble dims
  // with a "Deleting…" affordance until the ack (or the broadcast, or a
  // 15s timeout — mirroring the send flow) settles it.
  function startMessageDelete(id: string, mode: 'me' | 'everyone') {
    if (pendingDeleteRef.current) settlePendingDelete(pendingDeleteRef.current.id);
    const record: { id: string; timer: ReturnType<typeof setTimeout> | null } = { id, timer: null };
    pendingDeleteRef.current = record;
    setDeletingId(id);
    record.timer = setTimeout(() => {
      // No ack within 15s: clear the in-flight state and tell the user.
      // A late ack, if it ever lands, still applies its local effect.
      if (pendingDeleteRef.current === record) pendingDeleteRef.current = null;
      setDeletingId((prev) => (prev === id ? null : prev));
      showToast('Could not delete message.', 'error');
    }, 15000);
    const socket = getSocket();
    socket.emit('message:delete', { messageId: id, mode }, (res: { success: boolean; error?: string }) => {
      settlePendingDelete(id);
      if (!res.success) {
        showToast('Could not delete message.', 'error');
        return;
      }
      if (mode === 'me') {
        setMessages((prev) => prev.filter((m) => m.id !== id));
      } else {
        applyDeletedMessage(id);
      }
    });
  }
  useEffect(() => {
    const pending = takePendingMessageText();
    if (pending) setText(pending);
  }, []);

  // The messages payload also carries the conversation meta (other user,
  // disappearing timer, my request state). Applying it here matters for
  // message requests: they are not part of the inbox list, so the
  // list-based fetch in the effect below can never supply their header.
  function applyConversationMeta(data: any) {
    if (!data) return;
    if (data.otherUser) {
      setOtherUser(data.otherUser);
      fetchBlockStatus(data.otherUser.id).then((res) => {
        if (res.success) setIsBlocked(!!res.data.blockedByMe);
      });
    }
    if (data.disappearingDuration !== undefined) setDisappearing(data.disappearingDuration ?? null);
    if (typeof data.viewerRequestPending === 'boolean') setRequestPendingBoth(data.viewerRequestPending);
  }

  function loadMessages() {
    setLoading(true);
    setLoadError(false);
    fetchMessages(conversationId).then((result) => {
      if (result.success) {
        applyConversationMeta(result.data);
        setMessages(result.data.messages);
        setHasMore(result.data.messages.length >= 30);
        setOtherLastReadAt(result.data.otherLastReadAt ? new Date(result.data.otherLastReadAt) : null);
        setOtherLastDeliveredAt(result.data.otherLastDeliveredAt ? new Date(result.data.otherLastDeliveredAt) : null);
      } else {
        setLoadError(true);
      }
      setLoading(false);
    }).catch(() => {
      setLoadError(true);
      setLoading(false);
    });
  }

  function loadOlderMessages() {
    if (loadingOlder || !hasMore || !messages.length) return;
    setLoadingOlder(true);
    const oldestId = messages[0].id;
    const prevScrollHeight = scrollContainerRef.current?.scrollHeight || 0;
    fetchMessages(conversationId, oldestId).then((result) => {
      if (result.success && result.data.messages.length) {
        setMessages((prev) => [...result.data.messages, ...prev]);
        if (result.data.messages.length < 30) setHasMore(false);
        requestAnimationFrame(() => {
          const el = scrollContainerRef.current;
          if (el) el.scrollTop = el.scrollHeight - prevScrollHeight;
        });
      } else {
        setHasMore(false);
      }
      setLoadingOlder(false);
    }).catch(() => {
      showToast('Could not load older messages.', 'error');
      setLoadingOlder(false);
    });
  }

  // After a socket reconnect, pull the latest page and merge in anything
  // that arrived while this chat was offline (room events are not replayed
  // to a reconnected socket). Resolves true only when the fetch succeeded,
  // so the caller can mark the conversation read afterwards without
  // blue-ticking messages that are not on screen yet.
  function backfillMessages(): Promise<boolean> {
    return fetchMessages(conversationId)
      .then((result) => {
        if (!result.success) return false;
        applyConversationMeta(result.data);
        setOtherLastReadAt(result.data.otherLastReadAt ? new Date(result.data.otherLastReadAt) : null);
        setOtherLastDeliveredAt(result.data.otherLastDeliveredAt ? new Date(result.data.otherLastDeliveredAt) : null);
        const fetched: Message[] = result.data.messages;
        const known = new Set(messagesRef.current.map((m) => m.id));
        const upgrades = new Map<string, Message>();
        const fresh: Message[] = [];
        for (const incoming of fetched) {
          if (known.has(incoming.id)) continue;
          known.add(incoming.id);
          if (incoming.senderId === user?.id) {
            // Same reconciliation as the live echo: a server copy of a
            // still-pending local send replaces that entry in place
            // instead of adding a second bubble.
            const local = findLocalMatch(incoming);
            if (local && !upgrades.has(local.id)) {
              settlePendingSend(local.id);
              pendingSendsRef.current.delete(local.id);
              upgrades.set(local.id, incoming);
              continue;
            }
          }
          fresh.push(incoming);
        }
        if (fresh.length || upgrades.size) {
          setMessages((prev) => {
            const merged = prev.map((m) => upgrades.get(m.id) ?? m);
            const ids = new Set(merged.map((m) => m.id));
            const additions = fresh.filter((m) => !ids.has(m.id));
            if (!additions.length && !upgrades.size) return prev;
            return [...merged, ...additions].sort((a, b) =>
              a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0
            );
          });
        }
        return true;
      })
      .catch(() => false);
  }

  useEffect(() => {
    loadMessages();
    // eslint-disable-next-line react-hooks/exhaustive-deps

    fetchConversations().then((result) => {
      if (result.success) {
        const convo = result.data.find((c: any) => c.id === conversationId);
        if (convo?.otherUser) {
          setOtherUser(convo.otherUser);
          fetchBlockStatus(convo.otherUser.id).then((res) => {
            if (res.success) setIsBlocked(!!res.data.blockedByMe);
          });
        }
        if (convo) setDisappearing(convo.disappearingDuration ?? null);
      }
    });

    const socket = getSocket();

    function handleNewMessage(message: Message) {
      if (message.conversationId !== conversationId) return;
      if (message.senderId === user?.id) {
        // The server echoes our own sends to the whole conversation room
        // (message:new is emitted just before the ack). Upgrade the
        // matching local pending entry in place instead of adding a
        // second bubble; the ack that follows then finds nothing to do.
        const local = findLocalMatch(message);
        if (local) {
          settlePendingSend(local.id);
          pendingSendsRef.current.delete(local.id);
          setMessages((prev) => prev.map((m) => (m.id === local.id ? message : m)));
          return;
        }
      }
      setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
      if (message.senderId !== user?.id) {
        emitRead(socket);
      }
    }
    function handleTypingStart({ conversationId: cid, userId }: { conversationId: string; userId: string }) {
      if (cid === conversationId && userId !== user?.id) setOtherTyping(true);
    }
    function handleTypingStop({ conversationId: cid, userId }: { conversationId: string; userId: string }) {
      if (cid === conversationId && userId !== user?.id) setOtherTyping(false);
    }
    function handlePresenceOnline({ userId }: { userId: string }) {
      setOtherUser((prev) => (prev && prev.id === userId ? { ...prev, isOnline: true } : prev));
    }
    function handlePresenceOffline({ userId, lastActiveAt }: { userId: string; lastActiveAt: string }) {
      setOtherUser((prev) => (prev && prev.id === userId ? { ...prev, isOnline: false, lastActiveAt } : prev));
    }
    // The other person opened this chat (or the app came online and caught
    // up) — flip our sent messages' ticks to reflect that.
    function handleConversationRead({ conversationId: cid, userId, readAt }: { conversationId: string; userId: string; readAt: string }) {
      if (cid !== conversationId || userId === user?.id) return;
      const at = new Date(readAt);
      setOtherLastReadAt(at);
      setOtherLastDeliveredAt(at);
    }
    function handleConversationDelivered({ conversationId: cid, userId, deliveredAt }: { conversationId: string; userId: string; deliveredAt: string }) {
      if (cid !== conversationId || userId === user?.id) return;
      setOtherLastDeliveredAt(new Date(deliveredAt));
    }

    function handleMessageDeleted({ messageId }: { messageId: string }) {
      applyDeletedMessage(messageId);
      settlePendingDelete(messageId);
    }
    function handleMessageEdited(message: Message) {
      setMessages((prev) => prev.map((m) => (m.id === message.id ? message : m)));
    }
    function handleMessageReaction({ messageId, reactions }: { messageId: string; reactions: { userId: string; emoji: string }[] }) {
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, reactions } : m)));
    }
    function handleMessagePinned({ messageId, pinnedAt, pinnedById }: { messageId: string; pinnedAt: string | null; pinnedById: string | null }) {
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, pinnedAt, pinnedById } : m)));
    }

    socket.on('message:edited', handleMessageEdited);
    socket.on('message:reaction', handleMessageReaction);
    socket.on('message:pinned', handleMessagePinned);
    socket.on('message:new', handleNewMessage);
    socket.on('message:deleted', handleMessageDeleted);
    socket.on('typing:start', handleTypingStart);
    socket.on('typing:stop', handleTypingStop);
    socket.on('presence:online', handlePresenceOnline);
    socket.on('presence:offline', handlePresenceOffline);
    socket.on('conversation:read', handleConversationRead);
    socket.on('conversation:delivered', handleConversationDelivered);
    let hasConnected = false;
    const handleConnect = () => {
      setIsOffline(false);
      // Rejoin this conversation's room after a reconnect — rooms are
      // joined at connection time, so a chat created after the first
      // connect would otherwise never deliver live events.
      socket.emit('conversation:join', { conversationId });
      if (!hasConnected) {
        hasConnected = true;
        emitRead(socket);
        return;
      }
      // A reconnect means messages sent while this chat was offline were
      // never delivered here. Fetch and show them first, and only then
      // mark the conversation read — emitting read first would blue-tick
      // messages this screen has not displayed.
      backfillMessages().then((ok) => {
        if (ok) emitRead(socket);
      });
    };
    const handleDisconnect = () => setIsOffline(true);
    setIsOffline(!socket.connected);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.emit('conversation:join', { conversationId });
    emitRead(socket);

    return () => {
      // Tell the server this socket stopped viewing the conversation, so
      // it resumes sending phone pushes for new messages here.
      socket.emit('conversation:leave', { conversationId });
      socket.off('message:new', handleNewMessage);
      socket.off('message:edited', handleMessageEdited);
      socket.off('message:reaction', handleMessageReaction);
      socket.off('message:pinned', handleMessagePinned);
      socket.off('message:deleted', handleMessageDeleted);
      socket.off('typing:start', handleTypingStart);
      socket.off('typing:stop', handleTypingStop);
      socket.off('presence:online', handlePresenceOnline);
      socket.off('presence:offline', handlePresenceOffline);
      socket.off('conversation:read', handleConversationRead);
      socket.off('conversation:delivered', handleConversationDelivered);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
    };
  }, [conversationId, user?.id]);

  const loadOlderRef = useRef(loadOlderMessages);
  loadOlderRef.current = loadOlderMessages;

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const onScroll = () => {
      isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
      // Near the top: pull in older messages automatically (WhatsApp-style)
      // instead of leaving the user to find the load-older button. The
      // loader guards itself (already loading / nothing more) and keeps
      // the scroll position steady after the older page is prepended.
      if (el.scrollTop < 120) loadOlderRef.current();
    };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!messages.length) {
      firstMessageIdRef.current = null;
      return;
    }
    const firstId = messages[0].id;
    const isPrepend = firstMessageIdRef.current !== null && firstMessageIdRef.current !== firstId;
    firstMessageIdRef.current = firstId;
    if (isPrepend) return;
    const lastMsg = messages[messages.length - 1];
    const isMine = lastMsg?.senderId === user?.id;
    if (isMine || isNearBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, user?.id]);

  // Stop any in-progress recording  // Stop any in-progress recording (mic + timer) if this page unmounts
  // mid-recording, e.g. the user navigates away with the back button.
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function handleTyping(value: string) {
    setText(value);
    const socket = getSocket();
    socket.emit('typing:start', { conversationId });
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      socket.emit('typing:stop', { conversationId });
    }, 1500);
  }

  const MAX_MESSAGE_LENGTH = 2000;

  // --- Optimistic (local) sends ----------------------------------------
  // A sent message appears instantly as a local bubble marked 'sending'
  // (clock). The server ack — or the message:new echo, whichever reaches
  // us first — replaces that same entry with the real message. If neither
  // arrives within 15s the entry flips to 'failed' and can be retried by
  // tapping it. Matching is per-entry: the ack callback closes over its
  // own local id, and the emit payload is left exactly as before (the
  // server destructures fixed fields, so a clientId would be ignored and
  // never echoed back).

  function showSendNotice(message: string) {
    if (sendNoticeTimeout.current) clearTimeout(sendNoticeTimeout.current);
    setSendNotice(message);
    sendNoticeTimeout.current = setTimeout(() => setSendNotice(null), 5000);
  }

  function settlePendingSend(clientId: string) {
    const record = pendingSendsRef.current.get(clientId);
    if (!record) return;
    if (record.timer) {
      clearTimeout(record.timer);
      record.timer = null;
    }
    if (!record.settled) {
      record.settled = true;
      record.onSettled?.();
    }
  }

  function markLocalStatus(clientId: string, localStatus: 'sending' | 'failed') {
    setMessages((prev) => prev.map((m) => (m.id === clientId ? { ...m, localStatus } : m)));
  }

  function armAckTimer(clientId: string) {
    const record = pendingSendsRef.current.get(clientId);
    if (!record) return;
    if (record.timer) clearTimeout(record.timer);
    record.timer = setTimeout(() => {
      // No ack within 15s: the bubble becomes 'failed'. The emit may
      // still be buffered by the socket (offline) — its late ack, if it
      // ever lands, upgrades this same entry, so nothing is lost and
      // nothing is doubled.
      markLocalStatus(clientId, 'failed');
      settlePendingSend(clientId);
    }, 15000);
  }

  function handleSendAck(
    clientId: string,
    res: { success: boolean; data?: Message; error?: string; delivered?: boolean }
  ) {
    if (res?.success && res.delivered) setOtherLastDeliveredAt(new Date());
    const record = pendingSendsRef.current.get(clientId);
    if (!record) return; // already reconciled by the message:new echo
    record.ackPending = false;
    settlePendingSend(clientId);
    if (res?.success && res.data) {
      pendingSendsRef.current.delete(clientId);
      const saved = res.data;
      setMessages((prev) => {
        // message:new may have appended the server message already; then
        // just drop the local entry instead of replacing it (no dupes).
        if (prev.some((m) => m.id === saved.id)) return prev.filter((m) => m.id !== clientId);
        return prev.map((m) => (m.id === clientId ? saved : m));
      });
    } else {
      // Any ack error flips the entry to 'failed' (tap to retry). Policy
      // rejections additionally explain themselves in the subtle inline
      // notice; the generic red toast is gone for send failures.
      markLocalStatus(clientId, 'failed');
      if (res?.error && SEND_POLICY_ERRORS[res.error]) {
        showSendNotice(SEND_POLICY_ERRORS[res.error]);
      }
    }
  }

  function emitPendingSend(clientId: string) {
    const record = pendingSendsRef.current.get(clientId);
    if (!record || record.ackPending) return;
    record.ackPending = true;
    markLocalStatus(clientId, 'sending');
    armAckTimer(clientId);
    getSocket().emit('message:send', record.payload, (res: {
      success: boolean;
      data?: Message;
      error?: string;
      delivered?: boolean;
    }) => handleSendAck(clientId, res));
  }

  function addLocalMessage(
    partial: {
      content: string;
      mediaUrl?: string;
      mediaType?: 'image' | 'voice';
      voiceDuration?: number;
      replyToId?: string;
      replyTo?: Message['replyTo'];
    },
    onSettled?: () => void
  ): string {
    localIdCounterRef.current += 1;
    const clientId = `local-${localIdCounterRef.current}`;
    const entry: Message = {
      id: clientId,
      conversationId,
      senderId: user?.id || '',
      content: partial.content,
      mediaUrl: partial.mediaUrl ?? null,
      mediaType: partial.mediaType ?? null,
      voiceDuration: partial.voiceDuration ?? null,
      replyToId: partial.replyToId ?? null,
      replyTo: partial.replyTo ?? null,
      createdAt: new Date().toISOString(),
      localStatus: 'sending',
    };
    pendingSendsRef.current.set(clientId, {
      payload: {
        conversationId,
        content: partial.content,
        replyToId: partial.replyToId,
        mediaUrl: partial.mediaUrl,
        mediaType: partial.mediaType,
        voiceDuration: partial.voiceDuration,
      },
      ackPending: false,
      settled: false,
      timer: null,
      onSettled,
    });
    setMessages((prev) => [...prev, entry]);
    return clientId;
  }

  // Find the single local entry an incoming own-message echo belongs to.
  // Media URLs are unique per upload; text matches by content. If the
  // match is ambiguous (e.g. the same text is pending twice), return null
  // and let each entry's own ack reconcile it instead.
  function findLocalMatch(incoming: Message): Message | null {
    const locals = messagesRef.current.filter((m) => m.localStatus);
    if (!locals.length) return null;
    const matches = locals.filter((m) =>
      incoming.mediaUrl
        ? m.mediaUrl === incoming.mediaUrl && m.mediaType === incoming.mediaType
        : !m.mediaUrl && m.content === incoming.content
    );
    return matches.length === 1 ? matches[0] : null;
  }

  function retryLocalMessage(m: Message) {
    if (m.localStatus !== 'failed') return;
    const record = pendingSendsRef.current.get(m.id);
    if (!record) return;
    if (record.ackPending) {
      // The first emit never resolved (e.g. still buffered in the socket
      // while offline). Emitting again would deliver the message twice —
      // just show 'sending' again and keep waiting on the original emit.
      markLocalStatus(m.id, 'sending');
      armAckTimer(m.id);
      return;
    }
    emitPendingSend(m.id);
  }

  async function sendMessage() {
    const content = text.trim();
    if (!content || sendingRef.current) return;
    if (content.length > MAX_MESSAGE_LENGTH) {
      showToast(`Message is too long (max ${MAX_MESSAGE_LENGTH} characters).`, 'error');
      return;
    }
    const socket = getSocket();
    sendingRef.current = true;
    setSending(true);
    const done = () => { sendingRef.current = false; setSending(false); };
    const ackTimer = setTimeout(done, 15000);
    if (editingMessage) {
      socket.emit('message:edit', { messageId: editingMessage.id, content }, (res: { success: boolean; error?: string }) => {
        clearTimeout(ackTimer);
        if (res.success) {
          setEditingMessage(null);
          setText('');
          resetComposerHeight();
        } else {
          showToast('Could not edit message.', 'error');
        }
        done();
      });
      return;
    }
    clearTimeout(ackTimer);
    // Optimistic send: append the local bubble and clear the composer
    // immediately. The `done` guard releases when the send settles (ack,
    // echo, or the 15s timer — whichever comes first).
    const replyTarget = replyTo;
    const clientId = addLocalMessage(
      {
        content,
        replyToId: replyTarget?.id || undefined,
        replyTo: replyTarget
          ? {
              id: replyTarget.id,
              content: replyTarget.content,
              mediaType: replyTarget.mediaType,
              sender: replyTarget.sender
                ? { displayName: replyTarget.sender.displayName, username: replyTarget.sender.username }
                : null,
            }
          : null,
      },
      done
    );
    setText('');
    resetComposerHeight();
    setReplyTo(null);
    socket.emit('typing:stop', { conversationId });
    emitPendingSend(clientId);
  }

  function sendMediaMessage(mediaUrl: string, mediaType: 'image' | 'voice', voiceDuration?: number) {
    // The media is already uploaded at this point; the send itself gets
    // the same optimistic treatment as text (sending → sent/failed, tap
    // to retry re-emits the same uploaded URL).
    const clientId = addLocalMessage({ content: '', mediaUrl, mediaType, voiceDuration });
    emitPendingSend(clientId);
  }

  async function handlePickImage(file: File) {
    if (file.size > 10 * 1024 * 1024) {
      showToast('Photo is too large (max 10 MB).', 'error');
      if (imageInputRef.current) imageInputRef.current.value = '';
      return;
    }
    setUploadingMedia(true);
    const result = await uploadChatMedia(file, file.name);
    setUploadingMedia(false);
    if (imageInputRef.current) imageInputRef.current.value = '';
    if (!result.success) {
      showToast(result.error?.message || 'Could not upload photo.', 'error');
      return;
    }
    sendMediaMessage(result.data.url, 'image');
  }

  async function startRecording() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      showToast('Microphone is not available here.', 'error');
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      const message =
        name === 'NotAllowedError' || name === 'SecurityError'
          ? 'Microphone permission denied. Please allow microphone access.'
          : name === 'NotFoundError'
            ? 'No microphone was found on this device.'
            : name === 'NotReadableError'
              ? 'Microphone is busy or unavailable. Please try again.'
              : 'Could not access the microphone. Please try again.';
      showToast(message, 'error');
      return;
    }

    streamRef.current = stream;

    try {
      const mimeTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const mimeType = mimeTypes.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();

      const startedAt = Date.now();
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        const secs = Math.floor((Date.now() - startedAt) / 1000);
        setRecordSeconds(secs);
        if (secs >= 120) {
          showToast('Voice message limit is 2 minutes.', 'error');
          // Over the cap: discard the recording. Passing false here used
          // to upload and send it anyway, right under the error toast.
          stopRecording(true);
        }
      }, 500);
      (recorder as any)._startedAt = startedAt;
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      showToast('Voice recording is not supported on this device.', 'error');
    }
  }

  function stopRecording(discard = false) {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;
    if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    const startedAt = (recorder as any)._startedAt || Date.now();
    const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));

    recorder.onstop = async () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      setRecording(false);
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      chunksRef.current = [];
      if (discard || blob.size === 0) return;
      setUploadingMedia(true);
      const result = await uploadChatMedia(blob, 'voice-message.webm');
      setUploadingMedia(false);
      if (!result.success) {
        showToast(result.error?.message || 'Could not upload voice message.', 'error');
        return;
      }
      sendMediaMessage(result.data.url, 'voice', duration);
    };
    recorder.stop();
  }

  function cancelRecording() {
    stopRecording(true);
  }

  function handleMicClick() {
    if (recording) stopRecording();
    else startRecording();
  }

  function handleCopyMessage() {
    if (!actionMenuFor?.content) return;
    navigator.clipboard?.writeText(actionMenuFor.content)
      .then(() => showToast('Copied to clipboard.', 'success'))
      .catch(() => showToast('Could not copy.', 'error'));
    setActionMenuFor(null);
    setActionMenuPosition(null);
  }

  function startLongPress(m: Message, clientX?: number, clientY?: number) {
    if (m.isDeleted || m.localStatus || selectedMessageIds.length) return;
    longPressTimer.current = setTimeout(() => {
      const left = Math.max(8, Math.min((clientX ?? window.innerWidth / 2) - 145, window.innerWidth - 298));
      const top = Math.max(70, Math.min((clientY ?? window.innerHeight / 2) - 115, window.innerHeight - 190));
      setActionMenuPosition({ left, top });
      setActionMenuFor(m);
    }, 450);
  }
  function cancelLongPress() {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
  }

  function handleBubbleTouchStart(m: Message, e: React.TouchEvent) {
    const t = e.touches[0];
    if (t) swipeStartRef.current = { x: t.clientX, y: t.clientY, id: m.id };
    startLongPress(m, t?.clientX, t?.clientY);
  }
  function handleBubbleTouchMove(m: Message, e: React.TouchEvent) {
    const s = swipeStartRef.current;
    const t = e.touches[0];
    if (!s || !t || s.id !== m.id) {
      cancelLongPress();
      return;
    }
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (dx > 10 && dx > Math.abs(dy)) {
      cancelLongPress();
      const v = { id: m.id, dx: Math.min(dx, 90) };
      swipeDxRef.current = v;
      setSwipeDx(v);
    } else if (Math.abs(dy) > 10 || Math.abs(dx) > 10) {
      cancelLongPress();
      swipeDxRef.current = null;
      setSwipeDx(null);
    }
  }
  function handleBubbleTouchEnd(m: Message) {
    const s = swipeDxRef.current;
    swipeStartRef.current = null;
    swipeDxRef.current = null;
    setSwipeDx(null);
    cancelLongPress();
    if (s && s.id === m.id && s.dx > 55 && !m.isDeleted && !m.localStatus && !selectedMessageIds.length) {
      setReplyTo(m);
    }
  }
  function handleBubbleTouchCancel() {
    swipeStartRef.current = null;
    swipeDxRef.current = null;
    setSwipeDx(null);
    cancelLongPress();
  }

  function enterSelectionMode(message: Message) {
    if (message.isDeleted || message.localStatus) return;
    setActionMenuFor(null);
    setSelectedMessageIds((prev) => (prev.includes(message.id) ? prev : [...prev, message.id]));
  }

  function toggleSelectedMessage(message: Message) {
    if (message.isDeleted || message.localStatus) return;
    setSelectedMessageIds((prev) =>
      prev.includes(message.id) ? prev.filter((id) => id !== message.id) : [...prev, message.id]
    );
  }

  function exitSelectionMode() {
    setSelectedMessageIds([]);
    setForwardPickerOpen(false);
  }

  async function openForwardPicker() {
    if (!selectedMessageIds.length) return;
    const result = await fetchConversations();
    if (!result.success) {
      showToast('Could not load chats.', 'error');
      return;
    }
    setForwardTargets(result.data.filter((c: any) => c.id !== conversationId && c.otherUser));
    setSelectedForwardTargetIds([]);
    setForwardPickerOpen(true);
  }

  async function sendForwardedMessages() {
    const selected = messages.filter((m) => selectedMessageIds.includes(m.id) && !m.isDeleted);
    if (!selected.length || !selectedForwardTargetIds.length || forwarding || !user?.id) return;

    setForwarding(true);
    try {
      for (const targetConversationId of selectedForwardTargetIds) {
        for (const message of selected) {
          const content = message.content || '';
          await new Promise<void>((resolve, reject) => {
            getSocket().emit('message:send', {
              conversationId: targetConversationId,
              content,
              mediaUrl: message.mediaUrl || undefined,
              mediaType: message.mediaType || undefined,
              voiceDuration: message.voiceDuration || undefined,
              isForwarded: message.senderId !== user?.id,
            }, (res: { success: boolean; error?: string }) => res.success ? resolve() : reject(new Error(res.error || 'SEND_FAILED')));
          });
        }
      }

      setForwardPickerOpen(false);
      setSelectedForwardTargetIds([]);
      setSelectedMessageIds([]);
      showToast('Message forwarded.', 'success');
    } catch {
      showToast('Could not forward message.', 'error');
    } finally {
      setForwarding(false);
    }
  }

  function handleDeleteForMe() {
    if (!deleteMenuFor) return;
    const id = deleteMenuFor.id;
    setDeleteMenuFor(null);
    startMessageDelete(id, 'me');
  }
  const deleteMenuForEveryoneAllowed = !!deleteMenuFor && deleteMenuFor.senderId === user?.id;

  function handleDeleteForEveryone() {
    if (!deleteMenuFor) return;
    const id = deleteMenuFor.id;
    setDeleteMenuFor(null);
    startMessageDelete(id, 'everyone');
  }

  function openReportModal() {
    setMoreOpen(false);
    setReportReason(null);
    setReportDetails('');
    setReportModalOpen(true);
  }

  async function submitReport() {
    if (!otherUser || !reportReason || reportSubmitting) return;
    // Details are mandatory when the reason is 'Other' (user-ordered
    // 2026-11-26) — the Submit button is disabled until they are written.
    if (reportReason === 'other' && !reportDetails.trim()) return;
    setReportSubmitting(true);
    const details = reportReason === 'other' ? reportDetails.trim() || undefined : undefined;
    const result = await reportUser(otherUser.id, reportReason, details);
    setReportSubmitting(false);
    setReportModalOpen(false);
    if (result.success) showToast('Reported. Thank you.', 'success');
    else showToast(result.error?.message || 'Could not report this user.', 'error');
  }

  async function handleAcceptRequest() {
    if (requestActionLoading) return;
    setRequestActionLoading(true);
    const result = await acceptMessageRequest(conversationId);
    setRequestActionLoading(false);
    if (result?.success) {
      setRequestPendingBoth(false);
      // Accepted: from here the conversation behaves normally, including
      // read marks — mark what is on screen as read right away.
      getSocket().emit('conversation:read', { conversationId });
      showToast('Request accepted.', 'success');
    } else {
      showToast('Could not accept this request.', 'error');
    }
  }

  async function handleDeleteRequest() {
    if (requestActionLoading) return;
    setRequestActionLoading(true);
    const result = await apiDeleteConversation(conversationId);
    setRequestActionLoading(false);
    if (result?.success) {
      router.push('/messages/requests');
    } else {
      showToast('Could not delete this request.', 'error');
    }
  }

  async function handleBlock() {
    if (!otherUser || blockActionLoading) return;
    setBlockSheetOpen(false);
    setBlockActionLoading(true);
    const result = await blockUser(otherUser.id);
    setBlockActionLoading(false);
    if (result.success) {
      setIsBlocked(true);
      showToast(`You blocked ${otherUser.displayName || otherUser.username}.`, 'success');
    } else {
      showToast(result.error?.message || 'Could not block this user.', 'error');
    }
  }

  async function handleUnblock() {
    if (!otherUser || blockActionLoading) return;
    setMoreOpen(false);
    setBlockActionLoading(true);
    const result = await unblockUser(otherUser.id);
    setBlockActionLoading(false);
    if (result.success) {
      setIsBlocked(false);
      showToast(`You unblocked ${otherUser.displayName || otherUser.username}.`, 'success');
    } else {
      showToast(result.error?.message || 'Could not unblock this user.', 'error');
    }
  }

  const displayName = otherUser?.displayName || otherUser?.username || 'Chat';
  const statusText = otherTyping ? 'Typing...' : otherUser?.isOnline ? 'Online' : formatLastSeen(otherUser?.lastActiveAt);
  const pinnedMessages = messages
    .filter((m) => !!m.pinnedAt && !m.isDeleted)
    .sort((a, b) => new Date(b.pinnedAt!).getTime() - new Date(a.pinnedAt!).getTime());
  const activePinnedMessage = pinnedMessages.length ? pinnedMessages[pinnedBannerIndex % pinnedMessages.length] : null;

  function handlePinnedBannerClick() {
    if (!activePinnedMessage) return;
    document.getElementById(`message-${activePinnedMessage.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (pinnedMessages.length > 1) setPinnedBannerIndex((prev) => (prev + 1) % pinnedMessages.length);
  }

  return (
    <div
      className="mx-auto flex h-[100dvh] max-w-xl flex-col"
      style={{ overscrollBehaviorX: 'none', touchAction: 'pan-y' }}
    >
      {toast && (
        <div
          className={`fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-sm font-medium text-white shadow-lg transition-opacity ${
            toast.type === 'success' ? 'bg-slate-900' : 'bg-red-600'
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 border-b bg-white px-3 py-3">
        <div className="flex items-center gap-2">
          <button onClick={() => router.push('/messages')} aria-label="Back">
            <BackIcon />
          </button>
          {otherUser?.profilePictureUrl ? (
            <img src={otherUser.profilePictureUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-600">
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <p className="flex items-center gap-1 font-semibold leading-tight">{displayName}{otherUser?.isVerified && <VerifiedBadge size="sm" />}</p>
            <p className={`text-xs leading-tight ${otherUser?.isOnline ? 'text-green-600' : 'text-slate-400'}`}>
              {otherTyping ? <TypingDots /> : statusText}
            </p>
          </div>
        </div>
        <div className="relative">
          <button onClick={() => setMoreOpen(!moreOpen)} aria-label="More options" className="p-1 text-slate-600">
            <MoreIcon />
          </button>
          {moreOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMoreOpen(false)} onTouchStart={() => setMoreOpen(false)} />
              <div className="absolute right-0 top-full z-20 mt-1 w-44 rounded-lg border bg-white py-1 shadow-lg" onMouseLeave={() => setMoreOpen(false)}>
              {otherUser && (
                <Link
                  href={`/u/${otherUser.username}`}
                  onClick={() => setMoreOpen(false)}
                  className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                >
                  View profile
                </Link>
              )}
              {isBlocked ? (
                <button onClick={handleUnblock} className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50">
                  Unblock user
                </button>
              ) : (
                <button onClick={() => { setMoreOpen(false); setBlockSheetOpen(true); }} className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-slate-50">
                  Block user
                </button>
              )}
              <button onClick={openReportModal} className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50">
                Report
              </button>
              <button onClick={() => { setMoreOpen(false); setWallpaperOpen(true); }} className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50">
                Wallpaper
              </button>
            </div>
            </>
          )}
        </div>
      </div>

      {isOffline && (
        <div className="flex items-center justify-center gap-2 bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-800">
          <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
          You're offline — messages will send when you reconnect.
        </div>
      )}

      {disappearing && (
        <div className="flex items-center justify-center gap-1.5 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
          Messages disappear after {disappearing === 3600 ? '1 hour' : disappearing === 86400 ? '24 hours' : disappearing === 604800 ? '7 days' : '90 days'}
        </div>
      )}

      {/* Floating load-older pill: pinned at the top of the chat viewport (below the
          header and the strips above, which are in normal flow before this anchor).
          A tap target is never intercepted by the app wrapper's pull-to-refresh,
          unlike the scroll gesture that history loading normally needs. */}
      {!loading && hasMore && messages.length > 0 && (
        <div className="relative z-20">
          <button
            onClick={loadOlderMessages}
            disabled={loadingOlder}
            className="absolute left-1/2 top-2 -translate-x-1/2 rounded-full border border-slate-200 bg-white/90 px-4 py-1.5 text-xs font-semibold text-slate-600 shadow-md hover:bg-slate-50 disabled:opacity-50"
          >
            {loadingOlder ? 'Loading...' : 'Load older messages'}
          </button>
        </div>
      )}

      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-3 py-3"
        style={{ overscrollBehaviorX: 'none', touchAction: 'pan-y', ...chatWallpaperStyle(wallpaper, isDarkTheme) }}
      >
        {activePinnedMessage && (
          <button
            type="button"
            onClick={handlePinnedBannerClick}
            className="sticky top-0 z-10 mb-3 flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left"
            aria-label="Open pinned message"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
              <PinIcon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-slate-500">Pinned message</span>
              <span className="mt-0.5 block break-words text-sm leading-5 text-slate-800">
                {activePinnedMessage.content || (activePinnedMessage.mediaType === 'image' ? 'Photo' : activePinnedMessage.mediaType === 'voice' ? 'Voice message' : 'Message')}
              </span>
            </span>
            {pinnedMessages.length > 1 && (
              <span className="shrink-0 text-[11px] font-medium text-slate-500">
                {pinnedBannerIndex % pinnedMessages.length + 1}/{pinnedMessages.length}
              </span>
            )}
          </button>
        )}
        {!loading && otherUser && (
          <div className="flex flex-col items-center gap-2 py-6">
            {otherUser.profilePictureUrl ? (
              <img
                src={otherUser.profilePictureUrl}
                alt={displayName}
                className="h-20 w-20 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-200 text-2xl font-semibold text-slate-600">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <p className="text-lg font-semibold text-slate-900">{displayName}</p>
            <Link
              href={`/u/${otherUser.username}`}
              className="rounded-full border px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              View profile
            </Link>
          </div>
        )}

        {loading && (
          <div className="animate-pulse" role="status" aria-label="Loading messages">
            <div className="flex justify-center pb-1 pt-3"><div className="h-6 w-24 rounded-full bg-slate-200" /></div>
            <div className="mt-2 flex justify-start"><div className="h-12 w-2/3 max-w-[75%] rounded-2xl rounded-bl-md bg-slate-200" /></div>
            <div className="mt-2 flex justify-end"><div className="h-10 w-1/2 max-w-[75%] rounded-2xl rounded-br-md bg-slate-200" /></div>
            <div className="mt-0.5 flex justify-end"><div className="h-14 w-3/5 max-w-[75%] rounded-2xl rounded-br-md bg-slate-200" /></div>
            <div className="mt-2 flex justify-start"><div className="h-10 w-2/5 max-w-[75%] rounded-2xl rounded-bl-md bg-slate-200" /></div>
            <div className="mt-2 flex justify-end"><div className="h-12 w-1/3 max-w-[75%] rounded-2xl rounded-br-md bg-slate-200" /></div>
          </div>
        )}
        {!loading && loadError && (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <p className="text-sm font-semibold text-slate-800">Couldn't load messages</p>
            <p className="mt-1 text-xs text-slate-500">Check your connection and try again.</p>
            <button onClick={loadMessages} className="mt-3 rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white">Retry</button>
          </div>
        )}
        {!loading && !loadError && messages.length === 0 && (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <p className="text-sm font-semibold text-slate-800">No messages yet</p>
            <p className="mt-1 text-xs text-slate-500">Say hello to start the conversation.</p>
          </div>
        )}
        <div className="pb-2">
          {!loading && hasMore && messages.length > 0 && (
            <div className="flex justify-center pb-2 pt-1">
              <button
                onClick={loadOlderMessages}
                disabled={loadingOlder}
                className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-600 shadow-sm hover:bg-slate-50 disabled:opacity-50"
              >
                {loadingOlder ? 'Loading...' : 'Load older messages'}
              </button>
            </div>
          )}
          {messages.map((m, idx) => {
            const isMine = m.senderId === user?.id;
            const status = isMine ? messageStatus(m, otherLastReadAt, otherLastDeliveredAt) : null;
            const isImage = m.mediaType === 'image' && m.mediaUrl;
            const isVoice = m.mediaType === 'voice' && m.mediaUrl;
            const isSelected = selectedMessageIds.includes(m.id);
            const prev = messages[idx - 1];
            const showDateSeparator = !prev || new Date(m.createdAt).toDateString() !== new Date(prev.createdAt).toDateString();
            const grouped = !!prev && prev.senderId === m.senderId && !showDateSeparator;
            return (
              <Fragment key={m.id}>
              {showDateSeparator && (
                <div className="flex justify-center pb-1 pt-3">
                  <span className="rounded-full bg-slate-200/90 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">{formatDateSeparator(m.createdAt)}</span>
                </div>
              )}
              <div id={`message-${m.id}`} className={`flex ${isMine ? 'justify-end' : 'justify-start'} ${showDateSeparator ? 'mt-1' : grouped ? 'mt-0.5' : 'mt-2'}`}>
                {swipeDx?.id === m.id && (
                  <span className="mr-1 flex h-8 w-8 items-center justify-center self-center rounded-full bg-slate-200 text-slate-600">
                    <ReplyIcon />
                  </span>
                )}
                <div
                  onTouchStart={(e) => handleBubbleTouchStart(m, e)}
                  onTouchEnd={() => handleBubbleTouchEnd(m)}
                  onTouchCancel={handleBubbleTouchCancel}
                  onTouchMove={(e) => handleBubbleTouchMove(m, e)}
                  onClick={() => {
                    if (selectedMessageIds.length) {
                      toggleSelectedMessage(m);
                      return;
                    }
                    if (m.localStatus === 'failed') retryLocalMessage(m);
                  }}
                  onCopy={(e) => e.preventDefault()}
                  onCut={(e) => e.preventDefault()}
                  onDragStart={(e) => e.preventDefault()}
                  onContextMenu={(e) => { e.preventDefault(); if (!m.isDeleted && !m.localStatus) setActionMenuFor(m); }}
                  style={{ WebkitUserSelect: 'none', userSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'pan-y', transform: swipeDx?.id === m.id ? `translateX(${swipeDx.dx}px)` : undefined, transition: swipeDx?.id === m.id ? 'none' : 'transform 0.15s ease' }}
                  className={`max-w-[75%] text-[16px] leading-relaxed shadow-sm transition ${deletingId === m.id ? 'opacity-60' : ''} ${isSelected ? 'ring-2 ring-blue-500 ring-offset-2' : ''} ${
                    isMine ? 'rounded-2xl rounded-br-md' : 'rounded-2xl rounded-bl-md'
                  } ${
                    m.isDeleted ? 'bg-slate-100 italic text-slate-400' :
                    isImage ? '' : m.pinnedAt ? 'bg-white text-slate-900 ring-2 ring-amber-300 ring-offset-1' : isVoice ? (isMine ? 'bg-[#dcf8c6]' : 'bg-slate-100') : isMine ? 'bg-[#dcf8c6] text-[#111827]' : 'bg-slate-100 text-slate-800'
                  } ${m.isDeleted ? 'px-3 py-2' : isImage ? 'p-1.5' : isVoice ? 'px-1 py-1' : 'px-3 py-2'}`}
                >
                  {m.isDeleted ? (
                    <p>This message was deleted</p>
                  ) : (
                    <>
                      {m.isForwarded && (
                        <div className="mb-1 flex items-center gap-1 text-[11px] font-medium italic text-slate-500">Forwarded</div>
                      )}
                      {isImage && (
                        <img
                          src={m.mediaUrl!}
                          alt=""
                          onClick={(e) => {
                            if (m.localStatus === 'failed') {
                              e.stopPropagation();
                              retryLocalMessage(m);
                              return;
                            }
                            if (!selectedMessageIds.length) { e.stopPropagation(); setViewingImage(m.mediaUrl!); }
                          }}
                          className="max-h-72 w-full rounded-xl object-cover"
                        />
                      )}
                      {isVoice && (
                        <VoiceMessagePlayer url={m.mediaUrl!} duration={m.voiceDuration} isMine={isMine} />
                      )}
                      {m.replyTo && (
                        <div className={`mb-1.5 overflow-hidden rounded-lg ${isMine ? 'bg-green-800/10' : 'bg-slate-500/10'}`}>
                          <div className={`border-l-4 px-2 py-1 ${isMine ? 'border-green-600' : 'border-slate-400'}`}>
                            <p className={`text-xs font-semibold ${isMine ? 'text-green-700' : 'text-slate-600'}`}>{m.replyTo.sender?.displayName || 'Message'}</p>
                            <p className="truncate text-xs text-slate-500">{m.replyTo.content || (m.replyTo.mediaType === 'image' ? 'Photo' : m.replyTo.mediaType === 'voice' ? 'Voice message' : 'Message')}</p>
                          </div>
                        </div>
                      )}
                      {m.content && (
                        <p className={`break-words ${isImage ? 'px-1.5 pt-1' : ''}`}>
                          {renderMessageText(m.content, isMine)}
                        </p>
                      )}
                      <div className={`flex items-center justify-end gap-1 ${isMine ? 'text-slate-500' : 'text-slate-400'} ${isImage ? 'px-1.5 pb-0.5 pt-1' : 'mt-1'}`}>
                        {(m as any).expiresAt && (
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-amber-500"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                        )}
                        <span className="text-[11px]">{m.editedAt ? 'edited · ' : ''}{formatMessageTime(m.createdAt)}</span>
                        {isMine && (m.localStatus === 'sending' ? (
                          <ClockIcon />
                        ) : m.localStatus === 'failed' ? (
                          <span className="flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center rounded-full bg-red-600 text-[9px] font-bold leading-none text-white">!</span>
                        ) : (
                          status && <Ticks status={status} />
                        ))}
                      </div>
                      {m.localStatus === 'failed' && (
                        <p className="mt-0.5 text-right text-[11px] font-medium text-red-600">Not sent · Tap to retry</p>
                      )}
                      {deletingId === m.id && (
                        <p className="mt-0.5 flex items-center justify-end gap-1 text-[11px] font-medium text-slate-500">
                          <SpinnerIcon /> Deleting…
                        </p>
                      )}
                      {m.reactions?.length ? <div className="mt-1 flex flex-wrap gap-1">{Array.from(new Set(m.reactions.map((r) => r.emoji))).map((emoji) => <span key={emoji} className="rounded-full border bg-white px-1.5 py-0.5 text-xs">{emoji}</span>)}</div> : null}
                      {m.pinnedAt && <div className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-amber-700"><PinIcon /> <span>Pinned</span></div>}
                    </>
                  )}
                </div>
              </div>
              </Fragment>
            );
          })}
          {otherTyping && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3 shadow-sm" aria-label="Typing">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-500" style={{ animationDelay: '0ms' }} />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-500" style={{ animationDelay: '150ms' }} />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-500" style={{ animationDelay: '300ms' }} />
                </span>
              </div>
            </div>
          )}
        </div>
        <div ref={bottomRef} />
      </div>

      {sendNotice && (
        <div className="border-t border-slate-100 bg-slate-100 px-3 py-2 text-center text-xs font-medium text-slate-600">
          {sendNotice}
        </div>
      )}

      {replyTo && !editingMessage && (
        <div className="border-t border-slate-100 bg-slate-50 px-3 py-2">
          <div className="flex items-center gap-2">
            <div className="w-1 self-stretch rounded-full bg-green-500" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-green-700">Replying to {replyTo.senderId === user?.id ? 'yourself' : (replyTo.sender?.displayName || 'message')}</p>
              <p className="truncate text-xs text-slate-500">{replyTo.content || (replyTo.mediaType === 'image' ? 'Photo' : replyTo.mediaType === 'voice' ? 'Voice message' : 'Message')}</p>
            </div>
            <button onClick={() => setReplyTo(null)} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-200" aria-label="Cancel reply">✕</button>
          </div>
        </div>
      )}
      {editingMessage && (
        <div className="border-t bg-amber-50 px-3 py-2 text-xs"><div className="flex items-center justify-between"><span className="font-semibold">Editing message</span><button onClick={() => { setEditingMessage(null); setText(''); resetComposerHeight(); }}>Cancel</button></div></div>
      )}
      {requestPending ? (
        <div className="border-t bg-white p-3">
          <p className="mb-2 text-center text-xs text-slate-500">
            {displayName} sent you a message request. Accept to reply — they won't know you've seen it until you accept.
          </p>
          {confirmDeleteRequest ? (
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmDeleteRequest(false)}
                className="flex-1 rounded-full bg-slate-100 py-2.5 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteRequest}
                disabled={requestActionLoading}
                className="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                Delete request
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmDeleteRequest(true)}
                className="flex-1 rounded-full bg-slate-100 py-2.5 text-sm font-semibold text-red-600"
              >
                Delete
              </button>
              <button
                onClick={handleAcceptRequest}
                disabled={requestActionLoading}
                className="flex-1 rounded-full bg-slate-900 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                Accept
              </button>
            </div>
          )}
        </div>
      ) : isBlocked ? (
        <div className="border-t bg-white p-3">
          <button
            onClick={handleUnblock}
            disabled={blockActionLoading}
            className="w-full rounded-full bg-slate-900 py-2.5 text-sm font-medium text-white disabled:opacity-40"
          >
            Unblock to send messages
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2 border-t bg-white p-3">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handlePickImage(e.target.files[0])}
          />
          {recording ? (
            <>
              <button onClick={cancelRecording} className="rounded-full bg-slate-200 p-2.5 text-slate-600" aria-label="Cancel recording">
                <DeleteIcon />
              </button>
              <div className="flex flex-1 items-center gap-2 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-600">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                Recording... {recordSeconds}s
              </div>
              <button onClick={() => stopRecording(false)} className="rounded-full bg-red-600 p-2.5 text-white" aria-label="Stop and send">
                <SendIcon />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => imageInputRef.current?.click()}
                disabled={uploadingMedia}
                className="p-2 text-slate-500 disabled:opacity-40"
                aria-label="Send photo"
              >
                <ImageIcon />
              </button>
              <textarea
                ref={composerRef}
                value={text}
                onChange={(e) => {
                  const v = e.target.value.slice(0, MAX_MESSAGE_LENGTH);
                  handleTyping(v);
                  e.target.style.height = 'auto';
                  e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
                }}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                placeholder="Message..."
                rows={1}
                className="min-w-0 flex-1 resize-none rounded-2xl border px-4 py-2 text-sm leading-5 outline-none focus:border-slate-400"
                style={{ maxHeight: 120 }}
              />
              {text.length >= MAX_MESSAGE_LENGTH && (
                <span className="shrink-0 text-[10px] font-medium text-red-500">{MAX_MESSAGE_LENGTH}/{MAX_MESSAGE_LENGTH}</span>
              )}              {text.trim() ? (
                <button onClick={sendMessage} disabled={sending} className="rounded-full bg-slate-900 p-2.5 text-white disabled:opacity-50" aria-label="Send">
                  <SendIcon />
                </button>
              ) : (
                <button
                  onClick={handleMicClick}
                  disabled={uploadingMedia}
                  className="rounded-full bg-slate-900 p-2.5 text-white disabled:opacity-40"
                  aria-label="Record voice message"
                >
                  <MicIcon />
                </button>
              )}
            </>
          )}
        </div>
      )}

      {reportModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40"
          onClick={() => setReportModalOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-t-2xl bg-white p-4 pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="mb-3 text-center text-sm font-semibold text-slate-800">
              Report {otherUser?.displayName || otherUser?.username}
            </p>
            <div className="max-h-[45vh] overflow-y-auto">
              {REPORT_REASONS.map((r) => (
                <button
                  key={r.value}
                  onClick={() => setReportReason(r.value)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm ${
                    reportReason === r.value ? 'bg-slate-100 font-medium text-slate-900' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {r.label}
                  {reportReason === r.value && <CheckIcon />}
                </button>
              ))}
            </div>
            {reportReason === 'other' && (
              <>
                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Please describe the issue (required)"
                  rows={3}
                  className="mt-2 w-full rounded-lg border px-3 py-2 text-sm"
                />
                {!reportDetails.trim() && (
                  <p className="mt-1 text-xs font-medium text-red-600">Please describe the issue when you choose 'Other'.</p>
                )}
              </>
            )}
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setReportModalOpen(false)}
                className="flex-1 rounded-full border py-2.5 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={submitReport}
                disabled={!reportReason || reportSubmitting || (reportReason === 'other' && !reportDetails.trim())}
                className="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-medium text-white disabled:opacity-40"
              >
                Submit
              </button>
            </div>
          </div>
        </div>
      )}

      {actionMenuFor && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => { setActionMenuFor(null); setActionMenuPosition(null); }}>
          <div
            className="w-full max-w-xl overflow-hidden rounded-t-2xl bg-white pb-6"
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
            style={{ WebkitUserSelect: 'none', userSelect: 'none', WebkitTouchCallout: 'none' }}
          >
            {actionMenuFor.senderId !== user?.id && (
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
                {['❤️','😂','😮','😢','😡','👍','👎'].map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => { getSocket().emit('message:reaction', { messageId: actionMenuFor.id, emoji }); setActionMenuFor(null); setActionMenuPosition(null); }}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[22px] outline-none transition hover:bg-slate-100 active:scale-90"
                    aria-label={`React ${emoji}`}
                  >{emoji}</button>
                ))}
              </div>
            )}
            <div className="pt-2">
              <button
                onClick={() => { const m = actionMenuFor; setActionMenuFor(null); setActionMenuPosition(null); setReplyTo(m); setEditingMessage(null); }}
                className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 active:bg-slate-100"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700"><ReplyIcon /></span>
                <span className="text-[15px] font-medium text-slate-900">Reply</span>
              </button>
              {actionMenuFor.content && (
                <button
                  onClick={handleCopyMessage}
                  className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 active:bg-slate-100"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700"><CopyIcon /></span>
                  <span className="text-[15px] font-medium text-slate-900">Copy</span>
                </button>
              )}
              {actionMenuFor.senderId === user?.id && actionMenuFor.content && !actionMenuFor.isDeleted && (
                <button
                  onClick={() => { const m = actionMenuFor; setActionMenuFor(null); setActionMenuPosition(null); setReplyTo(null); setEditingMessage(m); setText(m.content || ''); }}
                  className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 active:bg-slate-100"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700"><EditIcon /></span>
                  <span className="text-[15px] font-medium text-slate-900">Edit</span>
                </button>
              )}
              <button
                onClick={() => { getSocket().emit('message:pin', { messageId: actionMenuFor.id }); setActionMenuFor(null); setActionMenuPosition(null); }}
                className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 active:bg-slate-100"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700"><PinIcon /></span>
                <span className="text-[15px] font-medium text-slate-900">{actionMenuFor.pinnedAt ? 'Unpin' : 'Pin'}</span>
              </button>
              <button
                onClick={() => enterSelectionMode(actionMenuFor)}
                className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 active:bg-slate-100"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700"><ForwardIcon /></span>
                <span className="text-[15px] font-medium text-slate-900">Forward</span>
              </button>
              <button
                onClick={() => { const m = actionMenuFor; setActionMenuFor(null); setActionMenuPosition(null); setDeleteMenuFor(m); }}
                className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-red-50 active:bg-red-100"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600"><DeleteIcon /></span>
                <span className="text-[15px] font-medium text-red-600">Delete</span>
              </button>
            </div>
            <div className="px-5 pt-3">
              <button onClick={() => { setActionMenuFor(null); setActionMenuPosition(null); }} className="w-full rounded-full bg-slate-100 py-2.5 text-sm font-semibold text-slate-700 active:bg-slate-200">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {selectedMessageIds.length > 0 && (
        <div className="fixed left-0 right-0 top-0 z-50 flex items-center gap-3 bg-white px-3 py-2 shadow-md">
          <button onClick={exitSelectionMode} className="p-2 text-slate-700" aria-label="Cancel selection">✕</button>
          <span className="text-sm font-semibold">{selectedMessageIds.length}</span>
          <div className="ml-auto">
            <button onClick={openForwardPicker} className="rounded-full p-2 text-slate-700 hover:bg-slate-100" aria-label="Forward selected messages"><ForwardIcon /></button>
          </div>
        </div>
      )}

      {forwardPickerOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40" onClick={() => !forwarding && setForwardPickerOpen(false)}>
          <div className="w-full max-w-xl rounded-t-2xl bg-white p-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="font-semibold">Forward message</p>
                <p className="text-xs text-slate-500">{selectedMessageIds.length} selected</p>
              </div>
              <button onClick={() => setForwardPickerOpen(false)} disabled={forwarding} className="text-sm text-slate-500">Cancel</button>
            </div>
            <div className="max-h-[55vh] overflow-y-auto">
              {forwardTargets.map((c: any) => {
                const checked = selectedForwardTargetIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedForwardTargetIds((prev) => checked ? prev.filter((id) => id !== c.id) : [...prev, c.id])}
                    disabled={forwarding}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-slate-50 disabled:opacity-50 ${checked ? 'bg-blue-50' : ''}`}
                  >
                    {c.otherUser?.profilePictureUrl ? <img src={c.otherUser.profilePictureUrl} alt="" className="h-10 w-10 rounded-full object-cover" /> : <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 font-semibold text-slate-600">{(c.otherUser?.displayName || c.otherUser?.username || '?').charAt(0).toUpperCase()}</div>}
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.otherUser?.displayName || c.otherUser?.username}</span>
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full border text-xs ${checked ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 text-transparent'}`}>✓</span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => sendForwardedMessages()}
              disabled={!selectedForwardTargetIds.length || forwarding}
              className="mt-3 w-full rounded-full bg-slate-900 py-2.5 text-sm font-medium text-white disabled:opacity-40"
            >
              {forwarding ? 'Sending...' : `Send to ${selectedForwardTargetIds.length || ''}${selectedForwardTargetIds.length ? ' chat' + (selectedForwardTargetIds.length > 1 ? 's' : '') : ' selected chats'}`}
            </button>
          </div>
        </div>
      )}

      {viewingImage && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90" onClick={() => setViewingImage(null)}>
          <div className="absolute right-4 top-4 flex items-center gap-2">
            <a
              href={viewingImage}
              download
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              aria-label="Download image"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            </a>
            <button onClick={() => setViewingImage(null)} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25">
              <CloseIcon />
            </button>
          </div>
          {viewingImageFailed ? (
            <p className="text-sm text-white/80">Photo could not be loaded.</p>
          ) : (
            <div className="relative flex items-center justify-center">
              {!viewingImageLoaded && (
                <img
                  src={viewingImage}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="absolute inset-0 h-full w-full scale-105 object-contain blur-md"
                />
              )}
              <img src={viewingImage} alt="" className={`max-h-full max-w-full object-contain transition-opacity duration-300 ${viewingImageLoaded ? 'opacity-100' : 'opacity-0'}`} onClick={(e) => e.stopPropagation()} onLoad={() => setViewingImageLoaded(true)} onError={() => setViewingImageFailed(true)} />
            </div>
          )}
        </div>
      )}

      {wallpaperOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40" onClick={() => setWallpaperOpen(false)}>
          <div className="w-full max-w-xl rounded-t-2xl bg-white p-5 pb-6" onClick={(e) => e.stopPropagation()}>
            <p className="text-center text-base font-semibold text-slate-900">Chat wallpaper</p>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {WALLPAPERS.map((w) => (
                <button
                  key={w.id}
                  onClick={() => pickWallpaper(w.id)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-2 ${wallpaper === w.id ? 'border-green-500' : 'border-transparent'}`}
                >
                  <span className="h-16 w-full rounded-lg border border-slate-200" style={chatWallpaperSwatchStyle(w)} />
                  <span className="text-xs font-medium text-slate-700">{w.name}</span>
                </button>
              ))}
            </div>
            <button onClick={() => setWallpaperOpen(false)} className="mt-4 w-full rounded-full bg-slate-100 py-2.5 text-sm font-semibold text-slate-700">
              Cancel
            </button>
          </div>
        </div>
      )}

      {deleteMenuFor && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setDeleteMenuFor(null)}>
          <div className="w-full max-w-xl rounded-t-2xl bg-white pb-6" onClick={(e) => e.stopPropagation()}>
            <p className="px-5 pt-5 text-center text-base font-semibold text-slate-900">Delete message?</p>
            <p className="px-5 pt-1 text-center text-sm text-slate-500">
              {deleteMenuForEveryoneAllowed ? 'Choose who to delete this message for.' : 'This will only delete the message for you.'}
            </p>
            <div className="mt-3">
              {deleteMenuForEveryoneAllowed && (
                <button onClick={handleDeleteForEveryone} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 active:bg-slate-100">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                    <DeleteIcon />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-slate-900">Delete for everyone</span>
                    <span className="block truncate text-xs text-slate-500">No one in this chat will see it anymore</span>
                  </span>
                </button>
              )}
              <button onClick={handleDeleteForMe} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 active:bg-slate-100">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                  <DeleteIcon />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium text-slate-900">Delete for me</span>
                  <span className="block truncate text-xs text-slate-500">Only removed from your chat</span>
                </span>
              </button>
            </div>
            <div className="px-5 pt-3">
              <button onClick={() => setDeleteMenuFor(null)} className="w-full rounded-full bg-slate-100 py-2.5 text-sm font-semibold text-slate-700 active:bg-slate-200">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {blockSheetOpen && otherUser && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setBlockSheetOpen(false)}>
          <div className="w-full max-w-xl rounded-t-2xl bg-white pb-6" onClick={(e) => e.stopPropagation()}>
            <p className="px-5 pt-5 text-center text-base font-semibold text-slate-900">Block {otherUser.displayName || otherUser.username}?</p>
            <p className="px-5 pt-1 text-center text-sm text-slate-500">
              They won't be able to message you anymore. You can unblock them anytime.
            </p>
            <div className="px-5 pt-4">
              <button
                onClick={handleBlock}
                disabled={blockActionLoading}
                className="w-full rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {blockActionLoading ? 'Blocking…' : 'Block'}
              </button>
              <button onClick={() => setBlockSheetOpen(false)} className="mt-2 w-full rounded-full bg-slate-100 py-2.5 text-sm font-semibold text-slate-700 active:bg-slate-200">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}