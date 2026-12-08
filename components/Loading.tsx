import { Loader2, WifiOff, RotateCw } from 'lucide-react';

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-[13px] font-semibold text-muted">
      <Loader2 size={16} className="animate-spin text-sky" /> {label}
    </div>
  );
}

/** Shown when data couldn't be loaded (usually no internet) — never as a fake "nothing here". */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-auto my-10 flex max-w-sm flex-col items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-6 py-10 text-center">
      <WifiOff size={28} className="text-[#EF4444]" />
      <p className="text-[15px] font-extrabold text-ink">Couldn&apos;t load</p>
      <p className="text-[13px] text-muted">Check your internet connection and try again.</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-sky px-4 py-2 text-[13px] font-bold text-white transition hover:bg-sky/90"
      >
        <RotateCw size={14} /> Retry
      </button>
    </div>
  );
}
