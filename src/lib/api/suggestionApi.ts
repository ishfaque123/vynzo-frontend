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

// Daily Feed six (owner 2026-12-15): exactly 6 people, a new set
// every day, contacts first then referrals then same city, profile
// photo first. The server picks deterministically per user + date,
// so refresh shows the same six all day. excludeIds are people the
// client already showed, removed or added — the server skips them
// and backfills the next person.
export async function fetchDailyPeople(excludeIds: string[] = []) {
  const params = new URLSearchParams({ daily: '1' });
  const clean = [...new Set(excludeIds)].slice(0, 200);
  if (clean.length > 0) params.set('exclude', clean.join(','));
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
export type ContactGroupHashes = {
  phoneHashes: string[];
  emailHashes: string[];
  nameHashes: string[];
};

// v2: grouped per-contact hashes so one contact's email can never
// combine with another contact's name. Raw names/emails/numbers never
// leave the device.
export async function matchContactsV2(contacts: ContactGroupHashes[]) {
  const res = await fetch(`${API_URL}/api/suggestions/contacts`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ version: 2, contacts }),
  });
  return res.json() as Promise<{ success: boolean; data?: { users: SuggestedUser[] }; error?: { code?: string; message?: string } }>;
}

const GENERIC_NAME_TOKENS = new Set([
  'mr', 'mrs', 'miss', 'dr', 'sir', 'madam', 'bhai', 'brother', 'friend',
  'home', 'office', 'shop', 'store', 'mobile', 'phone', 'unknown',
  'contact', 'customer', 'service', 'services',
]);

// MUST stay identical to the backend normalizeContactName.
export function normalizeContactName(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token && !GENERIC_NAME_TOKENS.has(token))
    .join(' ');
}

export function contactNameVariants(raw: string): string[] {
  const tokens = normalizeContactName(raw).split(' ').filter(Boolean);
  if (tokens.length < 2) return [];
  const variants = new Set<string>([tokens.join(' '), [...tokens].sort().join(' ')]);
  if (tokens.length > 2) variants.add(`${tokens[0]} ${tokens[tokens.length - 1]}`);
  return [...variants];
}

// MUST stay identical to the backend normalizeContactEmail.
export function normalizeContactEmail(raw: string): string {
  const email = raw.trim().toLowerCase();
  const at = email.lastIndexOf('@');
  if (at < 1 || at === email.length - 1) return '';
  let local = email.slice(0, at);
  let domain = email.slice(at + 1);
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    domain = 'gmail.com';
    local = local.split('+')[0].replace(/\./g, '');
  }
  return local ? `${local}@${domain}` : '';
}

export type RawDeviceContact = { name?: string; emails?: string[]; numbers?: string[] };

export async function hashDeviceContacts(
  contacts: RawDeviceContact[],
  salt: string,
): Promise<ContactGroupHashes[]> {
  const groups: ContactGroupHashes[] = [];
  for (const contact of contacts.slice(0, 1000)) {
    const phoneHashes: string[] = [];
    for (const raw of (contact.numbers ?? []).slice(0, 3)) {
      const value = normalizePhoneNumber(raw);
      if (value.length >= 7) phoneHashes.push(await hmacSha256Hex(salt, value));
    }
    const emailHashes: string[] = [];
    for (const raw of (contact.emails ?? []).slice(0, 3)) {
      const value = normalizeContactEmail(raw);
      if (value) emailHashes.push(await hmacSha256Hex(salt, `email:v1:${value}`));
    }
    const nameHashes: string[] = [];
    for (const variant of contactNameVariants(contact.name ?? '')) {
      nameHashes.push(await hmacSha256Hex(salt, `name:v1:${variant}`));
    }
    if (phoneHashes.length || emailHashes.length || nameHashes.length) {
      groups.push({ phoneHashes, emailHashes, nameHashes });
    }
  }
  return groups;
}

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

// Automatic contacts sync for People you may know (owner order
// 2026-12-15: sync WITHOUT a button). The section only read saved
// UserContact rows, but sync only existed in the onboarding Find
// Friends step, so existing app users never populated contacts and
// referral/city people showed while contacts never did.
//
// How the no-button flow works, honestly:
// - Android app: on the first signed-in Feed visit the native bridge
//   is called automatically. Android itself still shows the system
//   READ_CONTACTS permission dialog that first time — no app can read
//   contacts without it. Allow: numbers are hashed on-device, only
//   hashes are sent, contacts then rank first. Deny: the denial is
//   remembered per account on this device and the dialog is NEVER
//   shown again automatically (no nagging).
// - Chrome web: the Contact Picker API cannot open without a user
//   tap, and there is no silent address-book access on the web. With
//   no button, web auto-sync is impossible; this function returns
//   'unavailable' there and previously saved contacts still show.
//   (Onboarding Find Friends keeps its explicit picker tap.)
type NativeContactsBridge = {
  requestContacts?: () => void;
  hasContactsPermission?: () => boolean;
};
const nativeBridge = (): NativeContactsBridge | undefined =>
  (typeof window === 'undefined'
    ? undefined
    : (window as unknown as { FrianzoNative?: NativeContactsBridge }).FrianzoNative);

export type ContactsAutoSyncState = 'attempted' | 'denied' | 'done';
export type ContactsAutoSyncDecision = 'request' | 'skip' | 'unavailable';

