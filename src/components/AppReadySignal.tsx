'use client';

import { useEffect } from 'react';

/**
 * Tells the native app shell that React has mounted and the page is
 * actually interactive. The shell's first-load gate polls the DOM via
 * evaluateJavascript and keeps its loading overlay up until this
 * signal is set, so a page that only looks ready — HTML painted while
 * its JS bundle is still downloading on a slow connection — never
 * exposes buttons that are still dead. Renders nothing and is
 * harmless in a normal browser.
 */
export default function AppReadySignal() {
  useEffect(() => {
    function signalReady() {
      document.documentElement.setAttribute('data-frianzo-ready', '1');
      (window as unknown as { __FRIANZO_READY__?: boolean }).__FRIANZO_READY__ =
        true;
    }
    // Fire on mount: the shell and (for guests) the server-rendered
    // first page are already in the HTML by then, so readiness must
    // NOT wait for any optional client fetch. The timeout re-asserts
    // the signal a few seconds later as a backstop, so a slow or
    // failed API call can never leave the app sitting on its splash
    // screen for 60 seconds. Full navigations reload the page, which
    // re-runs this effect and re-sets the signal for the new page.
    signalReady();
    const fallback = window.setTimeout(signalReady, 5000);
    return () => window.clearTimeout(fallback);
  }, []);

  return null;
}
