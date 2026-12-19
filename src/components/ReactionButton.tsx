'use client';

import { useState, useRef, useEffect } from 'react';
import { setReaction } from '@/lib/api/postApi';
import { useLoginGate } from '@/components/LoginGateOverlay';
import { playReactionSound } from '@/lib/sounds';
import ReactionIcon from './ReactionIcon';

export const REACTIONS: Record<string, { emoji: string; color: string; label: string }> = {
  like: { emoji: '👍', color: 'text-blue-600', label: 'Like' },
  love: { emoji: '❤️', color: 'text-red-600', label: 'Love' },
  haha: { emoji: '😆', color: 'text-yellow-600', label: 'Haha' },
  wow: { emoji: '😮', color: 'text-yellow-600', label: 'Wow' },
  sad: { emoji: '😢', color: 'text-yellow-600', label: 'Sad' },
  angry: { emoji: '😠', color: 'text-orange-600', label: 'Angry' },
};

const HOLD_TO_OPEN_MS = 400;

function ThumbIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={filled ? "0" : "2"} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 11h1a1.5 1.5 0 011.5 1.5v5a1.5 1.5 0 01-1.5 1.5h-1A1.5 1.5 0 013 17.5v-5A1.5 1.5 0 014.5 11z" />
      <path d="M7 11C7.5 9 8.5 7 9.5 5 10 4 10.5 3.5 11.5 3.5 12.5 3.5 13 4.5 13 6L13 9.5 17 9.5C18.5 9.5 19.5 10.5 19.5 12a 1 1 0 0 1 0 1.8a 1 1 0 0 1 0 1.8a 1 1 0 0 1 0 1.8L19.5 17.5C19.5 18.5 18.5 19 17.5 19L7 19Z" />
    </svg>
  );
}

