const API_URL = process.env.NEXT_PUBLIC_API_URL;

export type FriendRequestUser = {
  id: string;
  username: string | null;
  displayName: string | null;
  profilePictureUrl: string | null;
  isVerified: boolean;
};

export type FriendRequest = {
  id: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAt: string;
  updatedAt: string;
  respondedAt: string | null;
  sender: FriendRequestUser;
  receiver: FriendRequestUser;
};

type ApiResult<T> = {
  success: boolean;
  data?: T;
  error?: { code?: string; message?: string };
};

// Parse a friend-requests API response. A 500 HTML error page (or any
// non-JSON body, e.g. a gateway timeout) makes res.json() throw, which
// used to surface as an unhandled rejection with the real error lost.
// Check res.ok first and return the same uniform {success:false, error}
// shape the callers already handle: the JSON error body when there is
// one, otherwise the HTTP status text. The happy path is unchanged —
// a 2xx JSON body is returned exactly as the backend sent it.
async function parseResult<T>(res: Response): Promise<ApiResult<T>> {
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    return {
      success: false,
      error: body?.error ?? { message: res.statusText || 'Request failed.' },
    };
  }
  if (body && typeof body === 'object') return body as ApiResult<T>;
  return { success: false, error: { message: 'Invalid response from the server.' } };
}

// Send a friend request to a private account. The receiver accepts or
// declines it on the Friend Requests page; only on accept do the two
// follows get created. Returns { request, created } — created is false
// when an identical pending request already exists.
export async function sendFriendRequest(receiverId: string) {
  const res = await fetch(`${API_URL}/api/friend-requests`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ receiverId }),
  });
  return parseResult<{ request: FriendRequest; created: boolean }>(res);
}

export async function fetchIncomingRequests() {
  const res = await fetch(`${API_URL}/api/friend-requests/incoming`, { credentials: 'include' });
  return parseResult<{ requests: FriendRequest[] }>(res);
}

export async function fetchOutgoingRequests() {
  const res = await fetch(`${API_URL}/api/friend-requests/outgoing`, { credentials: 'include' });
  return parseResult<{ requests: FriendRequest[] }>(res);
}

export async function fetchPendingRequestCount() {
  const res = await fetch(`${API_URL}/api/friend-requests/pending-count`, { credentials: 'include' });
  return parseResult<{ count: number }>(res);
}

export async function acceptFriendRequest(id: string) {
  const res = await fetch(`${API_URL}/api/friend-requests/${id}/accept`, {
    method: 'POST',
    credentials: 'include',
  });
  return parseResult<{ request: FriendRequest }>(res);
}

export async function declineFriendRequest(id: string) {
  const res = await fetch(`${API_URL}/api/friend-requests/${id}/decline`, {
    method: 'POST',
    credentials: 'include',
  });
  return parseResult<{ request: FriendRequest }>(res);
}

export async function cancelFriendRequest(id: string) {
  const res = await fetch(`${API_URL}/api/friend-requests/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  return parseResult<{ request: FriendRequest }>(res);
}
