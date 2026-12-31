'use client';

/**
 * Adsterra Popunder removed on the owner's order (2026-12-31).
 * These exports stay as no-ops so any remaining import keeps working
 * and no popunder script is ever injected.
 */

export const POPUNDER_DAY_KEY_PREFIX = 'frianzo_popunder_day:';

export function pkDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function popunderDayKey(date: Date = new Date()): string {
  return `${POPUNDER_DAY_KEY_PREFIX}${pkDate(date)}`;
}

export function shouldFirePopunder(_args: {
  checked: boolean;
  active: boolean;
  dayAlreadyUsed: boolean;
}): boolean {
  return false;
}

export function popunderDayUsed(_date: Date = new Date()): boolean {
  return true;
}

export function firePopunderForToday(_snippet: string): boolean {
  return false;
}

export function injectSnippetIntoHead(_snippet: string): void {}

export function AdsterraPopunderTrigger(_props: { active: boolean }) {
  return null;
}

export function isMessagesPopunderPath(_pathname: string | null): boolean {
  return false;
}

export function isAdsterraBlogPath(_pathname: string | null): boolean {
  return false;
}

export function isAdsterraPopunderPath(_pathname: string | null): boolean {
  return false;
}

export function AdsterraPopunderLayoutTrigger() {
  return null;
}
