'use client';

import { useEffect } from 'react';

export default function OfflineServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    // APP SHELL UPDATE FIX (2026-12-14): the Android WebView kept
    // running the previous shell (old feed code) after deploys,
    // because registration never checked for an update and the
    // default HTTP cache could serve the old worker script.
    // updateViaCache 'none' + explicit update() on load, on return
    // to the foreground, and on pull-to-refresh (throttled) lets a
    // long-lived app document pick up new code without a reinstall.
    let registration: ServiceWorkerRegistration | null = null;
    let lastUpdateCheck = 0;
    const checkForUpdate = () => {
      const now = Date.now();
      if (!registration || now - lastUpdateCheck < 60_000) return;
      lastUpdateCheck = now;
      registration.update().catch(() => {});
    };

    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        registration = reg;
        checkForUpdate();
      })
      .catch(() => {});

    const onVisible = () => {
      if (document.visibilityState === 'visible') checkForUpdate();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('frianzo:refresh-feed', checkForUpdate);

    // One guarded reload when a NEW worker takes control of a page
    // that was already controlled by the old one, so the fresh shell
    // actually runs. Never on first install (no old controller), and
    // at most once per session, so it cannot loop.
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    const onControllerChange = () => {
      if (reloading || !hadController) return;
      try {
        if (sessionStorage.getItem('frianzo_sw_reloaded')) return;
        sessionStorage.setItem('frianzo_sw_reloaded', '1');
      } catch {
        // Storage unavailable: the reloading flag still guards this page.
      }
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('frianzo:refresh-feed', checkForUpdate);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  return null;
}
