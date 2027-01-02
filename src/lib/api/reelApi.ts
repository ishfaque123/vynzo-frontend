import { notifyNativeUpload } from '@/lib/uploadProgress';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

function timezoneHeaders(): Record<string, string> {
  try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; return tz ? { 'X-Timezone': tz } : {}; } catch { return {}; }
}

async function readResponse<T = any>(res: Response): Promise<T> {
  const text = await res.text();
  let data: any;
  try { data = text ? JSON.parse(text) : {}; } catch { data = {}; }
  if (!res.ok) {
    const message = data?.error?.message || data?.message || `Request failed (${res.status}).`;
    return { success: false, error: { message, code: data?.error?.code } } as T;
  }
  return data as T;
}

function apiUrl(path: string) {
  if (!API_URL) throw new Error('API is not configured.');
  return `${API_URL}${path}`;
}

const reelActionLocks = new Map<string, Promise<any>>();

function serializeReelAction<T>(key: string, action: () => Promise<T>): Promise<T> {
  const previous = reelActionLocks.get(key) || Promise.resolve();
  const current = previous.catch(() => undefined).then(action);
  reelActionLocks.set(key, current);
  void current.finally(() => {
    if (reelActionLocks.get(key) === current) reelActionLocks.delete(key);
  });
  return current;
}

export async function fetchReelsConfig(timeoutMs = 30000) {
  // Same 30s timeout as fetchReelFeed: without it, a stalled config
  // request blocks the reels page's feed render forever (it used to
  // share one Promise.all with the feed) and the page shows the empty
  // state even though the feed itself already arrived.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(apiUrl('/api/reels/config'), { credentials: 'include', signal: controller.signal });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to connect to the server.' } }; }
  finally { clearTimeout(timer); }
}

export async function fetchReelFeed(offset = 0, feed: 'foryou' | 'following' = 'foryou', timeoutMs = 30000, excludeIds: string[] = []) {
  // Same 30s timeout as fetchFeed: without it, a stalled reels request
  // blocks HomeClient's Promise.all forever and the feed skeleton never
  // clears, even when posts already arrived.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const excludeParam = excludeIds.length ? `&exclude=${encodeURIComponent(excludeIds.slice(0, 400).join(','))}` : ''; const res = await fetch(apiUrl(`/api/reels?offset=${Math.max(0, Math.floor(offset))}&feed=${feed}${excludeParam}`), { credentials: 'include', cache: 'no-store', signal: controller.signal });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to load reels.' } }; }
  finally { clearTimeout(timer); }
}

export async function fetchMyReelStatus(timeoutMs = 30000) {
  // Same 30s timeout as fetchReelFeed: without it, a stalled status
  // request blocks the reels page's feed render forever (it used to
  // share one Promise.all with the feed) and the page shows the empty
  // state even though the feed itself already arrived.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(apiUrl('/api/reels/me/status'), { credentials: 'include', signal: controller.signal, headers: timezoneHeaders() });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to check reel limit.' } }; }
  finally { clearTimeout(timer); }
}

export async function fetchFavoriteReels() {
  try {
    const res = await fetch(apiUrl('/api/reels/me/favorites'), { credentials: 'include' });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to load favorites.' } }; }
}

export async function toggleReelLike(reelId: string) {
  return serializeReelAction(`like:${reelId}`, async () => {
    try {
      const res = await fetch(apiUrl(`/api/reels/${encodeURIComponent(reelId)}/like`), { method: 'POST', credentials: 'include' });
      return await readResponse(res);
    } catch { return { success: false, error: { message: 'Unable to update like.' } }; }
  });
}

export async function toggleReelFavorite(reelId: string) {
  return serializeReelAction(`favorite:${reelId}`, async () => {
    try {
      const res = await fetch(apiUrl(`/api/reels/${encodeURIComponent(reelId)}/favorite`), { method: 'POST', credentials: 'include' });
      return await readResponse(res);
    } catch { return { success: false, error: { message: 'Unable to update favorite.' } }; }
  });
}

export async function reportReel(reelId: string, reason: string = 'other', details?: string) {
  try {
    const res = await fetch(apiUrl(`/api/reels/${encodeURIComponent(reelId)}/report`), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason, details }) });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to report reel.' } }; }
}

export async function recordReelView(reelId: string, watchSec = 0) {
  try {
    const res = await fetch(apiUrl(`/api/reels/${encodeURIComponent(reelId)}/view`), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ watchSec: Math.floor(watchSec) }),
    });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to record reel view.' } }; }
}

export async function reportReelComment(commentId: string, reason: string = 'other', details?: string) {
  try {
    const res = await fetch(apiUrl(`/api/reels/comments/${encodeURIComponent(commentId)}/report`), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason, details }) });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to report comment.' } }; }
}

