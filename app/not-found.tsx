'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileQuestion } from 'lucide-react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { adminIssueHref, issueHref, sevakHref } from '@/lib/format';

// Old links (shared before the switch to the static/app build) used path IDs such as
// /issue/<id> and /sevaks/<n>. Forward them to the new ?id= pages instead of a dead end.
function legacyTarget(path: string): string | null {
  const issue = path.match(/^\/issue\/([^/]+)\/?$/);
  if (issue) return issueHref(decodeURIComponent(issue[1]));
  const admin = path.match(/^\/admin\/issue\/([^/]+)\/?$/);
  if (admin) return adminIssueHref(decodeURIComponent(admin[1]));
  const sevak = path.match(/^\/sevaks\/(\d+)\/?$/);
  if (sevak) return sevakHref(Number(sevak[1]));
  return null;
}

export default function NotFound() {
  const router = useRouter();
  const [redirecting, setRedirecting] = useState(true);

  useEffect(() => {
    const target = legacyTarget(window.location.pathname);
    if (target) router.replace(target + window.location.hash);
    else setRedirecting(false);
  }, [router]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <div className="flex flex-1 flex-col items-center gap-2 px-6 py-20 text-center">
        {!redirecting && (
          <>
            <FileQuestion size={32} className="text-sky" />
            <p className="text-[15px] font-extrabold text-ink">Page not found</p>
            <Link href="/" className="text-[13px] font-bold text-sky">
              Go to the issue feed
            </Link>
          </>
        )}
      </div>
      <Footer />
    </div>
  );
}