export default function ReactionButton({ postId, myReaction, likeCount, onChange, currentUser }: { postId: string; myReaction: string | null; likeCount: number; onChange: (reaction: string | null, count: number) => void; currentUser?: any; }) {
  const { showLoginGate, loginGate } = useLoginGate();
  const [showPicker, setShowPicker] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [justReacted, setJustReacted] = useState(false);
  const pressTimer = useRef<any>(null);
  const openedByHold = useRef(false);
  const touchHandled = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  // True once the finger actually dragged after the picker opened, so a
  // plain hold-and-release keeps the picker open for a second tap while
  // a drag released outside every emoji cancels and closes it.
  const dragMoved = useRef(false);
  const suppressEmojiClick = useRef(false);
  // Slow-net queue: only one request in flight, but a choice made while
  // it runs is never ignored — the latest desired reaction is kept and
  // sent when the current request finishes (last choice wins).
  const requestInFlight = useRef(false);
  const queuedDesired = useRef<{ reaction: string | null } | null>(null);
  const optimisticRef = useRef<{ reaction: string | null; count: number }>({ reaction: myReaction, count: likeCount });
  const confirmedRef = useRef<{ reaction: string | null; count: number }>({ reaction: myReaction, count: likeCount });
  // Scroll fix: remember where the touch started so a drag/scroll that
  // ends on the button is NOT counted as a tap (prevents auto-like).
  const touchStartPos = useRef<{ x: number; y: number } | null>(null);
  const TAP_SLOP_PX = 10;

  useEffect(() => {
    function onOtherOpen(e: any) {
      if (e.detail !== postId) { setShowPicker(false); setHovered(null); }
    }
    window.addEventListener('reaction-picker-open', onOtherOpen);
    return () => window.removeEventListener('reaction-picker-open', onOtherOpen);
  }, [postId]);

  // Keep local refs in sync with props only while idle: during a slow
  // request the optimistic state is ahead of the server and must not be
  // overwritten by a stale prop or an older response.
  useEffect(() => {
    if (!requestInFlight.current && !queuedDesired.current) {
      optimisticRef.current = { reaction: myReaction, count: likeCount };
      confirmedRef.current = { reaction: myReaction, count: likeCount };
    }
  }, [myReaction, likeCount]);

  function closePicker() {
    setShowPicker(false);
    setHovered(null);
  }

  // Outside tap closes the picker and must not trigger whatever was
  // tapped underneath (a post, a link, another button).
  useEffect(() => {
    if (!showPicker) return;
    let suppressNextClick = false;
    let clearTimer: any = null;
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        closePicker();
        suppressNextClick = true;
        clearTimer = setTimeout(() => { suppressNextClick = false; }, 600);
      }
    }
    function onClickCapture(e: MouseEvent) {
      if (suppressNextClick) {
        suppressNextClick = false;
        e.preventDefault();
        e.stopPropagation();
      }
    }
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onClickCapture, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('click', onClickCapture, true);
      clearTimeout(clearTimer);
    };
  }, [showPicker]);

  // Selection bounce animation trigger
  useEffect(() => {
    if (justReacted) {
      const t = setTimeout(() => setJustReacted(false), 600);
      return () => clearTimeout(t);
    }
  }, [justReacted]);

  function openPicker() {
    // Guest gate: a guest long-pressing for reactions sees the Login
    // Required card first (owner correction 2026-11-29) — the picker
    // itself never opens for a guest.
    if (!currentUser) { showLoginGate('like'); return; }
    window.dispatchEvent(new CustomEvent('reaction-picker-open', { detail: postId }));
    setShowPicker(true);
  }

  // Send the desired final reaction, then any newer choice queued while
  // waiting. The server toggles by type, so reaching "no reaction" means
  // sending the currently confirmed type once more.
  async function sendDesired(firstDesired: string | null) {
    requestInFlight.current = true;
    let target: string | null = firstDesired;
    for (;;) {
      const confirmed = confirmedRef.current;
      if (confirmed.reaction === target) {
        if (queuedDesired.current) {
          target = queuedDesired.current.reaction;
          queuedDesired.current = null;
          continue;
        }
        optimisticRef.current = confirmed;
        onChange(confirmed.reaction, confirmed.count);
        break;
      }
      const typeToSend = target ?? confirmed.reaction!;
      let failed = false;
      try {
        const result = await setReaction(postId, typeToSend);
        if (result.success) {
          confirmedRef.current = { reaction: result.data.reaction, count: result.data.likeCount };
        } else {
          failed = true;
        }
      } catch {
        failed = true;
      }
      if (queuedDesired.current) {
        // A newer choice arrived while this request was in flight; it
        // wins over this response, success or failure.
        target = queuedDesired.current.reaction;
        queuedDesired.current = null;
        continue;
      }
      if (failed) {
        // Revert to the last server-confirmed state.
        optimisticRef.current = confirmedRef.current;
        onChange(confirmedRef.current.reaction, confirmedRef.current.count);
      } else {
        optimisticRef.current = confirmedRef.current;
        onChange(confirmedRef.current.reaction, confirmedRef.current.count);
      }
      break;
    }
    requestInFlight.current = false;
  }

  function apply(type: string) {
    // Guest gate: show the Login Required card BEFORE the optimistic
    // UI update, so a guest never sees a like flash on and then
    // silently revert. No redirect happens here.
    if (!currentUser) { closePicker(); showLoginGate('like'); return; }

    // Never ignore a choice on slow net: close the picker and update
    // the UI at once, even while an earlier request is still running.
    playReactionSound();
    closePicker();
    setJustReacted(true);

    const cur = optimisticRef.current;
    const desired = cur.reaction === type ? null : type;
    const count = desired
      ? (cur.reaction ? cur.count : cur.count + 1)
      : Math.max(0, cur.count - 1);
    optimisticRef.current = { reaction: desired, count };
    onChange(desired, count);

    if (requestInFlight.current) {
      queuedDesired.current = { reaction: desired };
      return;
    }
    void sendDesired(desired);
  }

  function handleTap() {
    if (openedByHold.current) { openedByHold.current = false; return; }
    // Skip if touch already handled this tap (prevents double-trigger)
    if (touchHandled.current) { touchHandled.current = false; return; }
    const cur = optimisticRef.current.reaction;
    apply(cur ? cur : 'like');
  }
  // Which emoji is under this point, if any. Rects are padded a little
  // so a finger between two emojis still lands on the nearest one.
  function emojiAtPoint(x: number, y: number): string | null {
    const PAD = 6;
    for (const key of Object.keys(REACTIONS)) {
      const el = itemRefs.current[key];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (x >= r.left - PAD && x <= r.right + PAD && y >= r.top - PAD && y <= r.bottom + PAD) return key;
    }
    return null;
  }
  function handleTouchEnd(e: React.TouchEvent) {
    endPress();
    const start = touchStartPos.current;
    touchStartPos.current = null;
    const t = e.changedTouches?.[0];

    if (openedByHold.current) {
      // Drag-select: release over an emoji selects it, release outside
      // after a real drag cancels and closes. A plain hold-and-release
      // (no drag) keeps the picker open for a second tap.
      openedByHold.current = false;
      touchHandled.current = true;
      const key = t ? emojiAtPoint(t.clientX, t.clientY) : null;
      if (key) {
        suppressEmojiClick.current = true;
        apply(key);
      } else if (dragMoved.current) {
        closePicker();
      }
      dragMoved.current = false;
      return;
    }

    // Scroll fix: a release that drifted beyond tap-slop is a scroll/drag,
    // not a tap — never fire a reaction for it.
    if (start && t) {
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (dx * dx + dy * dy > TAP_SLOP_PX * TAP_SLOP_PX) return;
    }
    // If it was a tap (not a hold to open picker), handle immediately
    // This is faster than waiting for onClick on mobile
    if (!showPicker) {
      touchHandled.current = true;
      // Call apply directly (not via handleTap, which would see touchHandled and skip)
      const cur = optimisticRef.current.reaction;
      apply(cur ? cur : 'like');
    }
  }
  function pointFrom(e: any): { x: number; y: number } | null {
    const t = e?.touches?.[0] ?? e?.changedTouches?.[0];
    if (t) return { x: t.clientX, y: t.clientY };
    if (typeof e?.clientX === 'number') return { x: e.clientX, y: e.clientY };
    return null;
  }
  function startPress(e?: React.TouchEvent | React.MouseEvent) {
    openedByHold.current = false;
    dragMoved.current = false;
    touchStartPos.current = pointFrom(e);
    pressTimer.current = setTimeout(() => { openPicker(); openedByHold.current = true; }, HOLD_TO_OPEN_MS);
  }
  function endPress() { clearTimeout(pressTimer.current); }
  function cancelPress() {
    endPress();
    touchStartPos.current = null;
    if (openedByHold.current) closePicker();
    openedByHold.current = false;
    dragMoved.current = false;
  }
  function handleMove(e: React.TouchEvent | React.MouseEvent) {
    const point = pointFrom(e);
    if (!point) return;
    if (openedByHold.current) {
      // Picker is open and the finger is dragging: enlarge only the
      // emoji under the finger, cleared on release/close.
      const start = touchStartPos.current;
      if (start) {
        const dx = point.x - start.x;
        const dy = point.y - start.y;
        if (dx * dx + dy * dy > TAP_SLOP_PX * TAP_SLOP_PX) dragMoved.current = true;
      }
      setHovered(emojiAtPoint(point.x, point.y));
      return;
    }
    // Hold-to-open must survive tiny finger jitter: only a real drag
    // (beyond tap slop) cancels the picker timer. Previously ANY
    // touchmove killed it, so the picker opened only when the finger
    // was perfectly still — otherwise a plain like applied instead.
    const start = touchStartPos.current;
    if (!start) return;
    const dx = point.x - start.x;
    const dy = point.y - start.y;
    if (dx * dx + dy * dy > TAP_SLOP_PX * TAP_SLOP_PX) endPress();
  }

  const current = myReaction ? REACTIONS[myReaction] : null;
  const reactionKeys = Object.keys(REACTIONS);

  return (
    <div ref={rootRef} className="relative flex-1">
      <style>{`
        @keyframes fz-reaction-pop {
          0% { transform: scale(0) translateY(10px); opacity: 0; }
          60% { transform: scale(1.25) translateY(-4px); opacity: 1; }
          100% { transform: scale(1) translateY(0); opacity: 1; }
        }
        @keyframes fz-reaction-select {
          0% { transform: scale(1); }
          40% { transform: scale(1.5) rotate(-8deg); }
          70% { transform: scale(0.9) rotate(4deg); }
          100% { transform: scale(1) rotate(0); }
        }
        @keyframes fz-reaction-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
        .fz-reaction-item {
          animation: fz-reaction-pop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
          filter: drop-shadow(0 3px 6px rgba(0,0,0,0.25));
          transition: transform 0.15s ease;
        }
        .fz-reaction-item.is-hovered {
          transform: scale(1.45) translateY(-6px) !important;
          filter: drop-shadow(0 6px 10px rgba(0,0,0,0.3));
          z-index: 10;
        }
      `}</style>
      {showPicker && (
        <div className="absolute bottom-full left-0 z-50 mb-2 flex gap-1.5 rounded-full border border-black/5 bg-white px-2.5 py-2 shadow-xl" onMouseLeave={() => { if (!openedByHold.current) closePicker(); else setHovered(null); }}>
          {reactionKeys.map((key, idx) => {
            const r = REACTIONS[key];
            return (
              <div key={key} className="relative flex flex-col items-center">
                {hovered === key && (
                  <span className="absolute -top-8 whitespace-nowrap rounded-full bg-black/80 px-2 py-0.5 text-[10px] font-medium text-white">
                    {r.label}
                  </span>
                )}
                <button
                  ref={(el) => { itemRefs.current[key] = el; }}
                  onClick={() => {
                    if (suppressEmojiClick.current) { suppressEmojiClick.current = false; return; }
                    apply(key);
                  }}
                  onMouseUp={() => {
                    // Mouse drag-select: press started on Like, released
                    // over this emoji. The following click is suppressed
                    // so the reaction is not toggled twice.
                    if (openedByHold.current) {
                      openedByHold.current = false;
                      suppressEmojiClick.current = true;
                      apply(key);
                    }
                  }}
                  onMouseEnter={() => setHovered(key)}
                  onMouseLeave={() => setHovered(null)}
                  aria-label={r.label}
                  className={`fz-reaction-item${hovered === key ? ' is-hovered' : ''}`}
                  style={{ animationDelay: `${idx * 45}ms` }}
                >
                  <ReactionIcon type={key} size={40} />
                </button>
              </div>
            );
          })}
        </div>
      )}
      <button
        onClick={handleTap}
        onTouchStart={startPress}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={cancelPress}
        onTouchMove={handleMove}
        onContextMenu={(e) => e.preventDefault()}
        onMouseDown={startPress}
        onMouseUp={endPress}
        onMouseMove={handleMove}
        onMouseLeave={endPress}
        style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', touchAction: 'none' }}
        aria-label={current ? current.label : 'Like'}
        className={`flex w-full select-none items-center justify-center gap-1.5 rounded-lg py-3 transition-transform duration-100 active:scale-90 ${current ? current.color : 'text-slate-600'}`}
      >
        {current ? (
          myReaction === 'like' ? (
            <span
              style={justReacted ? { animation: 'fz-reaction-select 0.6s ease', display: 'inline-block' } : { display: 'inline-block', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))' }}
            >
              <ThumbIcon filled />
            </span>
          ) : (
            <span
              style={justReacted ? { animation: 'fz-reaction-select 0.6s ease', display: 'inline-block' } : { animation: 'fz-reaction-float 2.5s ease-in-out infinite', display: 'inline-block', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))' }}
            >
              <ReactionIcon type={myReaction!} size={24} />
            </span>
          )
        ) : (
          <ThumbIcon />
        )}
        <span className="text-sm font-medium">{current ? current.label : 'Like'}</span>
      </button>
      {loginGate}
    </div>
  );
}
