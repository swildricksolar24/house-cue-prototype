import { useEffect, type ReactNode } from 'react';
import { dateRanges } from '../../dateRanges';
import { Explainer } from '../../shells/Explainer';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card } from '../../../components/Card/Card';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { Switch } from '../../../components/Switch/Switch';
import { toIsoDate } from '../../../components/DatePicker/DatePicker';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { homeownerPaths, utilityPaths } from '../../shells/navPaths';
import { markSeen } from '../../shells/navNews';
import { PropertyScopeBar, usePropertyScope } from './_property-scope';
import { usePropertyMenu } from './_property-menu';
import { WebShell } from '../../shells/WebShell';
import { shownDue, toDate, TODAY, useTasks } from './_tasks';
import { TaskTile } from './_task-dialogs';
import { CalendarView } from './_month-calendar';
import { TaskIcon, jobIconKind } from './_task-icon';
import { useListedJobs } from './_tenant-jobs-list';
import { tenantJobList, type TenantJob } from './_tenant-jobs';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { buildProject, findProjectBase, projectMoney, useProjectStates, type Project } from './_project-data';
import { useProjectEdits } from './_project-edits';
import { withEdit } from './_project-parts';
import { finishOf } from './_project-watch';
import { dayOf, hoursOf, isoOf, visitCount, visitsOf } from './_visits';
import './C40-my-jobs.css';
import './_calendar.css';

type Kind = 'Task' | 'Project' | 'Visit' | 'Deadline' | 'Check the Work' | 'Payment' | 'Follow-up' | 'Reminder';
type CalItem = { id: string; title: string; detail: string; kind: Kind; date: Date; hour?: number; endHour?: number; status: string; tone: StatusTone; glyph: ReactNode; to: string };

const MONTHS3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dateValue = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const dateShort = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/** A project's day, read from its date line ("Thu Nov 20", "Declined Jul 8, 2025", "Done Oct 12"); none: not on the calendar */
function projectDate(j: TenantJob): Date | null {
  if (j.ended) return new Date(`${j.ended}T12:00`);
  const text = `${j.when ?? ''} ${j.next}`;
  if (/today|just now/i.test(text)) return new Date();
  const m = text.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})(?!\d)(?:,\s*(\d{4}))?/);
  if (!m) return null;
  const mi = MONTHS3.indexOf(m[1]);
  // No year: November and December are this year; earlier months are this year if it's done, else next year
  const done = j.kind === 'closed' || /^(Done|Paid|Fixed|Declined|Confirmed)/i.test(j.next);
  const year = m[3] ? Number(m[3]) : mi >= 10 || done ? 2026 : 2027;
  return new Date(year, mi, Number(m[2]));
}

/** Its hours, on the hour: none is all day */
const calHours = (when: string): { hour?: number; endHour?: number } => {
  const { from, to } = hoursOf(when);
  return from === undefined ? {} : { hour: Math.floor(from), endHour: to === undefined ? undefined : Math.ceil(to) };
};

/** Your projects as their pages have them; none for one with no page (an emergency) */
function useProjectOf() {
  const { persona } = useTenantInvite();
  const states = useProjectStates();
  const edits = useProjectEdits();
  const samples = tenantJobList(persona);
  return (j: TenantJob): Project | undefined => {
    const base = findProjectBase(j.id, samples);
    const p = base && withEdit(buildProject(base, states[j.id] ?? {}), edits[j.id]);
    return p && !p.isQuote ? p : undefined;
  };
}

type ProjectDay = { key: string; kind: Kind; title: string; sub?: string; day: number; when?: string; status: string; tone: StatusTone; tab: string };
/** Review change (the schedule on Plan): everything with a date on a project: its visits, your deadline, when it's yours to check and the last payment */
function projectDays(p: Project): ProjectDay[] {
  const out: ProjectDay[] = [];
  // A finished project keeps its one line, the day it was done, and any visit they still come back for
  for (const v of visitsOf(p))
    if (v.day !== undefined && (!p.closed || (v.fix && v.status !== 'Done'))) out.push({ key: v.id, kind: 'Visit', title: v.fix ? `Return Visit: ${p.title}` : visitCount(p, v) || v.isNew ? `${visitCount(p, v)?.replace(/ of .*/, '') ?? 'Visit'}: ${p.title}` : p.title, sub: visitCount(p, v) || v.isNew ? v.what : undefined, day: v.day, when: v.when, status: v.isNew ? 'Not Agreed Yet' : v.status, tone: v.isNew || v.status === 'Missed' ? 'warning' : v.status === 'Done' ? 'success' : 'info', tab: 'plan' });
  if (!p.closed && p.needBy) out.push({ key: 'deadline', kind: 'Deadline', title: `Deadline: ${p.title}`, day: Date.parse(`${p.needBy}T00:00Z`), status: 'Finish By', tone: 'neutral', tab: 'plan' });
  const check = p.stage === 'sign-off' ? dayOf('today') : p.phase === 2 || p.stage === 'in-progress' ? finishOf(p).day : undefined;
  if (check !== undefined && p.pro) out.push({ key: 'check', kind: 'Check the Work', title: `Check the Work: ${p.title}`, day: check, status: p.stage === 'sign-off' ? 'Yours to Do' : 'After the Work', tone: p.stage === 'sign-off' ? 'warning' : 'neutral', tab: 'work' });
  const last = p.stage === 'done' ? p.money.holdback : undefined;
  if (last && dayOf(last.until) !== undefined) out.push({ key: 'last', kind: 'Payment', title: `Last ${projectMoney(last.amount)}: ${p.title}`, day: dayOf(last.until)!, status: 'Held Until Then', tone: 'neutral', tab: 'payments' });
  return out;
}
/** A day in UTC as the same day here */
const localDay = (day: number) => toDate(isoOf(day));

