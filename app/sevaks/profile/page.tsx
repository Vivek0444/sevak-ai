'use client';

import Link from 'next/link';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { MapPin, ArrowRight, UserX } from 'lucide-react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { WardIssues } from '@/components/WardIssues';
import { getCorporator } from '@/lib/corporators';
import { PARTY_ACCENT } from '@/types';
import { initials } from '@/lib/format';

export default function CorporatorProfilePage() {
  return (
    <Suspense fallback={null}>
      <CorporatorProfile />
    </Suspense>
  );
}

function CorporatorProfile() {
  const corporator = getCorporator(Number(useSearchParams().get('id')));
  if (!corporator) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <div className="flex flex-1 flex-col items-center gap-2 px-6 py-20 text-center">
          <UserX size={32} className="text-sky" />
          <p className="text-[15px] font-extrabold text-ink">Corporator not found</p>
          <Link href="/sevaks" className="text-[13px] font-bold text-sky">
            Back to Sevaks
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  const accent = PARTY_ACCENT[corporator.party] || '#F97316';

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <section className="bg-navy">
        <div className="h-[2px] w-full" style={{ backgroundColor: accent }} />
        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
          <div className="flex items-center gap-4">
            <div
              className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full text-[24px] font-black"
              style={{ backgroundColor: `${accent}33`, color: accent }}
            >
              {initials(corporator.name)}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-black tracking-tight text-white sm:text-2xl">
                {corporator.name}
              </h1>
              <p className="mt-0.5 text-[12px] text-white/65">Corporator · NMC</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span
                  className="rounded-md border px-2 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: `${accent}33`, borderColor: `${accent}66`, color: accent }}
                >
                  {corporator.party}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-[#BAE6FD] bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-bold text-sky">
                  <MapPin size={10} /> Ward {corporator.wardNo} · Seat {corporator.seat}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6">
        <WardIssues wardNo={corporator.wardNo} />

        <Link
          href="/map"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-sky px-4 py-2.5 text-[13px] font-bold text-white shadow-sm transition hover:bg-sky/90"
        >
          View Ward {corporator.wardNo} on Map <ArrowRight size={15} />
        </Link>
      </section>

      <Footer />
    </div>
  );
}
