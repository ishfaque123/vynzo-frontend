'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // A missing chunk file (deploy replaced it while the app was open)
  // cannot be fixed by reset() — that retries the same dead file.
  // Reload fetches the fresh shell and chunk names instead.
  const text = `${error.name} ${error.message}`;
  const chunkError = [
    'ChunkLoadError',
    'Loading chunk',
    'Failed to fetch dynamically imported module',
    'Importing a module script failed',
    'error loading dynamically imported module',
  ].some((signature) => text.includes(signature));
  return (
    <html>
      <body>
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            textAlign: 'center',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            backgroundColor: '#f8fafc',
          }}
        >
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>😟</div>
          <h2 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '8px', color: '#1e293b' }}>
            Something went wrong
          </h2>
          <p style={{ fontSize: '14px', color: '#64748b', marginBottom: '24px', maxWidth: '320px' }}>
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
      </body>
    </html>
  );
}
