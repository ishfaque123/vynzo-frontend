const API_URL = process.env.NEXT_PUBLIC_API_URL;

import { compressImageFile } from '../compressImage';
import { notifyAuthUserUpdated } from './authApi';

export async function fetchUserProfile(username: string, timeoutMs = 30000) {
  // 30s timeout (profile-loading fixes, 2026-12-01): a stalled profile
  // fetch must never leave the first-visit spinner spinning forever —
  // the caller already handles failure (offline copy or error + Try again).
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}/api/users/${encodeURIComponent(username)}`, { credentials: 'include', signal: controller.signal });
    return res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function updateProfile(data: {
  username?: string;
  displayName?: string;
  bio?: string;
  messagePermission?: 'everyone' | 'followers' | 'none';
  tagPermission?: 'everyone' | 'followers' | 'none';
  showOnlineStatus?: boolean;
  isPrivate?: boolean;
  publicKey?: string;
}) {
  const res = await fetch(`${API_URL}/api/users/me`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const result = await res.json();
  if (result?.success) {
    notifyAuthUserUpdated(data.username ? { username: data.username } : undefined);
  }
  return result;
}

export async function fetchFollowCounts(userId: string, timeoutMs = 30000) {
  // 30s timeout (profile-loading fixes, 2026-12-01). The quiet counts
  // refresh has no .catch at its call site, so it never throws — a stall
  // just degrades to the numbers already on screen.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}/api/follows/${userId}/counts`, { credentials: 'include', signal: controller.signal });
    return res.json();
  } catch {
    return { success: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchFollowUsers(
  userId: string,
  direction: 'followers' | 'following',
  page = 1,
  limit = 20,
) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  const res = await fetch(`${API_URL}/api/follows/${userId}/${direction}?${params.toString()}`, { credentials: 'include' });
  return res.json();
}

export async function toggleFollow(userId: string) {
  const res = await fetch(`${API_URL}/api/follows/${userId}`, {
    method: 'POST',
    credentials: 'include',
  });
  return res.json();
}

export async function fetchFollowStatus(userId: string) {
  const res = await fetch(`${API_URL}/api/follows/${userId}/status`, { credentials: 'include' });
  return res.json();
}

export async function fetchDashboard(days = 30) {
  const res = await fetch(`${API_URL}/api/users/me/dashboard?days=${days}`, { credentials: 'include' });
  return res.json();
}

export async function fetchLeaderboard(category: 'followers' | 'likers' | 'commenters' | 'referrers', limit = 10) {
  const res = await fetch(`${API_URL}/api/users/leaderboard?category=${category}&limit=${limit}`, { credentials: 'include' });
  return res.json();
}

export async function blockUser(userId: string) {
  const res = await fetch(`${API_URL}/api/blocks/${userId}`, {
    method: 'POST',
    credentials: 'include',
  });
  return res.json();
}

export async function unblockUser(userId: string) {
  const res = await fetch(`${API_URL}/api/blocks/${userId}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  return res.json();
}

export async function fetchBlockStatus(userId: string) {
  const res = await fetch(`${API_URL}/api/blocks/${userId}/status`, { credentials: 'include' });
  return res.json();
}

export async function fetchBlockedUsers() {
  const res = await fetch(`${API_URL}/api/blocks`, { credentials: 'include' });
  return res.json();
}

export async function hideBlockedEntries(ids: string[]) {
  const res = await fetch(`${API_URL}/api/blocks/hide`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  });
  return res.json();
}

export async function reportUser(userId: string, reason: string, details?: string) {
  const res = await fetch(`${API_URL}/api/users/${userId}/report`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason, details }),
  });
  return res.json();
}

export async function updateAvatar(file: File) {
  const formData = new FormData();
  formData.append('image', await compressImageFile(file));
  const res = await fetch(`${API_URL}/api/users/me/avatar`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });
  const result = await res.json();
  if (result?.success) notifyAuthUserUpdated();
  return result;
}

export async function updateCover(file: File) {
  const formData = new FormData();
  formData.append('image', await compressImageFile(file));
  const res = await fetch(`${API_URL}/api/users/me/cover`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });
  const result = await res.json();
  if (result?.success) notifyAuthUserUpdated();
  return result;
}

export async function fetchMyVerificationRequest() {
  const res = await fetch(`${API_URL}/api/users/me/verification-request`, { credentials: 'include' });
  return res.json();
}

export async function createVerificationRequest(reason: string) {
  const res = await fetch(`${API_URL}/api/users/me/verification-request`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  return res.json();
}

export async function claimFreeVerificationMonth() {
  const res = await fetch(`${API_URL}/api/users/me/verification-free-month`, {
    method: 'POST',
    credentials: 'include',
  });
  return res.json();
}
