'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Eye,
  Flame,
  Hammer,
  Inbox,
  Loader2,
  LogIn,
  LogOut,
  MessageSquare,
  RefreshCw,
  Search,
  Settings2,
  ThumbsUp,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { SevakLogo } from '@/components/SevakLogo';
import { CategoryChip } from '@/components/CategoryChip';
import { StatusBadge } from '@/components/StatusBadge';
import { BarList, ChartCard, DailyColumns } from '@/components/dashboard/Charts';
import { supabase } from '@/lib/supabase';
import { signOutAdmin, useAdminGuard } from '@/lib/admin';
import { getCorporatorsByWard } from '@/lib/corporators';
import { adminIssueHref, issueHref, timeAgo, wardLabel, wardNumber } from '@/lib/format';
import { getOfficerWard, setOfficerWard } from '@/lib/role';
import {
  QUEUE_TABS,
  QUICK_ACTIONS,
  QueueTab,
  STALE_DAYS,
  ageDays,
  changeStatus,
  computeStats,
  dailyCounts,
  inTab,
  isStale,
  openByCategory,
  openByWard,
  priorityScore,
} from '@/lib/dashboard';
import { CATEGORY_LABELS, Comment, Issue, IssueCategory, STATUS_BADGE } from '@/types';

type Sort = 'priority' | 'newest' | 'oldest' | 'votes';
const SORTS: { id: Sort; label: string }[] = [
  { id: 'priority', label: 'Priority' },
  { id: 'newest', label: 'Newest first' },
  { id: 'oldest', label: 'Oldest first' },
  { id: 'votes', label: 'Most votes' },
];
const PAGE = 25;

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <Dashboard />
    </Suspense>
  );
}

