// Upload progress bridge to the Android app (v26+).
// In the app this shows a notification card with the percent and a
// progress line, like Facebook/TikTok. In a browser FrianzoNative does
// not exist, so this is a no-op and the in-page top card is the UI.
export function notifyNativeUpload(percent: number, status: 'progress' | 'complete' | 'error') {
  try {
    const native = (window as any).FrianzoNative;
    native?.onUploadProgress?.(Math.max(0, Math.min(100, Math.round(percent))), status);
  } catch {}
}
