import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Explainer } from '../../shells/Explainer';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { Switch } from '../../../components/Switch/Switch';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { Embedded, useEmbedded } from '../../shells/Embedded';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { AllPropertiesPage } from './_all-properties';
import { MonthCalendar } from './_month-calendar';
import { AddTaskDialog, TaskTile } from './_task-dialogs';
import { completeTask, dayLabel, linkLabel, repeatLabel, shownDue, toDate, useTasks, type Task } from './_tasks';
import './C40-my-jobs.css';
import './C11-maintenance-calendar.css';

export { MONTHS, MONTH_INDEX, yearOf, usePlanTasks, type Month, type PlanTask } from './_plan-tasks';

type View = 'list' | 'calendar';
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** C11 Maintenance calendar (Plan tab) — Figma mobile 216:14971, web 216:16496 (J1 Home record step 1). States 110:4451… on B2. */
/**
 * Review change: Plan is now Tasks (docs/tasks-and-projects.md): every task (the maintenance plan's, yours, reminders and
 * follow-ups) from the Tasks store (_tasks.ts), each with its number, what it's linked to, when it's due, how it repeats
 * and its status. Shown for all properties (the menu's Tasks: one section per property, _all-properties.tsx) and as each
 * property's Tasks tab (C95 ?tab=plan); both show this screen embedded.
 */
export default function MaintenanceCalendar(props: ScreenProps) {
  const embedded = useEmbedded();
  if (embedded) return <TasksScreen {...props} />;
  return (
    <AllPropertiesPage
      kind="plan"
      body={
        <Embedded>
          <TasksScreen {...props} />
        </Embedded>
      }
    />
  );
}

