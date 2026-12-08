'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, Eye, Landmark, Loader2, Lock, Mail } from 'lucide-react';
import { SevakLogo } from '@/components/SevakLogo';
import { isAdmin, signInAdmin } from '@/lib/admin';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in as an officer → go straight to the dashboard.
  useEffect(() => {
    isAdmin().then((admin) => admin && router.replace('/admin'));
  }, [router]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const problem = await signInAdmin(email, password);
    if (problem) {
      setError(problem);
      setBusy(false);
    } else {
      router.push('/admin');
    }
  };

  return (
    <main className="flex min-h-screen flex-col bg-bg lg:flex-row">
      {/* Brand panel */}
      <section className="relative overflow-hidden bg-navy px-6 pb-8 pt-6 text-white lg:flex lg:w-[44%] lg:flex-col lg:px-12 lg:py-12">
        <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-saffron/15 blur-3xl" />
        <Link href="/" className="relative inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/75 hover:text-white">
          <ArrowLeft size={15} /> Change role
        </Link>
        <div className="relative mt-6 flex items-center gap-2.5 lg:mt-16">
          <SevakLogo size={36} />
          <span className="text-[18px] font-black tracking-[0.3em]">SEVAK</span>
        </div>
        <h1 className="relative mt-5 text-[26px] font-extrabold leading-tight lg:text-[36px]">
          Ward dashboard for
          <br />
          <span className="text-saffron">corporators &amp; officers</span>
        </h1>
        <p className="relative mt-3 max-w-md text-[14px] leading-relaxed text-white/70">
          See every problem citizens report in your ward, ranked by urgency. Accept work, post progress
          and after-photos, and let citizens see the fix.
        </p>
      </section>

      {/* Sign-in form */}
      <section className="flex flex-1 items-start justify-center px-5 py-8 lg:items-center">
        <div className="w-full max-w-sm">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-saffron/15 text-saffron">
            <Landmark size={24} />
          </div>
          <h2 className="mt-3 text-[22px] font-extrabold text-ink">Officer sign-in</h2>
          <p className="mt-1 text-[13px] text-muted">Use the account the SEVAK team created for you.</p>

          <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-3">
            <label className="flex items-center gap-2 rounded-xl border border-line bg-card px-3.5 py-3 focus-within:border-navy">
              <Mail size={16} className="text-muted" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Official email"
                autoComplete="username"
                required
                className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none"
              />
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-line bg-card px-3.5 py-3 focus-within:border-navy">
              <Lock size={16} className="text-muted" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete="current-password"
                required
                className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none"
              />
            </label>
            {error && (
              <p role="alert" className="flex items-start gap-1.5 text-[12px] font-semibold text-[#B91C1C]">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="flex items-center justify-center gap-2 rounded-xl bg-navy py-3 text-[14px] font-bold text-white transition hover:bg-navy-dark disabled:opacity-60"
            >
              {busy && <Loader2 size={16} className="animate-spin" />}
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-muted">
            <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
          </div>

          <Link
            href="/admin?preview=1"
            className="flex items-center justify-center gap-2 rounded-xl border border-line bg-card py-3 text-[14px] font-bold text-ink transition hover:border-navy hover:text-navy"
          >
            <Eye size={16} /> Preview the dashboard (read-only)
          </Link>
          <p className="mt-2 text-center text-[11.5px] text-muted">
            The preview shows the same public reports. Changing a status needs an officer account.
          </p>
        </div>
      </section>
    </main>
  );
}
