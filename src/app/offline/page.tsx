'use client';

export default function OfflinePage() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold mb-3">You’re offline</h1>
        <p className="text-muted-foreground mb-6">
          Some features may be unavailable. Try again when you’re back online.
        </p>
        <div className="space-x-3">
          <a href="/" className="inline-flex items-center rounded-md bg-black text-white px-4 py-2">
            Go Home
          </a>
          <button onClick={() => location.reload()} className="inline-flex items-center rounded-md border px-4 py-2">
            Retry
          </button>
        </div>
      </div>
    </div>
  );
}


