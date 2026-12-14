'use client';

import { useEffect } from 'react';

export default function OfflineServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    // updateViaCache 'none' + explicit update(): the Android WebView
    // otherwise keeps serving the previous shell (old feed code) after
    // a deploy, while desktop browsers pick the new one up.
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => registration.update())
      .catch(() => {});
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading || !hadController) return;
      try {
        if (sessionStorage.getItem('frianzo_sw_reloaded')) return;
        sessionStorage.setItem('frianzo_sw_reloaded', '1');
      } catch {}
      reloading = true;
      window.location.reload();
    });
  }, []);

  return null;
}