function Dashboard() {
  const router = useRouter();
  const preview = useSearchParams().get('preview') === '1';
  const authed = useAdminGuard(!preview);
  const ready = preview || authed;
  const canEdit = authed && !preview;

  const [issues, setIssues] = useState<Issue[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshedAt, setRefreshedAt] = useState<Date | null>(null);

  const [view, setView] = useState<'issues' | 'comments'>('issues');
  const [ward, setWard] = useState(0);
  const [tab, setTab] = useState<QueueTab>('action');
  const [category, setCategory] = useState<IssueCategory | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('priority');
  const [shown, setShown] = useState(PAGE);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => setWard(getOfficerWard()), []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [issuesRes, commentsRes] = await Promise.all([
      supabase.from('issues').select('*').order('created_at', { ascending: false }).limit(1000),
      supabase.from('comments').select('*').order('created_at', { ascending: false }).limit(200),
    ]);
    if (issuesRes.error) {
      setLoadError(issuesRes.error.message);
    } else {
      setIssues((issuesRes.data as Issue[]) ?? []);
      setComments((commentsRes.data as Comment[]) ?? []);
      setRefreshedAt(new Date());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => setShown(PAGE), [tab, category, query, sort, ward]);

  const pickWard = (n: number) => {
    setWard(n);
    setOfficerWard(n);
  };

  // Everything below works on the selected ward only.
  const wardIssues = useMemo(
    () => (ward ? issues.filter((i) => wardNumber(i.ward_id) === ward) : issues),
    [issues, ward],
  );
  const now = refreshedAt?.getTime() ?? Date.now();
  const stats = useMemo(() => computeStats(wardIssues, now), [wardIssues, now]);
  const daily = useMemo(() => dailyCounts(wardIssues, 14), [wardIssues]);
  const byCategory = useMemo(() => openByCategory(wardIssues), [wardIssues]);
  const byWard = useMemo(() => openByWard(issues), [issues]);
  const tabCounts = useMemo(
    () => Object.fromEntries(QUEUE_TABS.map((t) => [t.id, wardIssues.filter((i) => inTab(i, t.id, now)).length])),
    [wardIssues, now],
  ) as Record<QueueTab, number>;

  const queue = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = wardIssues.filter(
      (i) =>
        inTab(i, tab, now) &&
        (!category || i.category === category) &&
        (!q ||
          i.title.toLowerCase().includes(q) ||
          (i.description ?? '').toLowerCase().includes(q) ||
          (i.location_address ?? '').toLowerCase().includes(q)),
    );
    const by: Record<Sort, (a: Issue, b: Issue) => number> = {
      priority: (a, b) => priorityScore(b, now) - priorityScore(a, now),
      newest: (a, b) => b.created_at.localeCompare(a.created_at),
      oldest: (a, b) => a.created_at.localeCompare(b.created_at),
      votes: (a, b) => (b.upvotes ?? 0) - (a.upvotes ?? 0),
    };
    return list.sort(by[sort]);
  }, [wardIssues, tab, category, query, sort, now]);

  const wardComments = useMemo(() => {
    if (!ward) return comments;
    const ids = new Set(wardIssues.map((i) => i.id));
    return comments.filter((c) => ids.has(c.issue_id));
  }, [comments, wardIssues, ward]);

  const issueTitle = useMemo(() => new Map(issues.map((i) => [i.id, i.title])), [issues]);

  const quickAction = async (issue: Issue) => {
    const action = QUICK_ACTIONS[issue.status];
    if (!action || !canEdit) return;
    setBusyId(issue.id);
    try {
      const patch = await changeStatus(issue, action.next, action.note);
      setIssues((list) => list.map((i) => (i.id === issue.id ? { ...i, ...patch } : i)));
      setToast({ kind: 'ok', text: `“${issue.title}” marked ${action.next === 'accepted' ? 'accepted' : 'in progress'}.` });
    } catch (err) {
      setToast({ kind: 'error', text: err instanceof Error ? err.message : 'Could not update the issue.' });
    } finally {
      setBusyId(null);
    }
  };

  const deleteIssue = async (issue: Issue) => {
    if (!canEdit || !confirm(`Delete “${issue.title}” with all its comments, updates and votes?`)) return;
    const { data, error } = await supabase.from('issues').delete().eq('id', issue.id).select('id');
    if (error || !data?.length) return setToast({ kind: 'error', text: 'Could not delete. Are you still signed in?' });
    setIssues((list) => list.filter((i) => i.id !== issue.id));
    setToast({ kind: 'ok', text: 'Issue deleted.' });
  };

  const deleteComment = async (id: string) => {
    if (!canEdit || !confirm('Delete this comment?')) return;
    const { data, error } = await supabase.from('comments').delete().eq('id', id).select('id');
    if (error || !data?.length) return setToast({ kind: 'error', text: 'Could not delete. Are you still signed in?' });
    setComments((list) => list.filter((c) => c.id !== id));
  };

  const logout = async () => {
    await signOutAdmin();
    router.push('/');
  };

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg text-muted">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  const corporators = ward ? getCorporatorsByWard(ward) : [];
  const resolutionPct = stats.resolutionRate === null ? '—' : `${Math.round(stats.resolutionRate * 100)}%`;
  const median =
    stats.medianDaysToResolve === null
      ? '—'
      : stats.medianDaysToResolve < 1
        ? `${Math.max(1, Math.round(stats.medianDaysToResolve * 24))} h`
        : `${stats.medianDaysToResolve.toFixed(stats.medianDaysToResolve < 10 ? 1 : 0)} d`;

  return (
    <div className="min-h-screen bg-bg">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-navy text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2" aria-label="SEVAK home">
            <SevakLogo size={30} />
            <span className="hidden text-[16px] font-black tracking-[0.3em] sm:inline">SEVAK</span>
          </Link>
          <span className="hidden h-6 w-px bg-white/20 sm:block" />
          <span className="text-[14px] font-bold sm:text-[15px]">Ward Dashboard</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${
              canEdit ? 'bg-[#DCF0E3] text-[#145C36]' : 'bg-saffron/20 text-[#FDBA74]'
            }`}
          >
            {canEdit ? 'Officer' : 'Preview'}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/feed"
              className="hidden rounded-lg px-3 py-2 text-[12.5px] font-semibold text-white/80 transition hover:bg-white/10 hover:text-white md:inline-flex"
            >
              Citizen view
            </Link>
            {canEdit ? (
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 text-[12.5px] font-bold transition hover:bg-white/10"
              >
                <LogOut size={14} /> <span className="hidden sm:inline">Sign out</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-saffron px-3 py-2 text-[12.5px] font-bold text-white transition hover:bg-saffron/90"
              >
                <LogIn size={14} /> Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      {!canEdit && (
        <div className="border-b border-[#FCD34D] bg-[#FFFBEB]">
          <p className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 text-[12.5px] text-[#92400E] sm:px-6">
            <Eye size={14} className="shrink-0" />
            <span>
              <b>Read-only preview.</b> Sign in with an officer account to accept, update or resolve issues.
            </span>
          </p>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-5 sm:px-6">
        {/* Title row + ward picker */}
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11.5px] font-bold uppercase tracking-wider text-muted">
              Nashik Municipal Corporation
            </p>
            <h1 className="text-[24px] font-extrabold leading-tight text-ink sm:text-[28px]">
              {ward ? `Ward ${ward} overview` : 'All wards overview'}
            </h1>
            <p className="mt-0.5 text-[12.5px] text-muted">
              {corporators.length > 0
                ? `Corporators: ${corporators.map((c) => c.name).join(', ')}`
                : `${stats.total} reports across all 31 wards`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="relative">
              <span className="sr-only">Ward</span>
              <select
                value={ward}
                onChange={(e) => pickWard(parseInt(e.target.value, 10))}
                className="appearance-none rounded-xl border border-line bg-card py-2.5 pl-3.5 pr-9 text-[13.5px] font-bold text-ink shadow-sm outline-none focus:border-navy"
              >
                <option value={0}>All 31 wards</option>
                {Array.from({ length: 31 }, (_, k) => k + 1).map((n) => (
                  <option key={n} value={n}>
                    Ward {n}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
            </label>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-card px-3 py-2.5 text-[12.5px] font-bold text-ink shadow-sm transition hover:border-navy disabled:opacity-60"
              title={refreshedAt ? `Updated ${refreshedAt.toLocaleTimeString('en-IN')}` : 'Refresh'}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {loadError ? (
          <div className="mt-6 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-5 text-[13px] text-[#991B1B]">
            <p className="flex items-center gap-2 font-bold">
              <AlertTriangle size={16} /> Couldn’t load reports
            </p>
            <p className="mt-1">{loadError}</p>
            <button type="button" onClick={load} className="mt-3 font-bold underline">
              Try again
            </button>
          </div>
        ) : loading && issues.length === 0 ? (
          <div className="flex items-center justify-center py-24 text-muted">
            <Loader2 className="animate-spin" />
          </div>
        ) : (
          <>
            {/* KPI tiles */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              <Kpi icon={<Inbox size={16} />} label="Needs action" value={stats.needsAction} sub="new + escalated" accent="#1D4ED8" active={tab === 'action'} onClick={() => setTab('action')} />
              <Kpi icon={<Flame size={16} />} label="Escalated" value={stats.escalated} sub="50+ citizen votes" accent="#B91C1C" active={tab === 'escalated'} onClick={() => setTab('escalated')} />
              <Kpi icon={<Hammer size={16} />} label="In progress" value={stats.inProgress} sub="accepted or working" accent="#6D28D9" active={tab === 'progress'} onClick={() => setTab('progress')} />
              <Kpi icon={<Clock size={16} />} label={`Open > ${STALE_DAYS} days`} value={stats.stale} sub="waiting too long" accent="#B45309" active={tab === 'stale'} onClick={() => setTab('stale')} />
              <Kpi icon={<CheckCircle2 size={16} />} label="Resolved" value={stats.resolved} sub={`${resolutionPct} of reports`} accent="#065F46" active={tab === 'resolved'} onClick={() => setTab('resolved')} />
              <Kpi icon={<Timer size={16} />} label="Median time to fix" value={median} sub={stats.resolvedWithDates ? `from ${stats.resolvedWithDates} resolved` : 'no resolved issues yet'} accent="#0F1A2E" />
            </div>

            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
              {/* Work queue / comments */}
              <section className="min-w-0 rounded-2xl border border-line bg-card">
                <div className="flex items-center justify-between gap-2 border-b border-line px-4 pt-3">
                  <div className="flex gap-4">
                    {(['issues', 'comments'] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setView(v)}
                        className={`-mb-px border-b-2 pb-2.5 text-[14px] font-extrabold transition ${
                          view === v ? 'border-navy text-ink' : 'border-transparent text-muted hover:text-ink'
                        }`}
                      >
                        {v === 'issues' ? 'Work queue' : `Comments (${wardComments.length})`}
                      </button>
                    ))}
                  </div>
                  {view === 'issues' && sort === 'priority' && (
                    <p className="hidden pb-2.5 text-[11px] text-muted sm:block">
                      Priority = escalated first, then votes, then days waiting
                    </p>
                  )}
                </div>

                {view === 'issues' ? (
                  <>
                    <div className="flex gap-1.5 overflow-x-auto px-4 pt-3 [scrollbar-width:none]">
                      {QUEUE_TABS.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setTab(t.id)}
                          className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
                            tab === t.id ? 'bg-navy text-white' : 'bg-bg text-muted hover:text-ink'
                          }`}
                        >
                          {t.label} <span className="tabular-nums opacity-70">{tabCounts[t.id]}</span>
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row">
                      <label className="flex flex-1 items-center gap-2 rounded-xl border border-line px-3 py-2 focus-within:border-navy">
                        <Search size={15} className="text-muted" />
                        <input
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Search title, description or address"
                          className="min-w-0 flex-1 bg-transparent text-[13px] outline-none"
                        />
                        {query && (
                          <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="text-muted">
                            <X size={14} />
                          </button>
                        )}
                      </label>
                      <div className="flex gap-2">
                        <Select
                          label="Category"
                          value={category ?? ''}
                          onChange={(v) => setCategory((v || null) as IssueCategory | null)}
                          options={[{ value: '', label: 'All categories' }, ...Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label }))]}
                        />
                        <Select
                          label="Sort"
                          icon={<ArrowUpDown size={13} />}
                          value={sort}
                          onChange={(v) => setSort(v as Sort)}
                          options={SORTS.map((s) => ({ value: s.id, label: s.label }))}
                        />
                      </div>
                    </div>

                    {queue.length === 0 ? (
                      <div className="flex flex-col items-center px-4 pb-12 pt-8 text-center">
                        <CheckCircle2 size={28} className="text-[#10B981]" />
                        <p className="mt-2 text-[14px] font-bold text-ink">Nothing here</p>
                        <p className="text-[12.5px] text-muted">No issues match this view{ward ? ` in Ward ${ward}` : ''}.</p>
                      </div>
                    ) : (
                      <ul className="divide-y divide-line border-t border-line">
                        {queue.slice(0, shown).map((issue) => (
                          <QueueRow
                            key={issue.id}
                            issue={issue}
                            now={now}
                            canEdit={canEdit}
                            busy={busyId === issue.id}
                            onQuick={() => quickAction(issue)}
                            onDelete={() => deleteIssue(issue)}
                          />
                        ))}
                      </ul>
                    )}
                    {queue.length > shown && (
                      <div className="border-t border-line p-3 text-center">
                        <button
                          type="button"
                          onClick={() => setShown((n) => n + PAGE)}
                          className="rounded-lg px-4 py-2 text-[13px] font-bold text-navy hover:bg-bg"
                        >
                          Show more ({queue.length - shown} left)
                        </button>
                      </div>
                    )}
                  </>
                ) : wardComments.length === 0 ? (
                  <p className="px-4 py-10 text-center text-[13px] text-muted">No comments{ward ? ` in Ward ${ward}` : ''}.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {wardComments.map((c) => (
                      <li key={c.id} className="flex items-start gap-3 px-4 py-3">
                        <MessageSquare size={16} className="mt-0.5 shrink-0 text-muted" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] font-bold text-ink">
                            {c.display_name ?? 'Citizen'} <span className="font-normal text-muted">· {timeAgo(c.created_at)}</span>
                          </p>
                          <p className="mt-0.5 text-[13px] leading-relaxed text-ink">{c.text}</p>
                          <Link href={issueHref(c.issue_id)} className="mt-1 inline-block truncate text-[11.5px] font-bold text-sky hover:underline">
                            on “{issueTitle.get(c.issue_id) ?? 'issue'}”
                          </Link>
                        </div>
                        {canEdit && (
                          <IconButton label="Delete comment" danger onClick={() => deleteComment(c.id)}>
                            <Trash2 size={15} />
                          </IconButton>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Insights */}
              <aside className="flex flex-col gap-5">
                <ChartCard title="New reports" subtitle="Last 14 days · hover or tap a bar">
                  <DailyColumns data={daily} />
                </ChartCard>
                <ChartCard title="Open issues by category" subtitle="Tap a row to filter the queue">
                  <BarList
                    data={byCategory}
                    active={category}
                    onPick={(k) => setCategory((c) => (c === k ? null : k))}
                  />
                </ChartCard>
                {ward === 0 ? (
                  <ChartCard title="Wards with most open issues" subtitle="Tap a ward to open its dashboard">
                    <BarList data={byWard} onPick={pickWard} color="#B4500F" />
                  </ChartCard>
                ) : (
                  <ChartCard title={`Status mix · Ward ${ward}`} subtitle="All reports in this ward">
                    <BarList
                      data={(['pending', 'escalated', 'accepted', 'in_progress', 'resolved', 'rejected'] as const)
                        .map((s) => ({ key: s, label: STATUS_LABEL_SHORT[s], count: wardIssues.filter((i) => i.status === s).length }))
                        .filter((b) => b.count > 0)}
                      color={(k) => STATUS_BADGE[k].dot}
                      empty="No reports in this ward yet."
                    />
                    <button type="button" onClick={() => pickWard(0)} className="mt-2 text-[12px] font-bold text-navy hover:underline">
                      ← Back to all wards
                    </button>
                  </ChartCard>
                )}
              </aside>
            </div>
          </>
        )}
      </main>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl px-4 py-2.5 text-[13px] font-semibold text-white shadow-xl ${
            toast.kind === 'ok' ? 'bg-ink' : 'bg-[#B91C1C]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

const STATUS_LABEL_SHORT = {
  pending: 'New',
  escalated: 'Escalated',
  accepted: 'Accepted',
  in_progress: 'In progress',
  resolved: 'Resolved',
  rejected: 'Rejected',
} as const;

function Kpi({
  icon,
  label,
  value,
  sub,
  accent,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  sub: string;
  accent: string;
  active?: boolean;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <p className="flex items-center gap-1.5 text-[12px] font-bold text-muted">
        <span style={{ color: accent }}>{icon}</span>
        {label}
      </p>
      <p className="mt-1.5 text-[28px] font-extrabold leading-none tabular-nums text-ink">{value}</p>
      <p className="mt-1.5 truncate text-[11.5px] text-muted">{sub}</p>
    </>
  );
  const base = 'rounded-2xl border bg-card p-3.5 text-left transition';
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${base} hover:-translate-y-0.5 hover:shadow-card ${active ? 'border-navy ring-1 ring-navy' : 'border-line'}`}
    >
      {inner}
    </button>
  ) : (
    <div className={`${base} border-line`}>{inner}</div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
  icon,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  icon?: React.ReactNode;
}) {
  return (
    <label className="relative flex-1 sm:flex-none">
      <span className="sr-only">{label}</span>
      {icon && <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted">{icon}</span>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full appearance-none rounded-xl border border-line bg-card py-2 pr-8 text-[12.5px] font-semibold text-ink outline-none focus:border-navy ${icon ? 'pl-7' : 'pl-3'}`}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
    </label>
  );
}

function IconButton({
  label,
  children,
  onClick,
  href,
  danger,
}: {
  label: string;
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
}) {
  const cls = `flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
    danger
      ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]'
      : 'border-line text-muted hover:border-navy hover:text-navy'
  }`;
  return href ? (
    <Link href={href} className={cls} aria-label={label} title={label}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls} aria-label={label} title={label}>
      {children}
    </button>
  );
}

