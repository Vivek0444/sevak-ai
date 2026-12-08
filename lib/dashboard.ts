import { supabase } from './supabase';
import { wardNumber } from './format';
import { CATEGORY_LABELS, Issue, IssueCategory, IssueStatus, IssueUpdate } from '@/types';

/** An open issue untouched for longer than this is flagged on the dashboard. */
export const STALE_DAYS = 7;

export const NEEDS_ACTION: IssueStatus[] = ['pending', 'escalated'];
export const IN_PROGRESS: IssueStatus[] = ['accepted', 'in_progress'];
export const OPEN: IssueStatus[] = [...NEEDS_ACTION, ...IN_PROGRESS];

export type QueueTab = 'action' | 'escalated' | 'progress' | 'stale' | 'resolved' | 'rejected' | 'all';

export const QUEUE_TABS: { id: QueueTab; label: string }[] = [
  { id: 'action', label: 'Needs action' },
  { id: 'escalated', label: 'Escalated' },
  { id: 'progress', label: 'In progress' },
  { id: 'stale', label: `Open > ${STALE_DAYS} days` },
  { id: 'resolved', label: 'Resolved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
];

const DAY = 86_400_000;

export function ageDays(issue: Pick<Issue, 'created_at'>, now = Date.now()): number {
  return Math.max(0, (now - new Date(issue.created_at).getTime()) / DAY);
}

export function isOpen(issue: Pick<Issue, 'status'>) {
  return OPEN.includes(issue.status);
}

export function isStale(issue: Issue, now = Date.now()) {
  return isOpen(issue) && ageDays(issue, now) > STALE_DAYS;
}

/**
 * Simple, explainable priority: escalated issues first, then citizen votes, then age
 * (2 points per day waiting, capped at 30 days). Shown to officers as-is in the UI.
 */
export function priorityScore(issue: Issue, now = Date.now()): number {
  const escalated = issue.status === 'escalated' ? 1000 : 0;
  return escalated + (issue.upvotes ?? 0) + Math.min(ageDays(issue, now), 30) * 2;
}

export function inTab(issue: Issue, tab: QueueTab, now = Date.now()): boolean {
  switch (tab) {
    case 'action':
      return NEEDS_ACTION.includes(issue.status);
    case 'escalated':
      return issue.status === 'escalated';
    case 'progress':
      return IN_PROGRESS.includes(issue.status);
    case 'stale':
      return isStale(issue, now);
    case 'resolved':
      return issue.status === 'resolved';
    case 'rejected':
      return issue.status === 'rejected';
    default:
      return true;
  }
}

export interface DashboardStats {
  total: number;
  needsAction: number;
  escalated: number;
  inProgress: number;
  stale: number;
  resolved: number;
  /** Resolved ÷ (all issues except rejected), or null when there are none. */
  resolutionRate: number | null;
  /** Median days from report to resolved, over issues that have a resolved date. */
  medianDaysToResolve: number | null;
  resolvedWithDates: number;
}

export function computeStats(issues: Issue[], now = Date.now()): DashboardStats {
  const count = (fn: (i: Issue) => boolean) => issues.filter(fn).length;
  const resolved = count((i) => i.status === 'resolved');
  const notRejected = count((i) => i.status !== 'rejected');

  const durations = issues
    .filter((i) => i.status === 'resolved' && i.resolved_at)
    .map((i) => (new Date(i.resolved_at as string).getTime() - new Date(i.created_at).getTime()) / DAY)
    .filter((d) => d >= 0)
    .sort((a, b) => a - b);
  const mid = Math.floor(durations.length / 2);
  const median =
    durations.length === 0
      ? null
      : durations.length % 2
        ? durations[mid]
        : (durations[mid - 1] + durations[mid]) / 2;

  return {
    total: issues.length,
    needsAction: count((i) => NEEDS_ACTION.includes(i.status)),
    escalated: count((i) => i.status === 'escalated'),
    inProgress: count((i) => IN_PROGRESS.includes(i.status)),
    stale: count((i) => isStale(i, now)),
    resolved,
    resolutionRate: notRejected ? resolved / notRejected : null,
    medianDaysToResolve: median,
    resolvedWithDates: durations.length,
  };
}

export interface DayCount {
  date: Date;
  count: number;
}

/** New reports per day for the last `days` days, oldest first (local time). */
export function dailyCounts(issues: Issue[], days = 14, now = new Date()): DayCount[] {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  const buckets: DayCount[] = Array.from({ length: days }, (_, k) => ({
    date: new Date(start.getFullYear(), start.getMonth(), start.getDate() + k),
    count: 0,
  }));
  for (const issue of issues) {
    const d = new Date(issue.created_at);
    const idx = Math.floor(
      (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - start.getTime()) / DAY + 0.5,
    );
    if (idx >= 0 && idx < days) buckets[idx].count += 1;
  }
  return buckets;
}

export interface Bucket<K> {
  key: K;
  label: string;
  count: number;
}

export function openByCategory(issues: Issue[]): Bucket<IssueCategory>[] {
  const counts = new Map<IssueCategory, number>();
  for (const i of issues) if (isOpen(i)) counts.set(i.category, (counts.get(i.category) ?? 0) + 1);
  return [...counts.entries()]
    .map(([key, count]) => ({ key, label: CATEGORY_LABELS[key], count }))
    .sort((a, b) => b.count - a.count);
}

export function openByWard(issues: Issue[], top = 8): Bucket<number>[] {
  const counts = new Map<number, number>();
  for (const i of issues) {
    const n = wardNumber(i.ward_id);
    if (n && isOpen(i)) counts.set(n, (counts.get(n) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ key, label: `Ward ${key}`, count }))
    .sort((a, b) => b.count - a.count || a.key - b.key)
    .slice(0, top);
}

/** The one-tap actions offered in the work queue; resolving needs the full form (after-photo). */
export const QUICK_ACTIONS: Partial<Record<IssueStatus, { next: IssueStatus; label: string; note: string }>> = {
  pending: { next: 'accepted', label: 'Accept', note: '**Accepted by the ward office**\nThe issue has been reviewed and accepted.' },
  escalated: { next: 'accepted', label: 'Accept', note: '**Accepted by the ward office**\nThe issue has been reviewed and accepted.' },
  accepted: { next: 'in_progress', label: 'Start work', note: '**Work started**\nA team has been assigned to this issue.' },
};

/**
 * Records a status change: adds a public timeline entry, then updates the issue.
 * The database decides whether the signed-in account may do this.
 */
export async function changeStatus(issue: Issue, next: IssueStatus, note: string): Promise<Partial<Issue>> {
  const { error: insertError } = await supabase
    .from('issue_updates')
    .insert({ issue_id: issue.id, updated_by: null, status: next, note, photo_url: null })
    .select('id')
    .single<Pick<IssueUpdate, 'id'>>();
  if (insertError) throw new Error(insertError.message);

  const patch: Partial<Issue> = { status: next };
  if (next === 'accepted' && !issue.accepted_at) patch.accepted_at = new Date().toISOString();

  const { data, error } = await supabase.from('issues').update(patch).eq('id', issue.id).select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('The database refused the change. Please sign in again.');
  return patch;
}
