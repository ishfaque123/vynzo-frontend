'use client';

/**
 * Adsterra ads removed on the owner's order (2026-12-31).
 * These exports stay as no-ops so any remaining import keeps working
 * and no ad script is ever loaded.
 */

export function AdsterraSocialBar() {
  return null;
}

export const INTERSTITIAL_EVENT = 'frianzo:interstitial';

export function shouldShowInterstitial(_args: {
  countToday: number;
  lastShownAt: number;
  now: number;
}): boolean {
  return false;
}

export function requestInterstitial(): void {}

export function AdsterraInterstitial() {
  return null;
}
