'use client';

// Outline thumbs up/down for comment Like/Dislike. Filled when active.
export default function ThumbIcon({ down = false, filled = false, size = 16 }: { down?: boolean; filled?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
      style={down ? { transform: 'scaleY(-1)' } : undefined}
      fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <path d="M7 22V11" />
      <path d="M7 11l4.2-7.2c.3-.5 1-.7 1.5-.4.5.3.7.9.6 1.5L12.6 9H20a2 2 0 0 1 2 2.4l-1.1 7A2 2 0 0 1 18.9 20H7" />
      <path d="M3 11h4v11H3z" fill={filled ? 'currentColor' : 'none'} />
    </svg>
  );
}
