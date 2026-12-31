/**
 * Adsterra — Daily Strike only (owner order 2027-01-01).
 * Popunder 32631302 and Interstitial 32753911 are loaded only from
 * src/app/strike/StrikePage.tsx, only on the Claim tap, once per
 * Pakistan day. No layout mount, so Feed/Like/Profile/Reels/Blog
 * never load these scripts. Social Bar stays empty (kill switch).
 */
export const ADSTERRA_SNIPPETS = {
  socialBar: '',
  popunder: `<script data-cfasync="false" src="https://afders.org/1/cc1ca04a160e82ce3416490d9b8bfd24"></script>`,
  interstitial: `<script data-cfasync="false" src="https://bauval.org/14/cb98fa18a55ff79a8a0e8114aea34e13"></script>`,
} as const;

export type AdsterraSnippetKey = keyof typeof ADSTERRA_SNIPPETS;
