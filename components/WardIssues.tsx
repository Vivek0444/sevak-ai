'use client';

import { FileText } from 'lucide-react';
import { IssueCard } from './IssueCard';
import { LoadError, Loading } from './Loading';
import { getIssues } from '@/lib/data';
import { wardNumber } from '@/lib/format';
import { useData } from '@/lib/useData';

export function WardIssues({ wardNo }: { wardNo: number }) {
  const { data, loading, error, reload } = useData(() => getIssues({ limit: 150 }), []);
  const wardIssues = (data ?? []).filter((issue) => wardNumber(issue.ward_id) === wardNo);

  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted">Issues in Ward {wardNo}</p>
        {!loading && !error && (
          <span className="text-[12px] font-semibold text-muted">
            {wardIssues.length} issue{wardIssues.length === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {loading ? (
        <Loading />
      ) : error ? (
        <LoadError onRetry={reload} />
      ) : wardIssues.length === 0 ? (
        <div className="mt-3 flex flex-col items-center gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-6 py-10 text-center">
          <FileText size={28} className="text-sky" />
          <p className="text-[13px] font-bold text-ink">No issues reported in this ward yet</p>
        </div>
      ) : (
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {wardIssues.map((issue) => (
            <IssueCard key={issue.id} issue={issue} />
          ))}
        </div>
      )}
    </>
  );
}