export type BookedVisit = { title: string; vendor?: string; day: string; from: number; to: number };
/** The visits on your HouseCue calendar that have hours, still to come: what When You're Home checks your times against */
export function useBookedVisits(): BookedVisit[] {
  const projectOf = useProjectOf();
  return useListedJobs(true, 'jobs', ['upcoming', 'active']).flatMap((j) => {
    const p = projectOf(j);
    if (p)
      return visitsOf(p).flatMap((v) => {
        const { from, to } = hoursOf(v.when);
        return v.status === 'Booked' && v.day !== undefined && from !== undefined ? [{ title: p.title, vendor: j.vendor, day: isoOf(v.day), from, to: to ?? from + 1 }] : [];
      });
    const date = projectDate(j);
    const { hour, endHour } = calHours(`${j.when ?? ''} ${j.next}`);
    return date && hour !== undefined ? [{ title: j.title, vendor: j.vendor, day: toIsoDate(date), from: hour, to: endHour ?? hour + 1 }] : [];
  });
}

/**
 * Review change: Calendar (homeowner web menu, after Messages; C95 ?all=calendar): everything with a day, in one place:
 * the Plan's tasks (C11 usePlanTasks), every date on your projects (visits, deadline, checking the work, the last payment), follow-ups with pros and reminders (sample). One calendar, by Day (with visits at
 * their hours), Week, 2 Weeks or Month (_month-calendar.tsx); a Calendar switch off (?view=list) lists them all instead. One
 * search, Filter (Type, Status) and Sort cover both. Each item opens its page.
 */