// Pure decision, unit-tested: request only when the native bridge
// exists and this account has not already finished or denied. An
// 'attempted' state with permission already granted means the dialog
// was allowed but the network step failed, so a silent retry is safe
// (no dialog). 'attempted' without permission means the dialog was
// already shown once — never show it again automatically.
export function contactsAutoSyncDecision(input: {
  nativeAvailable: boolean;
  stored: ContactsAutoSyncState | null;
  permissionGranted: boolean;
}): ContactsAutoSyncDecision {
  if (!input.nativeAvailable) return 'unavailable';
  if (input.stored === 'denied' || input.stored === 'done') return 'skip';
  if (input.stored === 'attempted' && !input.permissionGranted) return 'skip';
  return 'request';
}

// v2: name/email matching added 2026-12-15 — accounts whose phone-only
// sync already finished get exactly one new grouped sync.
const autoSyncKey = (userId: string) => `frianzo:contacts-auto-sync:v2:${userId}`;
// Session guard so a remount can never double-fire within one visit,
// even if localStorage is unavailable.
const autoSyncStarted = new Set<string>();

function readAutoSyncState(userId: string): ContactsAutoSyncState | null {
  try {
    const value = window.localStorage.getItem(autoSyncKey(userId));
    return value === 'attempted' || value === 'denied' || value === 'done' ? value : null;
  } catch {
    return null;
  }
}

function writeAutoSyncState(userId: string, state: ContactsAutoSyncState) {
  try {
    window.localStorage.setItem(autoSyncKey(userId), state);
  } catch { /* storage unavailable: session guard still applies */ }
}

function requestNativeContacts(): Promise<RawDeviceContact[]> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => { cleanup(); reject(new Error('contacts timeout')); }, 120000);
    const onContacts = (event: Event) => {
      cleanup();
      const detail = (event as CustomEvent<{
        numbers?: string[];
        contacts?: RawDeviceContact[];
        denied?: boolean;
      }>).detail;
      if (detail?.denied) reject(new Error('contacts denied'));
      // Older APKs return flat numbers only; group them as nameless
      // contacts so phone matching keeps working until the update.
      else if (detail?.contacts?.length) resolve(detail.contacts);
      else resolve((detail?.numbers ?? []).map((number) => ({ numbers: [number] })));
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      window.removeEventListener('frianzo-contacts', onContacts);
    };
    window.addEventListener('frianzo-contacts', onContacts);
    nativeBridge()!.requestContacts!();
  });
}

export type ContactsSyncResult =
  | { status: 'matched'; count: number }
  | { status: 'none' }
  | { status: 'unavailable' }
  | { status: 'skipped' }
  | { status: 'denied' }
  | { status: 'error' };

// One automatic attempt per account on this device. Raw numbers never
// leave the device; only HMAC hashes are sent (same flow as onboarding).
export async function syncContactsAutomatically(userId: string): Promise<ContactsSyncResult> {
  const bridge = nativeBridge();
  const nativeAvailable = typeof bridge?.requestContacts === 'function';
  let permissionGranted = false;
  try {
    permissionGranted = bridge?.hasContactsPermission?.() === true;
  } catch { permissionGranted = false; }
  const decision = contactsAutoSyncDecision({
    nativeAvailable,
    stored: readAutoSyncState(userId),
    permissionGranted,
  });
  if (decision === 'unavailable') return { status: 'unavailable' };
  if (decision === 'skip' || autoSyncStarted.has(userId)) return { status: 'skipped' };
  autoSyncStarted.add(userId);
  // Mark before the dialog: if the app is killed mid-dialog, the next
  // visit sees 'attempted' without permission and does not re-ask.
  writeAutoSyncState(userId, 'attempted');
  try {
    const deviceContacts = await requestNativeContacts();
    if (deviceContacts.length === 0) {
      writeAutoSyncState(userId, 'done');
      return { status: 'none' };
    }
    const saltResult = await fetchContactSalt();
    if (!saltResult.success || !saltResult.data?.salt) return { status: 'error' };
    const groups = await hashDeviceContacts(deviceContacts, saltResult.data.salt);
    if (groups.length === 0) {
      writeAutoSyncState(userId, 'done');
      return { status: 'none' };
    }
    const result = await matchContactsV2(groups);
    if (!result.success || !result.data) return { status: 'error' };
    writeAutoSyncState(userId, 'done');
    return result.data.users.length > 0
      ? { status: 'matched', count: result.data.users.length }
      : { status: 'none' };
  } catch (error) {
    if (error instanceof Error && error.message === 'contacts denied') {
      writeAutoSyncState(userId, 'denied');
      return { status: 'denied' };
    }
    // Network/timeout after permission was granted: state stays
    // 'attempted' with permission granted, so the next Feed visit
    // retries silently with no dialog.
    return { status: 'error' };
  }
}

export type ContactsPrivacy = { contactDiscoverable: boolean; findByEmail: boolean };

export async function getContactsPrivacy(): Promise<ContactsPrivacy | null> {
  try {
    const res = await fetch(`${API_URL}/api/suggestions/contacts/privacy`, { credentials: 'include' });
    const json = await res.json();
    return json?.success ? (json.data as ContactsPrivacy) : null;
  } catch { return null; }
}

export async function updateContactsPrivacy(patch: Partial<ContactsPrivacy>): Promise<ContactsPrivacy | null> {
  try {
    const res = await fetch(`${API_URL}/api/suggestions/contacts/privacy`, {
      method: 'PATCH', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    return json?.success ? (json.data as ContactsPrivacy) : null;
  } catch { return null; }
}
