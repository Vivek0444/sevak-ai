'use client';

import { useEffect } from 'react';
import { isNativeApp } from './photo';

export { isNativeApp };

/** Event fired on window when the Android back button is pressed. Call preventDefault() to handle it. */
export const BACK_EVENT = 'sevak:back';

/**
 * While `open` is true, the Android back button closes this overlay (menu, dialog) instead of
 * leaving the screen. Does nothing in a browser.
 */
export function useBackToClose(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onBack = (e: Event) => {
      e.preventDefault();
      close();
    };
    window.addEventListener(BACK_EVENT, onBack);
    return () => window.removeEventListener(BACK_EVENT, onBack);
  }, [open, close]);
}

/** Share a link: the phone's share sheet in the app, the Web Share API in a browser. Returns false if neither exists. */
export async function shareLink(title: string, url: string): Promise<boolean> {
  if (isNativeApp()) {
    const { Share } = await import('@capacitor/share');
    try {
      await Share.share({ title, url, dialogTitle: 'Share this issue' });
    } catch {
      // closed without sharing
    }
    return true;
  }
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, url });
      return true;
    } catch {
      return false; // cancelled — caller falls back to copying the link
    }
  }
  return false;
}

/** Fired on window when the connection comes back, so screens that failed to load can retry. */
export const ONLINE_EVENT = 'sevak:online';

// In the app this follows Android's real connection state (set by NativeShell); the WebView's
// navigator.onLine can stay `true` with no network at all.
let appOffline = false;

export function setAppOffline(offline: boolean) {
  const cameBack = appOffline && !offline;
  appOffline = offline;
  if (cameBack) window.dispatchEvent(new Event(ONLINE_EVENT));
}

/** True when the phone (app) or browser knows there is no connection. */
export function isOffline(): boolean {
  return appOffline || (typeof navigator !== 'undefined' && navigator.onLine === false);
}
