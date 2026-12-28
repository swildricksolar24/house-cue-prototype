import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../../../components/Icon/Icon';
import { TaskSuggestions } from './_task-suggestions';
import { TabTitle } from '../../shells/Explainer';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable, TableAddButton, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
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
import { CalendarView } from './_month-calendar';
import { glanceNav } from './_glance';
import { AddTaskDialog, TaskTile } from './_task-dialogs';
import { TaskFlyout } from './_task-flyout';
import { completeTask, dayLabel, dueSoonText, linkPlace, linkType, stepsProgress, typeLabel, PRIORITY_RANK, repeatLabel, shownDue, SOURCE_ICON, SOURCE_SHORT, toDate, TODAY, useTasks, type Task } from './_tasks';
import { PriorityMark } from './_task-fields';
import { dateRanges } from '../../dateRanges';
import { SummaryTiles } from '../../../components/SummaryTiles/SummaryTiles';
import { doneThisMonth, taskSummary, useSummaryPick } from './_list-summary';
import './C40-my-jobs.css';
import './C11-maintenance-calendar.css';

export { MONTHS, MONTH_INDEX, yearOf, usePlanTasks, type Month, type PlanTask } from './_plan-tasks';

type View = 'list' | 'calendar';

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
// Review change: not another task (linked tasks have their own line under the name)
const linkedTo = (t: Task) => t.project ?? t.links.find((l) => l.kind === 'Project' || l.kind === 'Quote' || l.kind === 'Service plan') ?? t.links.find((l) => l.kind !== 'Appliance' && l.kind !== 'Task');
const dueText = (t: Task) => {
  const d = shownDue(t);
  if (!d) return 'Someday';
  return t.snoozed ? `${dayLabel(d)} (snoozed)` : dayLabel(d);
};

