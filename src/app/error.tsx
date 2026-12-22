'use client';

import { useEffect } from 'react';

// Segment error boundary (2026-12-22). Before this file existed, a failed
// route chunk after a deploy (old open tab, hashed chunk file replaced)
// left the user on a white / broken page until they reopened the app.
// Chunk-load errors self-heal with one guarded reload (same 60s guard key
// as the inline listener in layout.tsx, so the two can never loop).
// Every other error keeps the normal Try Again behaviour.
const CHUNK_SIGNATURES = [
  'ChunkLoadError',
  'Loading chunk',
  'Failed to fetch dynamically imported module',
  'Importing a module script failed',
  'error loading dynamically imported module',
];

function isChunkError(error: Error): boolean {
  const text = `${error.name} ${error.message}`;
  return CHUNK_SIGNATURES.some((signature) => text.includes(signature));
}

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkError = isChunkError(error);

  useEffect(() => {
    if (!chunkError) return;
    try {
      const key = 'frianzo_chunk_reload_at';
      const now = Date.now();
      const last = parseInt(sessionStorage.getItem(key) || '0', 10) || 0;
      if (now - last < 60000) return;
      sessionStorage.setItem(key, String(now));
      window.location.reload();
    } catch {
      // Storage unavailable: fall through to the manual button below.
    }
  }, [chunkError]);

  return (
    <div
      style={{
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        textAlign: 'center',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <div style={{ fontSize: '48px', marginBottom: '16px' }}>😟</div>
      <h2 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '8px' }}>
        Something went wrong
      </h2>
      <p style={{ fontSize: '14px', opacity: 0.7, marginBottom: '24px', maxWidth: '320px' }}>
        Please check your connection and try again.
      </p>
      <button
        onClick={() => (chunkError ? window.location.reload() : reset())}
        style={{
          backgroundColor: '#0ea5e9',
          color: 'white',
          border: 'none',
          borderRadius: '8px',
          padding: '12px 32px',
          fontSize: '16px',
          fontWeight: '600',
          cursor: 'pointer',
        }}
      >
        Try Again
      </button>
    </div>
  );
}
