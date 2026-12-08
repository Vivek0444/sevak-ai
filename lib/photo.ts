'use client';

import { Capacitor } from '@capacitor/core';

/** True inside the Android app (Capacitor), false in a normal browser. */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

async function toFile(webPath: string | undefined): Promise<File | null> {
  if (!webPath) return null;
  const blob = await (await fetch(webPath)).blob();
  return new File([blob], `photo-${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' });
}

/**
 * Native camera / gallery for the Android app. The WebView ignores <input capture>, so without
 * this the app could only pick existing photos. Returns null if the user cancels.
 */
export async function nativePhoto(source: 'camera' | 'gallery'): Promise<File | null> {
  const { Camera, MediaTypeSelection } = await import('@capacitor/camera');
  const size = { quality: 80, targetWidth: 1600, targetHeight: 1600, correctOrientation: true };
  try {
    if (source === 'camera') {
      const photo = await Camera.takePhoto({ ...size, saveToGallery: false });
      return await toFile(photo.webPath);
    }
    const { results } = await Camera.chooseFromGallery({ ...size, mediaType: MediaTypeSelection.Photo, limit: 1 });
    return await toFile(results[0]?.webPath);
  } catch {
    return null; // cancelled or permission denied
  }
}
