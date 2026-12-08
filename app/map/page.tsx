'use client';

import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MapClient } from '@/components/MapClient';
import { LoadError } from '@/components/Loading';
import { getMapIssues } from '@/lib/data';
import { useData } from '@/lib/useData';

export default function MapPage() {
  const { data: issues, error, reload } = useData(() => getMapIssues(), []);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-4 sm:px-6">
        {error && <LoadError onRetry={reload} />}
        <MapClient issues={issues ?? []} />
      </section>

      <Footer />
    </div>
  );
}
