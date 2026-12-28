import { useSearchParams } from 'react-router-dom';
import type { DataTableView } from '../../../components/DataTable/DataTable';
import type { SummaryTile } from '../../../components/SummaryTiles/SummaryTiles';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { plural } from '../../format';
import { buildProject, findProjectBase, projectMoney, useProjectStates, type Project } from './_project-data';
import { whenRank } from './_project-parts';
import type { QuoteRow } from './_quotes';
import { useListedJobs } from './_tenant-jobs-list';
import { tenantJobList } from './_tenant-jobs';
import { addDays, dayLabel, daysBetween, shownDue, TODAY, type Task } from './_tasks';

/**
 * Review change (summary boxes): what the boxes at the top of Tasks, Quotes and Projects count, and what's in each (the
 * list under them shows only those once a box is picked). The first is what's waiting on you. A box counts only what its
 * list shows, so the number and the list always match.
 */
export type SummaryGroup<R> = SummaryTile & { rows: R[] };

/** "AC repair + 2 more" */
const names = (list: { title: string }[]) => (list.length ? `${list[0].title}${list.length > 1 ? ` + ${list.length - 1} more` : ''}` : '');

/** The picked box, kept in the address (?show=) so Back from a record returns to the same list; an empty box isn't picked */
export function useSummaryPick<R>(groups: SummaryGroup<R>[]) {
  const [params, setParams] = useSearchParams();
  const picked = groups.find((g) => g.key === params.get('show') && !g.empty) ?? null;
  const pick = (key: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (key) next.set('show', key);
        else next.delete('show');
        next.delete('list');
        // A box opens as a list, not on the calendar
        if (key && next.get('view') === 'calendar') next.delete('view');
        return next;
      },
      { replace: true },
    );
  return { picked, pick };
}

/**
 * Review change (Active, Closed or All on Quotes and Projects): the choice in Filter, kept in the address (?list=) so Back
 * from a record returns to the same list. It starts on Active; a picked box has only active ones, so it has no choice.
 */
export function useClosedView<R>(test: (row: R) => boolean) {
  const [params, setParams] = useSearchParams();
  const list = params.get('list');
  const view: DataTableView = list === 'closed' || list === 'all' ? list : 'active';
  const onView = (v: DataTableView) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (v === 'active') next.delete('list');
        else next.set('list', v);
        return next;
      },
      { replace: true },
    );
  return { test, view, onView };
}

/* ---------------- Tasks ---------------- */

/** When a task was last done this month, if it was */
export const doneThisMonth = (t: Task) => t.history.find((h) => h.what === 'Done' && h.date.startsWith(TODAY.slice(0, 7)))?.date;

export function taskSummary(open: Task[], all: Task[]): SummaryGroup<Task>[] {
  const live = open.filter((t) => !t.off);
  const overdue = live.filter((t) => t.status === 'Overdue');
  const week = live.filter((t) => {
    const d = shownDue(t);
    return !!d && ['To do', 'Due soon', 'Snoozed'].includes(t.status) && daysBetween(TODAY, d) >= 0 && daysBetween(TODAY, d) < 7;
  });
  const withPro = live.filter((t) => t.status === 'With a pro' || t.status === 'Getting quotes');
  const followUps = live.filter((t) => t.type === 'Follow-up' && !withPro.includes(t));
  const waiting = [...withPro, ...followUps];
  const done = all.filter(doneThisMonth).sort((a, b) => (doneThisMonth(a)! < doneThisMonth(b)! ? 1 : -1));
  const oldest = overdue.reduce((n, t) => Math.max(n, daysBetween(shownDue(t)!, TODAY)), 0);
  return [
    { key: 'overdue', label: 'Overdue', value: overdue.length, meta: overdue.length ? `Oldest by ${plural(oldest, 'day')}` : 'All caught up', empty: !overdue.length, action: true, rows: overdue },
    { key: 'due-week', label: 'Due This Week', value: week.length, meta: week.length ? names(week) : `Nothing through ${dayLabel(addDays(TODAY, 6))}`, empty: !week.length, rows: week },
    {
      key: 'waiting-on',
      label: 'Waiting on Someone',
      value: waiting.length,
      meta: [withPro.length && `${withPro.length} with a pro`, followUps.length && plural(followUps.length, 'follow-up')].filter(Boolean).join(' · ') || 'No one right now',
      empty: !waiting.length,
      rows: waiting,
    },
    { key: 'done-month', label: 'Done This Month', value: done.length, meta: done.length ? `Last on ${dayLabel(doneThisMonth(done[0])!)}` : 'None yet', empty: !done.length, rows: done },
  ];
}

/* ---------------- Quotes ---------------- */

