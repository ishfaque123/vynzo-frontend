const API_URL = process.env.NEXT_PUBLIC_API_URL;

export type SuggestedUser = {
  id: string;
  username?: string | null;
  displayName: string | null;
  profilePictureUrl: string | null;
  coverPhotoUrl?: string | null;
  isPrivate: boolean;
  isVerified?: boolean;
  reason?: string;
  reasonLabel?: string;
  mutualCount?: number;
  mutualFriends?: Array<{
    id: string;
    displayName: string | null;
    profilePictureUrl: string | null;
  }>;
};

export type SuggestionPagination = {
  page: number;
  limit: number;
  total: number;
  pages: number;
  hasNext: boolean;
  hasPrevious: boolean;
};

// The mixed friend-suggestion list for the onboarding Find Friends step.
// Contacts first, then same city, province, country, then world (nearby
// countries first). 10 per page. Contact matches are held server-side
// (written by POST /api/suggestions/contacts) — the client never sends
// contact user IDs, so a forged ID list cannot reorder the list.
export async function fetchFriendSuggestions(page = 1) {
  const params = new URLSearchParams({ page: String(page), limit: '10' });
  const res = await fetch(`${API_URL}/api/suggestions/friends?${params.toString()}`, { credentials: 'include' });
  return res.json() as Promise<{
    success: boolean;
    data?: { users: SuggestedUser[]; pagination: SuggestionPagination };
    error?: { code?: string; message?: string };
  }>;
}

// Per-user salt for hashing contact numbers. The salt is derived from a
// server-side secret and rotates daily; it lets the client hash numbers
// without the raw numbers ever leaving the device.
export async function fetchContactSalt() {
  const res = await fetch(`${API_URL}/api/suggestions/contacts/salt`, { credentials: 'include' });
  return res.json() as Promise<{ success: boolean; data?: { salt: string }; error?: { code?: string; message?: string } }>;
}

// Send ONLY hashes to the server. Raw phone numbers are never sent,
// logged or stored — the server matches the hashes against its users and
// returns the matched users' public profile fields.
export async function matchContacts(hashes: string[]) {
  const res = await fetch(`${API_URL}/api/suggestions/contacts`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hashes }),
  });
  return res.json() as Promise<{ success: boolean; data?: { users: SuggestedUser[] }; error?: { code?: string; message?: string } }>;
}

// Phone-number normalization for contact matching. This MUST stay
// identical to the backend's normalizePhoneNumber in
// src/services/suggestionService.ts — both sides hash the same
// normalized value, or nothing ever matches. Numbers are matched on
// their last 10 digits (the subscriber number), so a local-format
// number ("03081373852") and its international form ("+92 308 1373852")
// hash to the same value without a dial-code map.
export function normalizePhoneNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const withoutPrefix = digits.startsWith('00') ? digits.slice(2) : digits;
  return withoutPrefix.length > 10 ? withoutPrefix.slice(-10) : withoutPrefix;
}

// HMAC-SHA256 (hex) via Web Crypto. The key is the per-user salt from
// the server — never a raw phone number, never stored.
export async function hmacSha256Hex(key: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(message));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Hash a list of raw contact numbers with the server-provided salt.
// Duplicates and numbers too short to be real phone numbers are dropped.
export async function hashContactNumbers(numbers: string[], salt: string): Promise<string[]> {
  const normalized = new Set<string>();
  for (const raw of numbers) {
    const value = normalizePhoneNumber(raw);
    if (value.length >= 7) normalized.add(value);
  }
  const hashes: string[] = [];
  for (const value of normalized) {
    hashes.push(await hmacSha256Hex(salt, value));
  }
  return hashes;
}

// The Contact Picker API (Chrome on Android only). It is not in the
// standard TypeScript DOM library, so the shape is declared here. The
// picker returns ONLY the contacts the user chooses — never the whole
// address book — and only their phone numbers are read.
export type ContactPickerContact = {
  name?: string[];
  tel?: string[];
};

declare global {
  interface Navigator {
    contacts?: {
      select: (properties: string[], options?: { multiple?: boolean }) => Promise<ContactPickerContact[]>;
    };
  }
}

export function isContactPickerAvailable(): boolean {
  try {
    return typeof navigator !== 'undefined' && typeof navigator.contacts?.select === 'function';
  } catch {
    return false;
  }
}

// Open the system contact picker. Resolves with the chosen contacts'
// phone numbers (deduplicated). Throws when the picker is unavailable,
// when there is no user gesture (browsers require one), or when the user
// dismisses it — callers must treat every failure as "no contacts" and
// show the other sources instead, never re-prompt.
export async function pickContactNumbers(): Promise<string[]> {
  const contacts = await navigator.contacts!.select(['tel'], { multiple: true });
  const numbers: string[] = [];
  for (const contact of contacts) {
    for (const tel of contact.tel ?? []) {
      if (tel) numbers.push(tel);
    }
  }
  return [...new Set(numbers)];
}
