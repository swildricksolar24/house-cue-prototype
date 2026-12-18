import type { DataTableRange } from '../components/DataTable/DataTable';

/**
 * Review change: the date ranges a list's Filter offers (DataTable `ranges`, one at a time): Overdue (when the list has
 * an overdue state), Next 7, 14, 30, 60, 90 and 180 days (today through that many days on, not counting overdue ones),
 * This year, Next year (calendar years), and Earlier (lists with past items) or Someday (no date) when asked for.
 */
export function dateRanges<R>(
  dateOf: (row: R) => Date | null,
  today: Date,
  { overdue, earlier = false, someday = false }: { overdue?: (row: R) => boolean; earlier?: boolean; someday?: boolean } = {},
): DataTableRange<R>[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const day = (r: R) => {
    const d = dateOf(r);
    return d && new Date(d.getFullYear(), d.getMonth(), d.getDate());
  };
  const next = (n: number): DataTableRange<R> => ({
    label: `Next ${n} days`,
    test: (r) => {
      const d = day(r);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + n);
      return !!d && d >= start && d <= end && !overdue?.(r);
    },
  });
  const year = (y: number, label: string): DataTableRange<R> => ({ label, test: (r) => day(r)?.getFullYear() === y });
  return [
    ...(overdue ? [{ label: 'Overdue', test: overdue }] : []),
    ...(earlier ? [{ label: 'Earlier', test: (r: R) => { const d = day(r); return !!d && d < start; } }] : []),
    ...[7, 14, 30, 60, 90, 180].map(next),
    year(start.getFullYear(), 'This year'),
    year(start.getFullYear() + 1, 'Next year'),
    ...(someday ? [{ label: 'Someday (no date)', test: (r: R) => !dateOf(r) }] : []),
  ];
}
