'use client';

import { useRouter } from 'next/navigation';
import { ArrowRight, Camera, ClipboardList, Landmark, MapPin, ShieldCheck, ThumbsUp, Users } from 'lucide-react';
import { SevakLogo } from '@/components/SevakLogo';
import { Role, setRole } from '@/lib/role';

// First screen of the website and the Android app: choose citizen or corporator/officer.
export default function RoleChooser() {
  const router = useRouter();

  const choose = (role: Role) => {
    setRole(role);
    router.push(role === 'citizen' ? '/feed' : '/login');
  };

  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-navy text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-sky/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-48 -left-32 h-[480px] w-[480px] rounded-full bg-saffron/15 blur-3xl"
      />

      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 pb-10 pt-12 sm:pt-20">
        <div className="flex items-center gap-3">
          <SevakLogo size={44} />
          <span className="text-[22px] font-black tracking-[0.3em]">SEVAK</span>
        </div>

        <h1 className="mt-8 max-w-2xl text-[30px] font-extrabold leading-tight sm:text-[44px]">
          Report civic problems.
          <br />
          <span className="text-saffron">Track them to the fix.</span>
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/75">
          Nashik’s civic issue platform, covering all 31 wards. Tell us who you are to continue.
        </p>

        <div className="mt-8 grid gap-4 sm:mt-10 sm:grid-cols-2 sm:gap-5">
          <RoleCard
            onClick={() => choose('citizen')}
            icon={<Users size={26} />}
            iconClass="bg-sky/15 text-sky"
            eyebrow="For residents"
            title="I’m a citizen"
            text="Report a problem in your area, support reports by others, and follow each one until it’s fixed. No sign-up needed."
            points={[
              { icon: <Camera size={15} />, text: 'Report with a photo and location' },
              { icon: <ThumbsUp size={15} />, text: 'Upvote problems that affect you' },
              { icon: <MapPin size={15} />, text: 'See every issue on the ward map' },
            ]}
            cta="Continue as citizen"
            ctaClass="bg-sky text-white group-hover:bg-sky/90"
          />
          <RoleCard
            onClick={() => choose('officer')}
            icon={<Landmark size={26} />}
            iconClass="bg-saffron/15 text-saffron"
            eyebrow="For corporators & ward officers"
            title="I’m a corporator / officer"
            text="Open the ward dashboard: every problem citizens have reported, ranked by urgency, with status updates and after-photos."
            points={[
              { icon: <ClipboardList size={15} />, text: 'Work queue ranked by priority' },
              { icon: <ShieldCheck size={15} />, text: 'Accept, update and resolve issues' },
              { icon: <MapPin size={15} />, text: 'Filter to your own ward' },
            ]}
            cta="Sign in to dashboard"
            ctaClass="bg-saffron text-white group-hover:bg-saffron/90"
          />
        </div>

        <p className="mt-auto pt-10 text-center text-[12px] text-white/50">
          You can switch at any time from the menu.
        </p>
      </div>
    </main>
  );
}

function RoleCard({
  onClick,
  icon,
  iconClass,
  eyebrow,
  title,
  text,
  points,
  cta,
  ctaClass,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  iconClass: string;
  eyebrow: string;
  title: string;
  text: string;
  points: { icon: React.ReactNode; text: string }[];
  cta: string;
  ctaClass: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col rounded-2xl bg-card p-5 text-left text-ink shadow-xl shadow-black/20 ring-1 ring-white/10 transition hover:-translate-y-0.5 hover:shadow-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/60 sm:p-6"
    >
      <div className="flex items-center gap-3">
        <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${iconClass}`}>{icon}</span>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{eyebrow}</p>
          <p className="text-[19px] font-extrabold leading-tight">{title}</p>
        </div>
      </div>
      <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{text}</p>
      <ul className="mt-4 space-y-2">
        {points.map((p) => (
          <li key={p.text} className="flex items-center gap-2 text-[13px] font-medium text-ink">
            <span className="text-muted">{p.icon}</span>
            {p.text}
          </li>
        ))}
      </ul>
      <span
        className={`mt-5 inline-flex items-center justify-center gap-2 rounded-xl py-3 text-[14px] font-bold transition ${ctaClass}`}
      >
        {cta} <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}