export async function deleteReel(reelId: string) {
  try {
    const res = await fetch(apiUrl(`/api/reels/${encodeURIComponent(reelId)}`), { method: 'DELETE', credentials: 'include' });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to delete reel.' } }; }
}

export function createReelWithProgress(data: { video: File; cover?: Blob; caption?: string; category?: string; durationSec?: number; trimStartSec?: number; trimEndSec?: number; filter?: string; textOverlay?: string; textPosition?: string; speed?: string; letterbox?: string; flip?: string; rotate?: string; crop?: string }, onProgress: (pct: number) => void): { promise: Promise<any>; abort: () => void } {
  let xhr: XMLHttpRequest | null = null;
  const promise = new Promise((resolve) => {
    if (!API_URL) { resolve({ success: false, error: { message: 'API is not configured.' } }); return; }
    const formData = new FormData();
    formData.append('video', data.video);
    if (data.cover) formData.append('cover', data.cover, 'cover.jpg');
    if (data.caption) formData.append('caption', data.caption);
    if (data.category) formData.append('category', data.category);
    if (data.durationSec != null) formData.append('durationSec', String(Math.round(data.durationSec)));
    if (data.trimStartSec != null) formData.append('trimStartSec', String(data.trimStartSec));
    if (data.trimEndSec != null) formData.append('trimEndSec', String(data.trimEndSec));
    if (data.filter && data.filter !== 'normal') formData.append('filter', data.filter);
    if (data.textOverlay && data.textOverlay.trim()) formData.append('textOverlay', data.textOverlay.trim().slice(0, 100));
    if (data.textPosition) formData.append('textPosition', data.textPosition);
    if (data.speed && data.speed !== '1') formData.append('speed', data.speed);
    if (data.letterbox) formData.append('letterbox', data.letterbox);
    if (data.flip) formData.append('flip', data.flip);
    if (data.rotate) formData.append('rotate', data.rotate);
    if (data.crop) formData.append('crop', data.crop);
    xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/api/reels`);
    xhr.withCredentials = true;
    for (const [k, v] of Object.entries(timezoneHeaders())) xhr.setRequestHeader(k, v);
    xhr.timeout = 600000;
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) { const pct = Math.round((e.loaded / e.total) * 100); onProgress(pct); notifyNativeUpload(pct, 'progress'); } };
    xhr.onload = () => {
      let data: any = {};
      try { data = xhr!.responseText ? JSON.parse(xhr!.responseText) : {}; } catch { data = {}; }
      if (xhr!.status < 200 || xhr!.status >= 300) { notifyNativeUpload(0, 'error'); resolve({ success: false, error: { message: data?.error?.message || `Upload failed (${xhr!.status}).`, code: data?.error?.code } }); return; }
      notifyNativeUpload(100, 'complete');
      resolve(data);
    };
    xhr.onerror = () => { notifyNativeUpload(0, 'error'); resolve({ success: false, error: { message: 'Network error during upload.' } }); };
    xhr.ontimeout = () => { notifyNativeUpload(0, 'error'); resolve({ success: false, error: { message: 'Upload timed out. Please try again.' } }); };
    xhr.onabort = () => resolve({ success: false, error: { message: 'Upload cancelled.', code: 'ABORTED' } });
    try { xhr.send(formData); } catch { resolve({ success: false, error: { message: 'Upload failed.' } }); }
  });
  return {
    promise,
    abort: () => { try { xhr?.abort(); } catch {} },
  };
}

export async function fetchReelById(reelId: string) {
  try {
    const res = await fetch(apiUrl(`/api/reels/${encodeURIComponent(reelId)}`), { credentials: 'include' });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to load reel.' } }; }
}

export async function fetchUserReels(username: string, timeoutMs = 30000) {
  // 30s timeout (profile-loading fixes, 2026-12-01): a stalled reels
  // fetch must never leave the tab spinner spinning forever — callers
  // already clear reelsLoading on the failure object below.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(apiUrl(`/api/reels/user/${encodeURIComponent(username)}`), { credentials: 'include', signal: controller.signal });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to load reels.' } }; }
  finally { clearTimeout(timer); }
}

export async function fetchReelComments(reelId: string) {
  try {
    const res = await fetch(apiUrl(`/api/reels/${encodeURIComponent(reelId)}/comments`), { credentials: 'include' });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to load comments.' } }; }
}

export async function addReelComment(reelId: string, content: string) {
  try {
    const res = await fetch(apiUrl(`/api/reels/${encodeURIComponent(reelId)}/comments`), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content }) });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to add comment.' } }; }
}

export async function deleteReelComment(commentId: string) {
  try {
    const res = await fetch(apiUrl(`/api/reels/comments/${encodeURIComponent(commentId)}`), { method: 'DELETE', credentials: 'include' });
    return await readResponse(res);
  } catch { return { success: false, error: { message: 'Unable to delete comment.' } }; }
}

export function getReelDownloadUrl(reelId: string) {
  return apiUrl(`/api/reels/${encodeURIComponent(reelId)}/download`);
}
