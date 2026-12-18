import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { Switch } from '../../../components/Switch/Switch';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { utilityPaths } from '../../shells/navPaths';
import { WebShell } from '../../shells/WebShell';
import { plural } from '../../format';
import { shownDue, toDate, TODAY, useTasks } from './_tasks';
import { TaskTile } from './_task-dialogs';
import { MonthCalendar } from './_month-calendar';
import { TaskIcon, jobIconKind } from './_task-icon';
import { useListedJobs } from './_tenant-jobs-list';
import type { TenantJob } from './_tenant-jobs';
import './C40-my-jobs.css';
import './_calendar.css';

type Kind = 'Task' | 'Project' | 'Follow-up' | 'Reminder';
type CalItem = { id: string; title: string; detail: string; kind: Kind; date: Date; status: string; tone: StatusTone; glyph: ReactNode; to: string };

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

/**
 * Review change: Calendar (homeowner web menu, after Messages; C95 ?all=calendar): everything with a day, in one place:
 * the Plan's tasks (C11 usePlanTasks), projects with a date (_tenant-jobs-list.tsx useListedJobs; a DIY job that's a
 * Plan task shows once, as the task), follow-ups with pros and reminders (sample). A month at a time (Previous, Today,
 * Next) on the shared calendar (_month-calendar.tsx); a Calendar switch off (?view=list) lists them all instead. One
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
        detail: [t.ref, t.system || t.links.find((l) => l.kind === 'Project')?.title].filter(Boolean).join(' · '),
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
      return [{ id: `job-${j.id}`, title: j.title, detail: j.vendor ?? 'No pro yet', kind: 'Project', date, status: j.status, tone: j.tone, glyph: <TaskIcon kind={j.icon ?? jobIconKind(j.title)} />, to }];
    });
  const items = [...taskItems, ...projectItems].sort((a, b) => a.date.getTime() - b.date.getTime());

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
  const [cursor, setCursor] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const step = (by: number) => setCursor(({ y, m }) => ({ y: y + Math.floor((m + by) / 12), m: (((m + by) % 12) + 12) % 12 }));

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
    { key: 'date', label: 'Date', className: 'hc-cal-col--date', value: (i) => dateValue(i.date), render: (i) => dateShort(i.date) },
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
  // A month at a time, from what the search and filter found
  const month = (found: CalItem[]) => {
    const list = found.filter((i) => i.date.getFullYear() === cursor.y && i.date.getMonth() === cursor.m);
    const name = new Date(cursor.y, cursor.m, 1).toLocaleString('en-US', { month: 'long' });
    return (
      <Card padding="large" gap={3} className="hc-cal-month">
        <header className="hc-cal-month__head">
          <div>
            <h2 className="hc-large-bold">
              {name} {cursor.y}
            </h2>
            <p className="hc-small hc-muted">{list.length ? `${plural(list.length, 'item')} this month` : 'Nothing this month'}</p>
          </div>
          <div className="hc-cal-month__nav">
            <Button variant="secondary" size="small" onClick={() => step(-1)}>
              Previous
            </Button>
            <Button variant="secondary" size="small" onClick={() => setCursor({ y: today.getFullYear(), m: today.getMonth() })}>
              Today
            </Button>
            <Button variant="secondary" size="small" onClick={() => step(1)}>
              Next
            </Button>
          </div>
        </header>
        <MonthCalendar
          key={`${cursor.y}-${cursor.m}`}
          year={cursor.y}
          month={cursor.m}
          mobile={mobile}
          entries={list.map((i) => ({ id: i.id, title: i.title, day: i.date.getDate(), tone: i.tone === 'danger' ? 'danger' : i.kind === 'Reminder' || i.kind === 'Follow-up' ? 'success' : undefined, hint: `${i.kind} · ${i.title} · ${i.detail}` }))}
          onOpen={(id) => navigate(list.find((i) => i.id === id)!.to)}
          renderPicked={(ids) => rowsList(list.filter((i) => ids.includes(i.id)))}
        />
      </Card>
    );
  };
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
    <StateBlock title="Nothing on your calendar yet" body="Tasks from your plan, projects, follow-ups with pros and reminders show up here on their day." />
  );
  const summary = 'Tasks, projects, follow-ups and reminders for all your properties';

  if (mobile)
    return (
      <MobileShell header={{ title: 'Calendar', showBack: false }} tab="plan" className="hc-cal">
        <p className="hc-small hc-muted">{summary}</p>
        {body}
      </MobileShell>
    );
  return (
    <WebShell nav="calendar" className="hc-cal">
      <div className="hc-web">
        <header className="hc-cal__head">
          <h1 className="hc-h2">Calendar</h1>
          <p className="hc-medium hc-muted">{summary}</p>
        </header>
        {body}
      </div>
    </WebShell>
  );
}