function QueueRow({
  issue,
  now,
  canEdit,
  busy,
  onQuick,
  onDelete,
}: {
  issue: Issue;
  now: number;
  canEdit: boolean;
  busy: boolean;
  onQuick: () => void;
  onDelete: () => void;
}) {
  const quick = QUICK_ACTIONS[issue.status];
  const stale = isStale(issue, now);
  const days = Math.floor(ageDays(issue, now));

  return (
    <li className="flex flex-col gap-3 px-4 py-3 transition hover:bg-bg/60 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-bg">
          {issue.before_photo_url && (
            <Image src={issue.before_photo_url} alt="" fill className="object-cover" unoptimized />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge issue={issue} />
            {stale && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-1 text-[10.5px] font-bold text-[#92400E]">
                <Clock size={11} /> {days} days open
              </span>
            )}
          </div>
          <Link href={issueHref(issue.id)} className="mt-1 block truncate text-[14px] font-bold text-ink hover:text-navy">
            {issue.title}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted">
            <CategoryChip category={issue.category} />
            {wardLabel(issue.ward_id) && <span className="font-semibold text-ink">{wardLabel(issue.ward_id)}</span>}
            <span>· {timeAgo(issue.created_at)}</span>
            {issue.location_address && <span className="max-w-[220px] truncate">· {issue.location_address}</span>}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 pl-[68px] sm:pl-0">
        <span className="inline-flex min-w-[52px] items-center justify-center gap-1 rounded-lg bg-bg px-2 py-2 text-[12.5px] font-bold tabular-nums text-ink" title="Citizen votes">
          <ThumbsUp size={13} className="text-muted" /> {issue.upvotes ?? 0}
        </span>
        {canEdit && quick && (
          <button
            type="button"
            onClick={onQuick}
            disabled={busy}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy px-3 text-[12.5px] font-bold text-white transition hover:bg-navy-dark disabled:opacity-60"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : null}
            {quick.label}
          </button>
        )}
        {canEdit && issue.status === 'in_progress' && (
          <Link
            href={adminIssueHref(issue.id)}
            className="inline-flex h-9 items-center rounded-lg bg-[#10B981] px-3 text-[12.5px] font-bold text-white transition hover:bg-[#059669]"
          >
            Resolve
          </Link>
        )}
        {canEdit && (
          <IconButton label="Update status, add note or photo" href={adminIssueHref(issue.id)}>
            <Settings2 size={15} />
          </IconButton>
        )}
        <IconButton label="Open public page" href={issueHref(issue.id)}>
          <ExternalLink size={15} />
        </IconButton>
        {canEdit && (
          <IconButton label="Delete issue" danger onClick={onDelete}>
            <Trash2 size={15} />
          </IconButton>
        )}
      </div>
    </li>
  );
}
