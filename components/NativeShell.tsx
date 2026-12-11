'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { WifiOff } from 'lucide-react';
import { BACK_EVENT, isNativeApp, setAppOffline } from '@/lib/native';

/**
 * App-only behaviour. Handles the Android back button:
 * 1. an open menu or dialog closes first (see useBackToClose),
 * 2. on the first screen (role chooser), the app exits,
 * 3. otherwise go back to the previous screen; if there is none (e.g. the app was reopened on
 *    this screen), go to the first screen.
 * Without this the WebView ignores the back button, because it doesn't count Next.js page changes
 * as history it can go back through.
 *
 * Also marks <html class="keyboard-open"> while the on-screen keyboard is up (the app shrinks to
 * make room for it), so the tab bar hides, and scrolls the field being typed in into view.
 *
 * Follows the phone's real connection (Network plugin) and shows a small "No internet" notice;
 * screens that failed to load retry by themselves when it comes back (see useData).
 */
export function NativeShell() {
  const router = useRouter();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;
    let remove: (() => void) | undefined;

    import('@capacitor/app').then(async ({ App }) => {
      const handle = await App.addListener('backButton', () => {
        const ev = new Event(BACK_EVENT, { cancelable: true });
        window.dispatchEvent(ev);
        if (ev.defaultPrevented) return;

        if (window.location.pathname === '/') {
          App.exitApp();
          return;
        }
        const before = window.location.href;
        window.history.back();
        setTimeout(() => {
          if (window.location.href === before) router.replace('/');
        }, 400);
      });
      if (cancelled) handle.remove();
      else remove = () => handle.remove();
    });

    return () => {
      cancelled = true;
      remove?.();
    };
  }, [router]);

  useEffect(() => {
    if (!isNativeApp()) return;
    let fullHeight = window.innerHeight;
    const onResize = () => {
      fullHeight = Math.max(fullHeight, window.innerHeight);
      const open = window.innerHeight < fullHeight * 0.8;
      document.documentElement.classList.toggle('keyboard-open', open);
      const field = document.activeElement;
      if (open && field instanceof HTMLElement && field.matches('input, textarea')) {
        field.scrollIntoView({ block: 'center' });
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;
    let remove: (() => void) | undefined;
    const apply = (connected: boolean) => {
      setAppOffline(!connected);
      setOffline(!connected);
    };

    import('@capacitor/network').then(async ({ Network }) => {
      const handle = await Network.addListener('networkStatusChange', (s) => apply(s.connected));
      if (cancelled) {
        handle.remove();
        return;
      }
      remove = () => handle.remove();
      apply((await Network.getStatus()).connected);
    });

    return () => {
      cancelled = true;
      remove?.();
    };
  }, []);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-ink px-4 py-2 text-[12.5px] font-semibold text-white shadow-lg"
    >
      <WifiOff size={15} /> No internet · will refresh when you&apos;re back online
    </div>
  );
}
