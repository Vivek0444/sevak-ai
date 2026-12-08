'use client';

import { Suspense } from 'react';
import { Header } from './Header';
import { Footer } from './Footer';
import { FeedClient } from './FeedClient';
import { LoadError, Loading } from './Loading';
import { getIssues } from '@/lib/data';
import { useData } from '@/lib/useData';

function FeedLoader() {
  const { data: issues, loading, error, reload } = useData(() => getIssues({ limit: 150 }), []);
  if (loading) return <Loading label="Loading issues…" />;
  if (error) return <LoadError onRetry={reload} />;
  return <FeedClient issues={issues ?? []} />;
}

export function FeedScreen() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <section className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        <Suspense fallback={<Loading />}>
          <FeedLoader />
        </Suspense>
      </section>

      <Footer />
    </div>
  );
}
