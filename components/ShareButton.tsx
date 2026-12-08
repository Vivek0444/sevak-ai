'use client';

import { useState } from 'react';
import { Share2, Check } from 'lucide-react';
import { publicUrl } from '@/lib/format';

export function ShareButton({ title, url, size = 'md' }: { title: string; url?: string; size?: 'sm' | 'md' }) {
  const [copied, setCopied] = useState(false);

  const onShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const shareUrl = !url
      ? publicUrl(window.location.pathname + window.location.search)
      : url.startsWith('http')
        ? url
        : publicUrl(url);

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, url: shareUrl });
        return;
      } catch {
        // user cancelled — fall through to copy
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked (some Android WebViews) — show the link so it can be copied by hand.
      window.prompt('Copy this link:', shareUrl);
    }
  };

  const padding = size === 'sm' ? 'px-2.5 py-1 text-[12px]' : 'px-3.5 py-2 text-[13px]';
  const iconSize = size === 'sm' ? 16 : 18;

  return (
    <button
      type="button"
      onClick={onShare}
      className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-card font-bold text-muted transition hover:border-sky hover:text-sky ${padding}`}
    >
      {copied ? <Check size={iconSize} /> : <Share2 size={iconSize} />}
      {copied ? 'Link copied' : 'Share'}
    </button>
  );
}