/** Days until a quote's "Nov 21" runs out (sample dates are this year unless they say) */
export const daysLeft = (r: QuoteRow) => {
  const at = r.expires ? Date.parse(/\d{4}/.test(r.expires) ? r.expires : `${r.expires}, ${TODAY.slice(0, 4)}`) : NaN;
  return Number.isNaN(at) ? null : Math.round((at - Date.parse(`${TODAY}T00:00`)) / 86_400_000);
};
export const EXPIRES_SOON = 3;

export function quoteSummaryGroups(rows: QuoteRow[]): SummaryGroup<QuoteRow>[] {
  const compare = rows.filter((r) => r.status === 'Ready to Compare');
  const ok = rows.filter((r) => r.status === 'Needs Your OK');
  const expiring = rows
    .filter((r) => {
      const n = daysLeft(r);
      return r.open && r.received > 0 && n !== null && n >= 0 && n <= EXPIRES_SOON;
    })
    .sort((a, b) => daysLeft(a)! - daysLeft(b)!);
  const waiting = rows.filter((r) => r.status === 'Waiting for Quotes' || r.status === 'Negotiating');
  const toCome = waiting.reduce((n, r) => n + Math.max(0, r.asked - r.received), 0);
  const left = expiring.length ? daysLeft(expiring[0])! : 0;
  return [
    { key: 'compare', label: 'Ready to Compare', value: compare.length, meta: names(compare) || 'None yet', empty: !compare.length, action: true, rows: compare },
    { key: 'ok', label: 'Needs Your OK', value: ok.length, meta: names(ok) || 'Nothing to approve', empty: !ok.length, action: true, rows: ok },
    {
      key: 'expiring',
      label: 'Expiring Soon',
      value: expiring.length,
      meta: expiring.length ? `${expiring[0].title} ${left === 0 ? 'today' : left === 1 ? 'tomorrow' : `on ${expiring[0].expires}`}` : `None in ${EXPIRES_SOON} days`,
      empty: !expiring.length,
      rows: expiring,
    },
    { key: 'vendors', label: 'Waiting on Vendors', value: waiting.length, meta: waiting.length ? (toCome ? `${plural(toCome, 'more quote')} to come` : names(waiting)) : 'No one right now', empty: !waiting.length, rows: waiting },
  ];
}

/* ---------------- Projects ---------------- */

/** What a project needs from you, if anything: check the work, book again, a change order, a visit time, a problem */
const needsYou = (p: Project) =>
  !p.closed && (['sign-off', 'needs-access', 'disputed'].includes(p.stage) || !!p.mine.late || p.changeOrders.some((c) => c.status === 'Waiting on you') || (p.added && p.stage === 'scheduled' && !p.visit));

/** "Thu Nov 20, 8–10 AM" → its day and its time */
const splitVisit = (when: string): [string, string] => {
  const m = when.match(/^(.*?\d{1,2}|Today|Tomorrow)(?:,\s*(.*))?$/);
  return m ? [m[1].replace(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) /, '$1, '), m[2] ?? ''] : [when, ''];
};

/** The homeowner's current projects in each box (by id: the list is TenantJobsList's, given `only`) */
export function useProjectSummary(): SummaryGroup<{ id: string; title: string }>[] {
  const { persona } = useTenantInvite();
  const states = useProjectStates();
  const listed = useListedJobs(true, 'jobs', ['upcoming', 'active']);
  const all = tenantJobList(persona);
  const rows = listed.flatMap((j) => {
    const base = findProjectBase(j.id, all);
    // The title as listed (renamed with Edit)
    return base ? [{ id: j.id, title: j.title, p: buildProject(base, states[j.id] ?? {}) }] : [];
  });
  const needs = rows.filter((r) => needsYou(r.p));
  const visits = rows.filter((r) => r.p.visit?.status === 'Booked' && r.p.stage === 'scheduled').sort((a, b) => whenRank(a.p.visit!.when) - whenRank(b.p.visit!.when));
  const onSite = rows.filter((r) => r.p.stage === 'in-progress');
  const held = rows.filter((r) => r.p.money.held > 0);
  const [day, time] = visits.length ? splitVisit(visits[0].p.visit!.when) : ['None', ''];
  return [
    { key: 'needs-you', label: 'Needs You', value: needs.length, meta: names(needs) || 'All caught up', empty: !needs.length, action: true, rows: needs },
    { key: 'next-visit', label: 'Next Visit', value: day, meta: visits.length ? [visits[0].p.pro?.name, time].filter(Boolean).join(' · ') : 'No visits booked', empty: !visits.length, rows: visits },
    { key: 'in-progress', label: 'In Progress', value: onSite.length, meta: names(onSite) || 'No one on site', empty: !onSite.length, rows: onSite },
    {
      key: 'held',
      label: 'Held on Your Card',
      value: projectMoney(held.reduce((n, r) => n + r.p.money.held, 0)),
      meta: held.length ? `${plural(held.length, 'project')} · not charged yet` : 'Nothing held',
      empty: !held.length,
      rows: held,
    },
  ];
}
