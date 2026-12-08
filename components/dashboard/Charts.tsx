'use client';

import { DayCount, Bucket } from '@/lib/dashboard';

// Small, dependency-free charts for the officer dashboard. One hue per chart (magnitude),
// values in text colour, hover tooltips on every bar, and a hidden table for screen readers.

const BAR = '#003580'; // navy
const BAR_SOFT = '#9FB5D6';

export function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <h3 className="text-[14px] font-extrabold text-ink">{title}</h3>
      {subtitle && <p className="mt-0.5 text-[12px] text-muted">{subtitle}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

const dayFmt = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** Column chart of new reports per day. Today's bar is solid; earlier days are lighter. */
export function DailyColumns({ data }: { data: DayCount[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((s, d) => s + d.count, 0);

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="text-[24px] font-extrabold tabular-nums text-ink">{total}</p>
        <p className="text-[11px] text-muted">peak {max} / day</p>
      </div>
      <div className="relative mt-2 h-24 border-b border-line" role="img" aria-label={`${total} new reports in the last ${data.length} days`}>
        <div className="flex h-full items-end gap-[2px]">
          {data.map((d, i) => {
            const last = i === data.length - 1;
            const h = d.count === 0 ? 0 : Math.max(6, (d.count / max) * 100);
            return (
              <div key={d.date.toISOString()} className="group relative flex h-full flex-1 items-end justify-center">
                <div
                  className="w-full max-w-[18px] rounded-t-[4px] transition-opacity group-hover:opacity-80"
                  style={{ height: `${h}%`, backgroundColor: last ? BAR : BAR_SOFT }}
                />
                <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[11px] font-semibold text-white shadow-lg group-hover:block">
                  {dayFmt(d.date)}: {d.count} {d.count === 1 ? 'report' : 'reports'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-1 flex justify-between text-[10.5px] text-muted">
        <span>{dayFmt(data[0].date)}</span>
        <span>Today</span>
      </div>
      <table className="sr-only">
        <caption>New reports per day</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.date.toISOString()}>
              <th scope="row">{dayFmt(d.date)}</th>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Horizontal bars with the value at the end. Rows are buttons when onPick is given. */
export function BarList<K extends string | number>({
  data,
  onPick,
  active,
  empty = 'Nothing open right now.',
  color = BAR,
}: {
  data: Bucket<K>[];
  onPick?: (key: K) => void;
  active?: K | null;
  empty?: string;
  color?: string | ((key: K) => string);
}) {
  if (data.length === 0) return <p className="py-3 text-[12.5px] text-muted">{empty}</p>;
  const max = Math.max(1, ...data.map((d) => d.count));

  return (
    <ul className="space-y-1">
      {data.map((d) => {
        const fill = typeof color === 'function' ? color(d.key) : color;
        const isActive = active === d.key;
        const body = (
          <>
            <span className={`w-[104px] shrink-0 truncate text-left text-[12.5px] ${isActive ? 'font-extrabold text-ink' : 'font-medium text-ink'}`}>
              {d.label}
            </span>
            <span className="relative h-3 flex-1">
              <span
                className="absolute inset-y-0 left-0 rounded-r-[4px]"
                style={{ width: `${Math.max(3, (d.count / max) * 100)}%`, backgroundColor: fill }}
              />
            </span>
            <span className="w-7 shrink-0 text-right text-[12.5px] font-bold tabular-nums text-ink">{d.count}</span>
          </>
        );
        return (
          <li key={String(d.key)}>
            {onPick ? (
              <button
                type="button"
                onClick={() => onPick(d.key)}
                title={`${d.label}: ${d.count} open`}
                className={`flex w-full items-center gap-2 rounded-lg px-1.5 py-1 transition hover:bg-bg ${isActive ? 'bg-bg ring-1 ring-line' : ''}`}
              >
                {body}
              </button>
            ) : (
              <div className="flex items-center gap-2 px-1.5 py-1" title={`${d.label}: ${d.count}`}>
                {body}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
