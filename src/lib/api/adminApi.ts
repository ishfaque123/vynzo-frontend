const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function readJson(res: Response) {
  const text = await res.text();
  if (!text) return { success: false, error: { message: `Request failed (HTTP ${res.status}).` } };
  try {
    return JSON.parse(text);
  } catch {
    return { success: false, error: { message: `Invalid server response (HTTP ${res.status}).` } };
  }
}

async function request(path: string, options?: RequestInit) {
  const res = await fetch(`${API_URL}/api/admin${path}`, {
    credentials: 'include',
    cache: 'no-store',
    ...options,
  });
  return readJson(res);
}

export function fetchAdminOverview() {
  return request('/overview');
}

export function fetchAdminUsers(params: { page?: number; search?: string; status?: string } = {}) {
  const query = new URLSearchParams();
  query.set('page', String(params.page || 1));
  query.set('limit', '20');
  if (params.search) query.set('search', params.search);
  if (params.status) query.set('status', params.status);
  return request(`/users?${query.toString()}`);
}

export function updateAdminUserStatus(userId: string, status: 'active' | 'suspended' | 'deactivated') {
  return request(`/users/${userId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
}

export function fetchAdminPosts(params: { page?: number; search?: string } = {}) {
  const query = new URLSearchParams();
  query.set('page', String(params.page || 1));
  query.set('limit', '20');
  if (params.search) query.set('search', params.search);
  return request(`/posts?${query.toString()}`);
}

export function deleteAdminPost(postId: string) {
  return request(`/posts/${postId}`, { method: 'DELETE' });
}

export function fetchAdminReports() {
  return request('/reports');
}

export function deleteAdminComment(commentId: string) {
  return request(`/comments/${commentId}`, { method: 'DELETE' });
}

export function deleteAdminReel(reelId: string) {
  return request(`/reels/${reelId}`, { method: 'DELETE' });
}

export function fetchAdminComments(params: { page?: number; search?: string } = {}) {
  const query = new URLSearchParams();
  query.set('page', String(params.page || 1));
  query.set('limit', '20');
  if (params.search) query.set('search', params.search);
  return request(`/comments?${query.toString()}`);
}

export function deleteAdminUser(userId: string) {
  return request(`/users/${userId}`, { method: 'DELETE' });
}

export function clearAdminUserStrikes(userId: string) {
  return request(`/users/${userId}/strikes`, { method: 'DELETE' });
}

export function setAdminUserMonetization(userId: string, forced: boolean) {
  return request(`/users/${userId}/monetization`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ forced }),
  });
}

export function addAdminUserEarnings(userId: string, amount: number, note?: string) {
  return request(`/users/${userId}/earnings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount, note }),
  });
}

export function updateAdminUserVerification(userId: string, verified: boolean) {
  return request(`/users/${userId}/verification`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verified }),
  });
}

// Admin "Login as user": swaps the session cookie to a short-lived (10 minutes, read-only)
// token for the target user and stashes the admin token server-side, so
// "Exit" can restore it. The token itself is an httpOnly cookie
// and is never exposed to JavaScript.
export function impersonateUser(userId: string) {
  return request(`/users/${userId}/impersonate`, { method: 'POST' });
}

export function fetchAdminAuditLogs(params: { page?: number; search?: string } = {}) {
  const query = new URLSearchParams();
  query.set('page', String(params.page || 1));
  query.set('limit', '20');
  if (params.search) query.set('search', params.search);
  return request(`/audit-logs?${query.toString()}`);
}

// End an impersonation and restore the admin session. This lives on
// /api/auth, not /api/admin: while impersonating, the session role is the
// target user's role, so an admin-only route would reject it.
export async function stopImpersonation() {
  const res = await fetch(`${API_URL}/api/auth/impersonate/stop`, {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
  });
  return readJson(res);
}


export function fetchAdminVerificationRequests(params: { page?: number; search?: string; status?: string } = {}) {
  const query = new URLSearchParams();
  query.set('page', String(params.page || 1));
  query.set('limit', '20');
  if (params.search) query.set('search', params.search);
  if (params.status) query.set('status', params.status);
  return request(`/verification-requests?${query.toString()}`);
}

export function reviewAdminVerificationRequest(requestId: string, action: 'approve' | 'reject', adminNote?: string) {
  return request(`/verification-requests/${requestId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, adminNote: adminNote || '' }),
  });
}


export function fetchAdminBoostRequests(params: { page?: number; search?: string; status?: string } = {}) {
  const query = new URLSearchParams();
  query.set('page', String(params.page || 1));
  query.set('limit', '20');
  if (params.search) query.set('search', params.search);
  if (params.status) query.set('status', params.status);
  return request(`/boost-requests?${query.toString()}`);
}

export async function fetchAdminPendingBoostCount() {
  const result = await request('/boost-requests?status=pending&page=1&limit=1');
  return result?.success ? Number(result.data?.pagination?.total || 0) : 0;
}

export function reviewAdminBoostRequest(requestId: string, action: 'approve' | 'reject', adminNote?: string) {
  return request(`/boost-requests/${requestId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, adminNote: adminNote || '' }),
  });
}


export function clearAllAdminMessages() {
  return request('/messages/clear-all', { method: 'DELETE' });
}

export function deleteAdminReport(type: 'post' | 'user' | 'comment' | 'reel-comment', reportId: string) {
  return request(`/reports/${type}/${reportId}`, { method: 'DELETE' });
}

export function fetchAdminSeoSettings() {
  return request('/seo-settings');
}

export function updateAdminSeoSettings(data: { seoTitle: string; seoDescription: string; seoKeywords: string }) {
  return request('/seo-settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function fetchImpersonationMe() {
  const res = await fetch(`${API_URL}/api/auth/impersonation/me`, { credentials: 'include', cache: 'no-store' });
  return readJson(res);
}
