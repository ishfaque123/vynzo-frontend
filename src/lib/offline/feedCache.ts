const DB_NAME = 'frianzo-offline';
const DB_VERSION = 2;
const STORE = 'data';
// STALE-FEED FIX (2026-11-28): same 30-minute max age as the
// localStorage snapshot (feedSnapshot.ts). The stored feed is a
// first-page snapshot, not a durable archive: older than this it reads
// as "no cache", so a cold start can never paint a hours-old list.
const FEED_CACHE_MAX_AGE_MS = 30 * 60 * 1000;

type StoredValue = {
  key: string;
  value: any;
  updatedAt: number;
};

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (db.objectStoreNames.contains(STORE)) {
        db.deleteObjectStore(STORE);
      }
      db.createObjectStore(STORE, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open offline database'));
  });
}

async function putValue(key: string, value: any) {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ key, value, updatedAt: Date.now() } satisfies StoredValue);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Offline cache write failed'));
    });
    db.close();
  } catch {
    // Offline caching is best-effort and must never break the online app.
  }
}

async function getStoredEntry(key: string): Promise<StoredValue | null> {
  try {
    const db = await openOfflineDb();
    const entry = await new Promise<StoredValue | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).get(key);
      request.onsuccess = () => resolve((request.result as StoredValue | undefined) ?? null);
      request.onerror = () => reject(request.error || new Error('Offline cache read failed'));
    });
    db.close();
    return entry;
  } catch {
    return null;
  }
}

async function deleteValue(key: string) {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Offline cache delete failed'));
    });
    db.close();
  } catch {
    // Cache eviction is best-effort and must never break the app.
  }
}

async function getValue<T>(key: string): Promise<T | null> {
  const entry = await getStoredEntry(key);
  return entry?.value ?? null;
}

export async function saveOfflineUser(user: any) {
  if (!user?.id) return;
  await putValue('current-user', user);
}

export async function getOfflineUser<T = any>(): Promise<T | null> {
  return getValue<T>('current-user');
}

export async function saveOfflineFeed(userId: string, posts: any[], hasMore: boolean) {
  // RELOAD/EMPTY-FEED FIX (2026-11-29): refuse empty arrays, like
  // saveFeedSnapshot does — an empty successful page must not overwrite
  // the last good IndexedDB page with { posts: [] }.
  if (!userId || !Array.isArray(posts) || posts.length === 0) return;
  await putValue(`feed:${userId}`, { posts, hasMore });
}

// Evict one identity's stored feed page (used for the 'guest'
// identity when a guest signs in: the guest page must not survive
// to paint under the new account).
export async function clearOfflineFeed(userId: string) {
  if (!userId) return;
  await deleteValue(`feed:${userId}`);
}

export async function getOfflineFeed<T = any>(userId: string): Promise<{ posts: T[]; hasMore: boolean } | null> {
  if (!userId) return null;
  const entry = await getStoredEntry(`feed:${userId}`);
  if (!entry) return null;
  // STALE-FEED FIX (2026-11-28): the stored updatedAt was written on
  // every save but never read, so a feed cached hours ago painted as
  // if it were fresh. Older than the max age it reads as "no cache"
  // and the caller falls back to the network load.
  if (Date.now() - entry.updatedAt > FEED_CACHE_MAX_AGE_MS) return null;
  return (entry.value as { posts: T[]; hasMore: boolean } | null) ?? null;
}

export async function saveOfflineNotifications(userId: string, notifications: any[]) {
  if (!userId || !Array.isArray(notifications)) return;
  await putValue(`notifications:${userId}`, notifications);
}

export async function getOfflineNotifications<T = any>(userId: string): Promise<T[] | null> {
  if (!userId) return null;
  return getValue<T[]>(`notifications:${userId}`);
}

export async function saveOfflineProfile(username: string, profile: any) {
  if (!username || !profile) return;
  await putValue(`profile:${username.toLowerCase()}`, profile);
}

export async function getOfflineProfile<T = any>(username: string): Promise<T | null> {
  if (!username) return null;
  return getValue<T>(`profile:${username.toLowerCase()}`);
}

export async function clearOfflineCache() {
  try {
    // Page caches (Dashboard / Monetization / account standing) live in
    // localStorage; clear them too so a different account never sees the
    // previous account's numbers.
    localStorage.removeItem('frianzo:monetizationCache');
    localStorage.removeItem('frianzo:strikesCache');
    for (const days of [7, 30, 90]) localStorage.removeItem(`frianzo:dashboardCache:${days}`);
  } catch {
    // Best-effort cleanup.
  }
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Offline cache clear failed'));
    });
    db.close();
  } catch {
    // Best-effort cleanup.
  }
}
