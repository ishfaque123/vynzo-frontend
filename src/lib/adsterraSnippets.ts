/**
 * Adsterra ads removed on the owner's order (2026-12-31).
 * All snippets are empty, so no ad script can load from here.
 */
export const ADSTERRA_SNIPPETS = {
  socialBar: '',
  popunder: '',
  interstitial: '',
} as const;

export type AdsterraSnippetKey = keyof typeof ADSTERRA_SNIPPETS;