/** The link a list shows for a task: its project or service plan first, else any other link but the appliance */
const linkedTo = (t: Task) => t.project ?? t.links.find((l) => l.kind === 'Project' || l.kind === 'Service plan') ?? t.links.find((l) => l.kind !== 'Appliance');
const dueText = (t: Task) => {
  const d = shownDue(t);
  if (!d) return 'Someday';
  return t.snoozed ? `${dayLabel(d)} (snoozed)` : dayLabel(d);
};
const monthOf = (t: Task) => {
  const d = shownDue(t);
  if (!d) return 'Someday';
  const date = toDate(d);
  return `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
};

function TasksScreen(_: ScreenProps) {
  // On a property's Tasks tab, New project starts under that property (breadcrumb, Cancel back to the tab)
  const onProperty = useSearchParams()[0].get('tab') === 'plan';
  const newProject = onProperty ? '?from=plan&prop=plan' : '?from=plan';
  const embeddedHere = useEmbedded();
  // On Tasks for all properties the page already says Tasks, so a property's section shows only the buttons
  const allView = embeddedHere && !onProperty;
  const { device, screenState: rawState, setScreenState } = usePrototype();
  const mobile = device === 'mobile';
  const flow = useFlow();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const view: View = params.get('view') === 'calendar' ? 'calendar' : 'list';
  // The view is kept in the address (?view=calendar), so coming back from a task keeps it
  const setView = (v: View) =>
    setParams(
      (p) => {
        if (v === 'calendar') p.set('view', 'calendar');
        else p.delete('view');
        return p;
      },
      { replace: true },
    );
  const { tasks, all, stats, fresh } = useTasks();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<string | null>(null);

  // Mark done (task page, DIY coach, check-up) comes back here with ?done=<task id>: it's recorded once (a repeating task
  // gets its next date), with a confirmation on top
  const doneId = params.get('done');
  const doneTask = all.find((t) => t.id === doneId);
  const recorded = useRef<string | null>(null);
  useEffect(() => {
    if (!doneTask || recorded.current === location.key) return;
    recorded.current = location.key;
    completeTask(fresh, doneTask, location.key);
  }, [doneTask, fresh, location.key]);

  const screenState = fresh && tasks.length === 0 && rawState === 'default' ? 'empty' : rawState;
  const doneBanner = doneTask && (
    <Banner tone="success" title={`Marked done: ${doneTask.title}`}>
      {doneTask.repeat && doneTask.due ? `Nice work. The next one is due ${dayLabel(doneTask.due, true)}.` : 'Nice work. It’s off your list.'}
    </Banner>
  );
  const addedBanner = added && (
    <Banner tone="success" title={`Added: ${added}`}>
      It’s on your list. Open it to link it to a project, appliance or document.
    </Banner>
  );

  const open = (t: Task) => flow.go('C12', `?task=${t.id}`);
  const pill = (t: Task) => <StatusPill label={t.status} tone={t.tone} />;
  const sub = (t: Task) => [t.ref, t.system || t.type].join(' · ');
  const columns: DataTableColumn<Task>[] = [
    {
      key: 'task',
      label: 'Task',
      className: 'hc-c11-col--task',
      rowHeader: true,
      value: (t) => t.title,
      render: (t) => (
        <div className="hc-c40-job-cell">
          <TaskTile task={t} />
          <div className="hc-c40-job">
            <span>{t.title}</span>
            <span className="hc-small hc-muted">{sub(t)}</span>
          </div>
        </div>
      ),
    },
    { key: 'type', label: 'Type', filter: true, value: (t) => t.type, render: (t) => t.type },
    {
      key: 'linked',
      label: 'Linked to',
      className: 'hc-c11-col--linked',
      filter: true,
      value: (t) => {
        const l = linkedTo(t);
        return l ? linkLabel(l) : 'Nothing';
      },
      render: (t) => {
        const l = linkedTo(t);
        return l ? (
          <span className="hc-c11-linked">
            <span>{l.ref ?? l.kind}</span>
            <span className="hc-small hc-muted">{l.title}</span>
          </span>
        ) : (
          <span className="hc-muted">—</span>
        );
      },
    },
    // Filtered by month ("November 2026", or Someday); sorting by it keeps each month's days in date order. How it
    // repeats is under the date.
    {
      key: 'due',
      label: 'Due',
      className: 'hc-c11-col--due',
      filter: true,
      value: monthOf,
      render: (t) => (
        <span className="hc-c11-linked">
          <span>{dueText(t)}</span>
          <span className="hc-small hc-muted">{repeatLabel(t.repeat)}</span>
        </span>
      ),
    },
    { key: 'status', label: 'Status', filter: true, value: (t) => t.status, render: pill },
  ];
  const rowsList = (shown: Task[]) => (
    <div className="hc-c40-tenant-list">
      {shown.map((t) => {
        const l = linkedTo(t);
        return (
          <div key={t.id} className="hc-c40-tenant-row hc-c40-tenant-row--link" onClick={() => open(t)} role="button" tabIndex={0}>
            <TaskTile task={t} />
            <div className="hc-c40-tenant-row__text">
              <p className="hc-medium-semibold">{t.title}</p>
              <p className="hc-small hc-muted">
                {dueText(t)} · {t.system || t.type}
                {l ? ` · ${l.ref ?? l.title}` : ''}
              </p>
            </div>
            {pill(t)}
          </div>
        );
      })}
    </div>
  );

  // Calendar view: a card per month that has any of the tasks found, grouped by year (Someday tasks aren't on it)
  const calendars = (shown: Task[]) => {
    const keys = [...new Set(shown.map((t) => shownDue(t)?.slice(0, 7)).filter((k): k is string => !!k))].sort();
    if (!keys.length) return <p className="hc-medium hc-muted">Nothing with a due date matches.</p>;
    const someday = shown.filter((t) => !shownDue(t)).length;
    return (
      <div className="hc-c11-cals">
        {keys.map((k, i) => {
          const [y, m] = k.split('-').map(Number);
          const list = shown.filter((t) => shownDue(t)?.startsWith(k));
          return (
            <Fragment key={k}>
              {(i === 0 || keys[i - 1].slice(0, 4) !== k.slice(0, 4)) && (
                <h2 className={['hc-c11-yearbreak hc-medium-semibold', i === 0 && 'hc-c11-yearbreak--first'].filter(Boolean).join(' ')}>{y}</h2>
              )}
              <Card className={['hc-c11-card--table', mobile && 'hc-c11-card--mobile'].filter(Boolean).join(' ')} aria-label={`${MONTH_NAMES[m - 1]} ${y}`} padding="large" gap={1}>
                <h3 className="hc-large-bold">{MONTH_NAMES[m - 1]}</h3>
                <MonthCalendar
                  year={y}
                  month={m - 1}
                  mobile={mobile}
                  noun="task"
                  entries={list.map((t) => ({ id: t.id, title: t.title, day: toDate(shownDue(t)!).getDate(), tone: t.status === 'Overdue' ? 'danger' : t.type === 'Reminder' || t.type === 'Follow-up' ? 'success' : undefined, hint: `${t.ref} · ${t.title}` }))}
                  onOpen={(id) => open(list.find((t) => t.id === id)!)}
                  renderPicked={(ids) => rowsList(list.filter((t) => ids.includes(t.id)))}
                />
              </Card>
            </Fragment>
          );
        })}
        {someday > 0 && <p className="hc-small hc-muted">{someday === 1 ? '1 task has' : `${someday} tasks have`} no due date (Someday). Turn Calendar off to see them.</p>}
      </div>
    );
  };
  const viewSwitch = (
    <Switch className="hc-c05-byroom hc-c11-viewswitch" label="Calendar" switchPosition="end" checked={view === 'calendar'} onCheckedChange={(on) => setView(on ? 'calendar' : 'list')} />
  );
  const table = (
    <DataTable<Task>
      id="tasks-all"
      label="tasks"
      layout={view === 'list' && !mobile ? 'table' : 'list'}
      renderList={view === 'calendar' ? calendars : rowsList}
      rows={tasks}
      rowKey={(t) => t.id}
      onRowClick={open}
      searchText={(t) => `${t.ref} ${t.system} ${t.type} ${t.links.map((l) => `${l.ref ?? ''} ${l.title} ${l.detail ?? ''}`).join(' ')} ${dueText(t)}`}
      wrapClassName="hc-c40-table-wrap"
      tableClassName="hc-c40-table hc-c40-table--tenant hc-c40-table--when-in-job hc-c11-plan-table"
      columns={columns}
      leading={viewSwitch}
      sticky
      sortButton
    />
  );

  const sections = (): ReactNode => {
    if (screenState === 'loading')
      return (
        <>
          <SkeletonCard label="Loading tasks" />
          <SkeletonCard label="Loading tasks" />
          <SkeletonCard label="Loading tasks" />
        </>
      );
    if (screenState === 'empty')
      return (
        <StateBlock
          title="No tasks yet"
          body="Add appliances to get a maintenance plan made for your home, or add a task of your own."
          actionLabel="Add an appliance"
          onAction={() => flow.go('C95', '?tab=appliances&add=1')}
        />
      );
    if (screenState === 'error')
      return (
        <StateBlock
          kind="error"
          title="Couldn’t load your tasks"
          body="Check your connection and try again. Nothing was lost."
          actionLabel="Try again"
          onAction={() => setScreenState('default')}
        />
      );
    return table;
  };

  // This year: done and skipped this year, and what's snoozed, with a pro and due this month now
  const yearCard = (
    <Card className={['hc-c11-year', mobile && 'hc-c11-year--mobile'].filter(Boolean).join(' ')} padding="large" gap={1} aria-labelledby="hc-c11-year-title">
      <h2 id="hc-c11-year-title" className="hc-large-bold">
        This year
      </h2>
      <Explainer k="this-year" />
      <div className="hc-c11-year__tiles">
        <StatTile label="Done" value={String(stats.done)} meta={stats.done === 1 ? 'task' : 'tasks'} className="hc-c11-year__done" />
        <StatTile label="Skipped" value={String(stats.skipped)} meta={stats.skipped === 1 ? 'task' : 'tasks'} className="hc-c11-year__skipped" />
        <StatTile label="Snoozed" value={String(stats.snoozed)} meta={stats.snoozed === 1 ? 'task' : 'tasks'} className="hc-c11-year__snoozed" />
        <StatTile label="With a pro" value={String(stats.withPro)} meta={stats.withPro === 1 ? 'task' : 'tasks'} className="hc-c11-year__diy" />
        <StatTile label="Due this month" value={String(stats.dueThisMonth)} meta={stats.dueThisMonth === 1 ? 'task' : 'tasks'} className="hc-c11-year__due" />
      </div>
    </Card>
  );
  const addDialog = adding && (
    <AddTaskDialog
      fresh={fresh}
      onSaved={(_, title) => {
        setAdding(false);
        setAdded(title);
      }}
      onCancel={() => setAdding(false)}
    />
  );
  const buttons = (
    <>
      <Button variant="secondary" fullWidth={mobile} onClick={() => flow.go('C13', newProject)}>
        New project
      </Button>
      <Button fullWidth={mobile} onClick={() => setAdding(true)}>
        Add task
      </Button>
    </>
  );

  if (mobile) {
    return (
      <MobileShell header={{ title: 'Tasks', showBack: false }} tab="plan">
        {doneBanner}
        {addedBanner}
        <div className="hc-c11-mobile-actions">{buttons}</div>
        {yearCard}
        {sections()}
        {addDialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="plan">
      <div className="hc-web">
        <header className={['hc-c11-web__head', allView && 'hc-c11-web__head--end'].filter(Boolean).join(' ')}>
          {allView ? null : embeddedHere ? <h2 className="hc-h3">Tasks</h2> : <h1 className="hc-h2">Tasks</h1>}
          <div className="hc-c11-web__actions">{buttons}</div>
        </header>
        {doneBanner}
        {addedBanner}
        {yearCard}
        {!fresh && screenState === 'default' && (
          <Banner title="Bundle 2 HVAC tasks?">
            Coil cleaning and the next filter change are both due in December. I can ask one pro to do both.
            {/* Opens nothing yet: one project for both tasks comes with the Projects work */}
          </Banner>
        )}
        {screenState === 'default' ? sections() : <Card padding="large" gap={1}>{sections()}</Card>}
      </div>
      {addDialog}
    </WebShell>
  );
}