function TasksScreen(_: ScreenProps) {
  // On a property's Tasks tab, a suggestion's Ask starts the project under that property (breadcrumb, Cancel back to the tab)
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
        if (v === 'calendar') (p.set('view', 'calendar'), p.delete('show'));
        else p.delete('view');
        return p;
      },
      { replace: true },
    );
  const { tasks, all, fresh } = useTasks();
  // Review change (summary boxes): what's overdue, due this week, waiting on someone and done this month, over the list;
  // picking one shows only those (subtasks too, each on its own row)
  const groups = taskSummary(tasks, all);
  const { picked, pick } = useSummaryPick(groups);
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
    // Review change: with what it really cost, when Mark Done asked
    const cost = params.get('cost');
    completeTask(fresh, doneTask, location.key, cost != null && cost !== '' && Number.isFinite(Number(cost)) ? Number(cost) : undefined);
  }, [doneTask, fresh, location.key, params]);

  const screenState = fresh && tasks.length === 0 && rawState === 'default' ? 'empty' : rawState;
  // Review change (subtasks): a task with subtasks still open isn't marked done (once it is, a repeating task's subtasks
  // are open again for the next time, so it's whether this visit recorded it that counts)
  const blocked = !!doneTask && doneTask.subtasksOpen > 0 && !doneTask.history.some((x) => x.stamp === location.key);
  const doneBanner = doneTask && blocked ? (
    <Banner tone="warning" title={`Not done yet: ${doneTask.title}`}>
      {doneTask.subtasksOpen === 1 ? 'Its subtask is' : `${doneTask.subtasksOpen} of its subtasks are`} still open. Finish {doneTask.subtasksOpen === 1 ? 'it' : 'them'} first, then mark it done.
    </Banner>
  ) : doneTask && (
    <Banner tone="success" title={`Marked done: ${doneTask.title}`}>
      {doneTask.ended
        ? 'Nice work. That was the last one: its repeat has ended.'
        : doneTask.repeat && doneTask.due
          ? `Nice work. The next one is due ${dayLabel(doneTask.due, true)}.`
          : 'Nice work. It’s off your list.'}
    </Banner>
  );
  const addedBanner = added && (
    <Banner tone="success" title={`Added: ${added}`}>
      It’s on your list. Open it to link it to a project, appliance or document.
    </Banner>
  );

  // Review change: a task opens in a flyout over the list (_task-flyout.tsx), its arrows going through the tasks shown;
  // Visit Full Page goes to its page. From a property's Tasks tab that stays under Property (from=property: taskOrigin)
  const carry = onProperty ? '&from=property' : '';
  const [flyId, setFlyId] = useState<string | null>(null);
  const [found, setFound] = useState<Task[]>([]);
  const open = (t: Task) => setFlyId(t.id);
  // Review change: under the status, how soon it's due ("3 days overdue", "In 12 days") when the status is about its date
  const pill = (t: Task) => {
    // Under Done This Month: the day it was done (a repeating one's own status is about its next date)
    if (picked?.key === 'done-month' && doneThisMonth(t)) return <StatusPill label={`Done ${dayLabel(doneThisMonth(t)!)}`} tone="success" />;
    // A subtask that's done still shows under its parent, as Done
    if (t.done) return <StatusPill label="Done" tone="success" />;
    const soon = dueSoonText(t);
    return (
      <span className="hc-c11-status">
        <StatusPill label={t.status} tone={t.tone} />
        {soon && <span className={`hc-small ${soon.late ? 'hc-c11-status__late' : 'hc-muted'}`}>{soon.text}</span>}
      </span>
    );
  };
  // Review change: how far through its steps a task is, once one's ticked: "2 of 5 steps"
  const stepsText = (t: Task) => {
    const p = stepsProgress(fresh, t.id);
    return p.done > 0 ? `${p.done} of ${p.total} steps` : '';
  };
  // Review change: the task's priority dot before its reference number (no Priority column: the table has to fit)
  const sub = (t: Task) => (
    <span className="hc-small hc-muted hc-c11-sub">
      <PriorityMark priority={t.priority} />
      {[t.ref, t.system || typeLabel(t.type), stepsText(t)].filter(Boolean).join(' · ')}
    </span>
  );
  // Review change: the tasks it's linked to, under its name: each opens that task (not the row's own); two at most, then
  // "+2 more" (which opens this one)
  const linkedTasks = (t: Task) => {
    const list = t.links.filter((l) => l.kind === 'Task');
    if (!list.length) return null;
    const stop = (e: React.SyntheticEvent) => e.stopPropagation();
    return (
      <span className="hc-small hc-c11-tasklinks" onClick={stop} onKeyDown={stop}>
        <Icon name="link" size={16} />
        <span className="hc-muted">Linked:</span>
        {list.slice(0, 2).map((l, i) => (
          <span key={l.id}>
            <button type="button" className="hc-c11-tasklink hc-focus-ring" title={l.detail} onClick={() => setFlyId(l.id)}>
              {l.ref} {l.title}
            </button>
            {i < Math.min(list.length, 2) - 1 && <span className="hc-muted">,</span>}
          </span>
        ))}
        {list.length > 2 && (
          <button type="button" className="hc-c11-tasklink hc-focus-ring" onClick={() => open(t)}>
            +{list.length - 2} more
          </button>
        )}
      </span>
    );
  };
  // Review change (subtasks): a task with subtasks shows how many are done and an arrow that opens them, indented under it
  // (each a row of its own, done ones too); subtasks aren't listed apart from their parent
  const [openParents, setOpenParents] = useState<string[]>([]);
  const kidsOf = (t: Task) => t.subtasks.map((k) => all.find((x) => x.id === k)).filter((x): x is Task => !!x);
  const isOpen = (t: Task) => openParents.includes(t.id);
  const toggleParent = (t: Task) => setOpenParents((list) => (list.includes(t.id) ? list.filter((x) => x !== t.id) : [...list, t.id]));
  const withKids = (list: Task[]) => [...new Set(list.flatMap((t) => (isOpen(t) ? [t, ...kidsOf(t)] : [t])))];
  const topLevel = tasks.filter((t) => !t.parent || !all.some((p) => p.id === t.parent));
  const subToggle = (t: Task) => {
    if (!t.subtasks.length) return null;
    const stop = (e: React.SyntheticEvent) => e.stopPropagation();
    const open = isOpen(t);
    const n = t.subtasks.length;
    return (
      <button
        type="button"
        className={`hc-c11-subtoggle hc-small hc-focus-ring${open ? ' is-open' : ''}`}
        aria-expanded={open}
        aria-label={`${open ? 'Hide' : 'Show'} ${n === 1 ? 'its subtask' : `its ${n} subtasks`}: ${n - t.subtasksOpen} of ${n} done`}
        onClick={(e) => {
          stop(e);
          toggleParent(t);
        }}
        onKeyDown={stop}
      >
        <Icon name="arrow-back" size={16} />
        <Icon name="checklist" size={16} />
        {n - t.subtasksOpen} of {n} subtasks
      </button>
    );
  };
  const subMark = (t: Task) =>
    t.parent ? (
      <span className="hc-c11-subof" aria-label="Subtask" title="Subtask">
        <Icon name="arrow-back" size={16} />
      </span>
    ) : null;
  const flyout = flyId && <TaskFlyout id={flyId} carry={carry} nav={glanceNav('task', flyId, withKids(found).map((t) => t.id), setFlyId)} onOpen={setFlyId} onPage={(id) => flow.go('C12', `?task=${id}${carry}`)} onClose={() => setFlyId(null)} />;
  const columns: DataTableColumn<Task>[] = [
    {
      key: 'task',
      label: 'Task',
      className: 'hc-c11-col--task',
      rowHeader: true,
      value: (t) => t.title,
      render: (t) => (
        <div className="hc-c40-job-cell">
          {subMark(t)}
          <TaskTile task={t} />
          <div className="hc-c40-job">
            <span>{t.title}</span>
            {sub(t)}
            {linkedTasks(t)}
            {subToggle(t)}
          </div>
        </div>
      ),
    },
    // Review change: Priority, not a column (its dot is in the Task cell) but in Filter and Sort, High → Normal → Low
    {
      key: 'priority',
      label: 'Priority',
      hidden: true,
      filter: true,
      value: (t) => t.priority,
      sortValue: (t) => PRIORITY_RANK[t.priority],
      render: (t) => <PriorityMark priority={t.priority} />,
    },
    { key: 'type', label: 'Type', className: 'hc-c11-col--type', filter: true, value: (t) => typeLabel(t.type), render: (t) => typeLabel(t.type) },
    // Review change: where it came from (HouseCue's maintenance plan, you, a pro, the agent, a project), as an icon with
    // its name on hover; filtered by it
    {
      key: 'from',
      label: 'From',
      className: 'hc-c11-col--from',
      filter: true,
      value: (t) => SOURCE_SHORT[t.source],
      render: (t) => (
        <span className="hc-c11-from" title={`From: ${t.source}`} aria-label={`From: ${t.source}`} role="img">
          <Icon name={SOURCE_ICON[t.source]} size={16} />
        </span>
      ),
    },
    {
      key: 'linked',
      label: 'Linked to',
      className: 'hc-c11-col--linked',
      filter: true,
      // Review change: what it is first (Project, Manual, Service Plan…), its number under it; filtered by what it is
      value: (t) => {
        const l = linkedTo(t);
        return l ? linkType(l) : t.links.some((x) => x.kind === 'Task') ? 'Task' : 'Nothing';
      },
      render: (t) => {
        const l = linkedTo(t);
        return l ? (
          <span className="hc-c11-linked" title={l.title}>
            <span>{linkType(l)}</span>
            {(l.ref || l.kind === 'Room') && <span className="hc-small hc-muted">{l.ref ?? l.title}</span>}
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
      // Review change: filtered by a range (Overdue, Next 7 days… Next year, Someday), one at a time; sorted by date
      filter: true,
      ranges: dateRanges<Task>((t) => (shownDue(t) ? toDate(shownDue(t)!) : null), toDate(TODAY), { overdue: (t) => t.status === 'Overdue', someday: true }),
      value: (t) => shownDue(t) ?? '',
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
      {withKids(shown).map((t) => {
        const l = linkedTo(t);
        return (
          <div key={t.id} className={`hc-c40-tenant-row hc-c40-tenant-row--link${t.parent ? ' hc-c11-subrow' : ''}`} onClick={() => open(t)} role="button" tabIndex={0}>
            {subMark(t)}
            <TaskTile task={t} />
            <div className="hc-c40-tenant-row__text">
              <p className="hc-medium-semibold">{t.title}</p>
              <p className="hc-small hc-muted hc-c11-sub">
                <PriorityMark priority={t.priority} />
                {dueText(t)} · {t.system || typeLabel(t.type)}
                {l ? ` · ${[linkType(l), l.ref].filter(Boolean).join(' ')}` : ''}
              </p>
              {linkedTasks(t)}
              {subToggle(t)}
            </div>
            {pill(t)}
          </div>
        );
      })}
    </div>
  );

  // Calendar view: one calendar (Day, Week, 2 Weeks, Month; _month-calendar.tsx) of the tasks found, opening on today's
  // month (was a card per month); Someday tasks aren't on it
  const calendars = (shown: Task[]) => {
    // Subtasks are on the calendar on their own days (open ones)
    const dated = shown.flatMap((t) => [t, ...kidsOf(t).filter((k) => !k.done)]).filter((t) => shownDue(t));
    const someday = shown.length - dated.length;
    return (
      <div className="hc-c11-cals">
        <Card className={['hc-c11-card--table', mobile && 'hc-c11-card--mobile'].filter(Boolean).join(' ')} padding="large" gap={1}>
          <CalendarView
            mobile={mobile}
            today={toDate(TODAY)}
            noun="task"
            entries={dated.map((t) => ({ id: t.id, title: t.title, date: toDate(shownDue(t)!), tone: t.status === 'Overdue' ? 'danger' : t.type === 'Reminder' || t.type === 'Follow-up' ? 'success' : undefined, hint: `${t.ref} · ${t.title} · ${t.priority} priority`, dot: <PriorityMark priority={t.priority} /> }))}
            onOpen={(id) => open(dated.find((t) => t.id === id)!)}
            renderPicked={(ids) => rowsList(dated.filter((t) => ids.includes(t.id)))}
          />
        </Card>
        {someday > 0 && <p className="hc-small hc-muted">{someday === 1 ? '1 task has' : `${someday} tasks have`} no due date (Someday). Turn Calendar off to see them.</p>}
      </div>
    );
  };
  const viewSwitch = (
    <Switch className="hc-c05-byroom hc-c11-viewswitch" label="Calendar" switchPosition="end" checked={view === 'calendar'} onCheckedChange={(on) => setView(on ? 'calendar' : 'list')} />
  );
  // Review change: like Appliances, the title and Add Task are the list's head, so they stick with the Calendar switch,
  // search, Filter and Sort while the tasks scroll (the suggestion box sits above, out of the way)
  const table = (head: ReactNode) => (
    <DataTable<Task>
      id="tasks-all"
      label="tasks"
      layout={view === 'list' && !mobile ? 'table' : 'list'}
      renderList={view === 'calendar' ? calendars : rowsList}
      rows={picked?.rows ?? topLevel}
      page={(found) => ({ rows: withKids(found) })}
      rowClassName={(t) => (t.parent ? 'hc-c11-subrow' : undefined)}
      rowKey={(t) => t.id}
      onRowClick={open}
      onShownChange={setFound}
      searchText={(t) => `${kidsOf(t).map((k) => `${k.ref} ${k.title}`).join(' ')} ${t.ref} ${t.system} ${typeLabel(t.type)} ${t.links.map((l) => `${linkType(l)} ${l.ref ?? ''} ${l.title} ${linkPlace(l) ?? ''} ${l.detail ?? ''}`).join(' ')} ${dueText(t)}`}
      wrapClassName="hc-c40-table-wrap"
      tableClassName="hc-c40-table hc-c40-table--tenant hc-c40-table--when-in-job hc-c11-plan-table"
      columns={columns}
      leading={viewSwitch}
      head={head}
      actions={addTask}
      compactTools
      sticky
      sortButton
    />
  );

  const sections = (head?: ReactNode): ReactNode => {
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
    return table(head);
  };

  // Review change: no This year summary (was Done, Skipped, Snoozed, With a pro, Due this month); suggestions (bundling,
  // service plans) in a box you can act on, ignore or page through (_task-suggestions.tsx)
  const suggestions = !fresh && screenState === 'default' && <TaskSuggestions project={newProject} />;
  const summary = screenState === 'default' && <SummaryTiles label="Task summary" tiles={groups} selected={picked?.key} onSelect={pick} />;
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
      {/* Review change: no New project here (a pro is hired from a task or a suggestion); Add Task in title case */}
      <Button fullWidth={mobile} onClick={() => setAdding(true)}>
        Add Task
      </Button>
    </>
  );

  // Review change: Add Task at the end of the search line (was by the title); no title on a property's Tasks or the
  // menu's (the highlighted menu item names it; kept for screen readers)
  const addTask = <TableAddButton label="Add Task" onClick={() => setAdding(true)} compact={mobile} />;
  const title = allView ? null : embeddedHere ? (
    <TabTitle>
      <h2 className="hc-visually-hidden">Tasks</h2>
    </TabTitle>
  ) : mobile ? null : (
    <h1 className="hc-h2">Tasks</h1>
  );
  const header = (
    <header className={['hc-c11-web__head', allView && 'hc-c11-web__head--end'].filter(Boolean).join(' ')}>
      {allView ? null : embeddedHere ? (
        <TabTitle>
          <h2 className="hc-h3">Tasks</h2>
        </TabTitle>
      ) : (
        <h1 className="hc-h2">Tasks</h1>
      )}
      <div className="hc-c11-web__actions">{buttons}</div>
    </header>
  );

  if (mobile) {
    return (
      <MobileShell header={{ title: 'Tasks', showBack: false }} tab="plan">
        {doneBanner}
        {addedBanner}
        {summary}
        {suggestions}
        {screenState === 'default' ? (
          sections(title)
        ) : (
          <>
            <div className="hc-c11-mobile-actions">{buttons}</div>
            {sections()}
          </>
        )}
        {addDialog}
        {flyout}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="plan">
      <div className="hc-web">
        {doneBanner}
        {addedBanner}
        {summary}
        {suggestions}
        {screenState === 'default' ? (
          sections(title)
        ) : (
          <>
            {header}
            <Card padding="large" gap={1}>
              {sections()}
            </Card>
          </>
        )}
      </div>
      {addDialog}
      {flyout}
    </WebShell>
  );
}
