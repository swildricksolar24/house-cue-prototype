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
import type { TenantJob } from './_tenant-jobs';
import './C40-my-jobs.css';
import './_calendar.css';

type Kind = 'Task' | 'Project' | 'Follow-up' | 'Reminder';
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

/** A visit's hours from its date line ("Thu Nov 20, 8–10 AM", "Fri Dec 5, 9–11 AM", "Mon 1 PM"); none: all day */
function projectHours(j: TenantJob): { hour?: number; endHour?: number } {
  const text = `${j.when ?? ''} ${j.next}`;
  const to24 = (h: number, m: string) => (h % 12) + (/pm/i.test(m) ? 12 : 0);
  const range = text.match(/\b(\d{1,2})(?::\d\d)?\s*(AM|PM)?\s*[–-]\s*(\d{1,2})(?::\d\d)?\s*(AM|PM)\b/i);
  if (range) return { hour: to24(Number(range[1]), range[2] ?? range[4]), endHour: to24(Number(range[3]), range[4]) };
  const one = text.match(/\b(\d{1,2})(?::\d\d)?\s*(AM|PM)\b/i);
  return one ? { hour: to24(Number(one[1]), one[2]) } : {};
}

export type BookedVisit = { title: string; vendor?: string; day: string; from: number; to: number };
/** The visits on your HouseCue calendar that have hours, still to come: what When You're Home checks your times against */
export function useBookedVisits(): BookedVisit[] {
  return useListedJobs(true, 'jobs', ['upcoming', 'active']).flatMap((j) => {
    const date = projectDate(j);
    const { hour, endHour } = projectHours(j);
    return date && hour !== undefined ? [{ title: j.title, vendor: j.vendor, day: toIsoDate(date), from: hour, to: endHour ?? hour + 1 }] : [];
  });
}

/**
 * Review change: Calendar (homeowner web menu, after Messages; C95 ?all=calendar): everything with a day, in one place:
 * the Plan's tasks (C11 usePlanTasks), projects with a date (_tenant-jobs-list.tsx useListedJobs; a DIY job that's a
 * Plan task shows once, as the task), follow-ups with pros and reminders (sample). One calendar, by Day (with visits at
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
  const projectItems = jobs
    .filter((j) => !j.diy?.task && !tasks.some((t) => t.id === j.id))
    .flatMap((j): CalItem[] => {
      const date = projectDate(j);
      if (!date) return [];
      const to = j.href ?? (j.id === 'emergency' ? utilityPaths.emergency : `${screenPath('C18', 'homeowner')}?job=${encodeURIComponent(j.id)}&from=jobs`);
      return [{ id: `job-${j.id}`, title: j.title, detail: j.vendor ?? 'No pro yet', kind: 'Project', date, ...projectHours(j), status: j.status, tone: j.tone, glyph: <TaskIcon kind={j.icon ?? jobIconKind(j.title)} />, to }];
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