export function CalendarPage() {
  const { device } = usePrototype();
  const mobile = device === 'mobile';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // Review change: tasks, reminders and follow-ups all come from Tasks (_tasks.ts); turned-off and Someday ones aren't on it
  const { tasks } = useTasks();
  const jobs = useListedJobs(true, 'jobs', ['upcoming', 'active', 'past'], 1);

  const taskItems = tasks
    .filter((t) => !t.off && shownDue(t))
    .map(
      (t): CalItem => ({
        id: t.id,
        title: t.title,
        detail: [`${t.priority} priority`, t.ref, t.system || t.links.find((l) => l.kind === 'Project' || l.kind === 'Quote')?.title].filter(Boolean).join(' · '),
        kind: t.type === 'Reminder' || t.type === 'Follow-up' ? t.type : 'Task',
        date: toDate(shownDue(t)!),
        status: t.status,
        tone: t.tone,
        glyph: <TaskTile task={t} className="hc-cal-glyph" />,
        to: `${screenPath('C12', 'homeowner')}?task=${t.id}`,
      }),
    );
  const projectOf = useProjectOf();
  const projectItems = jobs
    .filter((j) => !tasks.some((t) => t.id === j.id))
    .flatMap((j): CalItem[] => {
      const to = j.href ?? (j.id === 'emergency' ? utilityPaths.emergency : `${screenPath('C18', 'homeowner')}?job=${encodeURIComponent(j.id)}&from=jobs`);
      const glyph = <TaskIcon kind={j.icon ?? jobIconKind(j.title)} />;
      const p = projectOf(j);
      const days = p ? projectDays(p).map((d): CalItem => ({ id: `job-${j.id}-${d.key}`, title: d.title, detail: [d.sub, j.vendor, p.ref].filter(Boolean).join(' · '), kind: d.kind, date: localDay(d.day), ...(d.when ? calHours(d.when) : {}), status: d.status, tone: d.tone, glyph, to: j.href ?? `${to}&tab=${d.tab}` })) : [];
      // No visits of its own to show: the day on its row in Projects
      const date = !p?.closed && days.some((d) => d.kind === 'Visit') ? null : projectDate(j);
      if (!date) return days;
      return [...days, { id: `job-${j.id}`, title: j.title, detail: j.vendor ?? 'No pro yet', kind: 'Project', date, ...calHours(`${j.when ?? ''} ${j.next}`), status: j.status, tone: j.tone, glyph, to }];
    });
  // Review change: one property's calendar (?home=, from its page): the sample items are the first property's
  const scope = usePropertyScope();
  // Review change: a property's Calendar keeps the property's side menu
  const propertyMenu = usePropertyMenu({ active: 'calendar' });
  const items = scope.hasRecords ? [...taskItems, ...projectItems].sort((a, b) => a.date.getTime() - b.date.getTime()) : [];
  // Opening it clears the side menu's dot
  useEffect(() => markSeen('calendar'), []);
  const scopeBar = <PropertyScopeBar what="Calendar" allTo={homeownerPaths.calendar} />;

  // Calendar (default) or list, kept in the address
  const listView = params.get('view') === 'list';
  const setList = (on: boolean) =>
    setParams(
      (p) => {
        if (on) p.set('view', 'list');
        else p.delete('view');
        return p;
      },
      { replace: true },
    );
  const today = toDate(TODAY);

  const tile = (i: CalItem) => (
    <span className="hc-c40-job-icon" aria-hidden>
      {i.glyph}
    </span>
  );
  const pill = (i: CalItem) => <StatusPill label={i.status} tone={i.tone} />;
  const columns: DataTableColumn<CalItem>[] = [
    {
      key: 'item',
      label: 'Item',
      className: 'hc-cal-col--item',
      rowHeader: true,
      value: (i) => i.title,
      render: (i) => (
        <div className="hc-c40-job-cell">
          {tile(i)}
          <div className="hc-c40-job">
            <span>{i.title}</span>
            <span className="hc-small hc-muted">{i.detail}</span>
          </div>
        </div>
      ),
    },
    { key: 'type', label: 'Type', filter: true, value: (i) => i.kind, render: (i) => i.kind },
    // Review change: filtered by a range (Earlier, Next 7 days… Next year), one at a time
    { key: 'date', label: 'Date', className: 'hc-cal-col--date', filter: true, ranges: dateRanges<CalItem>((i) => i.date, today, { earlier: true }), value: (i) => dateValue(i.date), render: (i) => dateShort(i.date) },
    { key: 'status', label: 'Status', filter: true, value: (i) => i.status, render: pill },
  ];
  const rowsList = (shown: CalItem[]) => (
    <div className="hc-c40-tenant-list">
      {shown.map((i) => (
        <div key={i.id} className="hc-c40-tenant-row hc-c40-tenant-row--link" onClick={() => navigate(i.to)} role="button" tabIndex={0}>
          {tile(i)}
          <div className="hc-c40-tenant-row__text">
            <p className="hc-medium-semibold">{i.title}</p>
            <p className="hc-small hc-muted">
              {dateShort(i.date)} · {i.kind} · {i.detail}
            </p>
          </div>
          {pill(i)}
        </div>
      ))}
    </div>
  );
  // One calendar (Day, Week, 2 Weeks, Month; _month-calendar.tsx) of what the search and filter found
  const month = (found: CalItem[]) => (
    <Card padding="large" gap={3} className="hc-cal-month">
      <CalendarView
        mobile={mobile}
        today={today}
        entries={found.map((i) => ({ id: i.id, title: i.title, date: i.date, hour: i.hour, endHour: i.endHour, tone: i.tone === 'danger' ? 'danger' : i.kind === 'Reminder' || i.kind === 'Follow-up' ? 'success' : undefined, hint: `${i.kind} · ${i.title} · ${i.detail}` }))}
        onOpen={(id) => navigate(found.find((i) => i.id === id)!.to)}
        renderPicked={(ids) => rowsList(found.filter((i) => ids.includes(i.id)))}
      />
    </Card>
  );
  const table = (
    <DataTable<CalItem>
      id="calendar-all"
      label="items"
      layout={listView && !mobile ? 'table' : 'list'}
      renderList={listView ? rowsList : month}
      rows={items}
      rowKey={(i) => i.id}
      onRowClick={(i) => navigate(i.to)}
      searchText={(i) => `${i.detail} ${dateShort(i.date)}`}
      wrapClassName="hc-c40-table-wrap"
      tableClassName="hc-c40-table hc-c40-table--tenant hc-cal-table"
      columns={columns}
      leading={<Switch className="hc-c05-byroom hc-cal-switch" label="Calendar" switchPosition="end" checked={!listView} onCheckedChange={(on) => setList(!on)} />}
      sortButton
    />
  );
  const body = items.length ? (
    table
  ) : (
    <StateBlock title={scope.home ? 'Nothing on this property’s calendar yet' : 'Nothing on your calendar yet'} body="Tasks from your plan, projects, follow-ups with pros and reminders show up here on their day." />
  );

  if (mobile)
    return (
      <MobileShell header={{ title: 'Calendar', showBack: false }} tab="plan" className="hc-cal">
        <Explainer k="calendar" />
        {scopeBar}
        {body}
      </MobileShell>
    );
  return (
    <WebShell nav={scope.home ? 'house' : 'calendar'} className="hc-cal" section={scope.home ? propertyMenu.menu : undefined}>
      <div className="hc-web">
        <header className="hc-cal__head">
          <h1 className="hc-h2">Calendar</h1>
          <Explainer k="calendar" />
        </header>
        {scopeBar}
        {body}
      </div>
      {scope.home && propertyMenu.panel}
    </WebShell>
  );
}
