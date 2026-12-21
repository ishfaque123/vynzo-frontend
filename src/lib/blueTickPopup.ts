// Expired Blue Tick popup (owner order 2026-12-21): show only to a
// signed-in user whose tick has actually expired and who still has a
// free claim open. Active tick, no tick ever, third free claim, or a
// pending request must never see it.
export type BlueTickPopupEligibility = {
  isVerified?: boolean;
  verifiedUntil?: string | null;
  freeMonthAvailable?: boolean;
  freeMonthClaimed?: boolean;
};

export function shouldShowBlueTickExpiredPopup(
  eligibility: BlueTickPopupEligibility | null | undefined,
  requestStatus: string | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!eligibility) return false;
  if (eligibility.isVerified) return false;
  if (!eligibility.verifiedUntil) return false;
  const until = new Date(eligibility.verifiedUntil).getTime();
  if (!Number.isFinite(until) || until > now) return false;
  if (requestStatus === 'pending') return false;
  // freeMonthAvailable is the backend truth (second claim open, third
  // blocked, pending counted). Old fallback only if the field is absent.
  return eligibility.freeMonthAvailable ?? !eligibility.freeMonthClaimed;
}
