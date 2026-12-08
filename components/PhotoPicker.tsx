'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { Camera, ImagePlus } from 'lucide-react';
import { isNativeApp, nativePhoto } from '@/lib/photo';

/**
 * "Take photo" + "Gallery" buttons. Uses the phone's native camera/gallery inside the Android
 * app, and file inputs in a browser (where `capture` opens the camera on phones).
 */
export function PhotoPicker({
  preview,
  onFile,
  big = true,
}: {
  preview: string | null;
  onFile: (file: File) => void;
  big?: boolean;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const pick = async (source: 'camera' | 'gallery') => {
    if (isNativeApp()) {
      const file = await nativePhoto(source);
      if (file) onFile(file);
    } else {
      (source === 'camera' ? cameraRef : galleryRef).current?.click();
    }
  };

  const onInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFile(file);
    e.target.value = ''; // allow picking the same file again
  };

  const btn =
    'flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-card text-muted transition hover:border-sky hover:text-sky active:scale-[0.99]';

  return (
    <div className="mt-2">
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onInput} className="hidden" />
      <input ref={galleryRef} type="file" accept="image/*" onChange={onInput} className="hidden" />

      {preview && (
        <div className="relative mb-2 aspect-video w-full overflow-hidden rounded-xl border border-line">
          <Image src={preview} alt="Selected issue photo" fill className="object-cover" unoptimized />
        </div>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={() => pick('camera')} className={`${btn} ${preview || !big ? 'py-2.5' : 'py-8'}`}>
          <Camera size={preview || !big ? 16 : 24} />
          <span className="text-[13px] font-bold">{preview ? 'Retake' : 'Take photo'}</span>
        </button>
        <button type="button" onClick={() => pick('gallery')} className={`${btn} ${preview || !big ? 'py-2.5' : 'py-8'}`}>
          <ImagePlus size={preview || !big ? 16 : 24} />
          <span className="text-[13px] font-bold">{preview ? 'Choose another' : 'Gallery'}</span>
        </button>
      </div>
    </div>
  );
}
