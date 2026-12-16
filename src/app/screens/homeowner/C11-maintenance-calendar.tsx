import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { DataTable } from '../../../components/DataTable/DataTable';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { StatTile } from '../../../components/StatTile/StatTile';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import type { TaskRowTagTone } from '../../../components/TaskRow/TaskRow';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { Embedded, useEmbedded } from '../../shells/Embedded';
import { MobileShell } from '../../shells/MobileShell';
import { AllPropertiesPage } from './_all-properties';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { TaskIcon, type TaskIconKind } from './_task-icon';
import { markTaskDone, useOwnerJobs } from '../../prototype/ownerJobs';
import { useNewUser } from '../../prototype/newUser';
import { savedItemTasks } from './_saved-tasks';
import { materialTasks, materialWhat } from './_material-tasks';
import { OWNER_STAGE_LABEL, ownerJobHref, ownerJobIcon, shortIso } from './_owner-jobs';
import { Card } from '../../../components/Card/Card';
import { plural } from '../../format';
import './C40-my-jobs.css';
import './C11-maintenance-calendar.css';

type Month = 'November' | 'December' | 'January' | 'February' | 'March' | 'April';
/** Review change: the plan runs to April (was November and December); a month with nothing due isn't shown */
const MONTHS: Month[] = ['November', 'December', 'January', 'February', 'March', 'April'];
/** Review change: the plan's year for each month (November and December are this year, the rest next year) */
const yearOf = (m: Month) => (m === 'November' || m === 'December' ? 2026 : 2027);
const MONTH_INDEX: Record<Month, number> = { November: 10, December: 11, January: 0, February: 1, March: 2, April: 3 };
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
type View = 'list' | 'calendar';

type PlanTask = {
  id: string;
  title: string;
  meta: string;
  tag: string;
  tone?: TaskRowTagTone;
  month: Month;
  day: number;
  /** Shown on web only (Figma web frame adds the overdue dryer vent and coil cleaning) */
  webOnly?: boolean;
  mobileOnly?: boolean;
  /** Screen the row opens */
  opens: string;
  /** Review change: the task's own icon (its appliance) instead of the generic tasks icon */
  icon: TaskIconKind;
  /** Review change: a saved job (prototype/ownerJobs.ts) opens its own page instead of Task detail */
  href?: string;
};

const tasks: PlanTask[] = ([
  { id: 'dryer-vent', icon: 'dryer', title: 'Clean dryer vent', meta: 'Dryer · Overdue since Nov 1', tag: 'Overdue', tone: 'danger', month: 'November', day: 1, webOnly: true, opens: 'C12' },
  { id: 'hvac-filter', icon: 'hvac-filter', title: 'Replace HVAC filter', meta: 'AC / Heat Pump · Due Nov 28', tag: 'DIY', month: 'November', day: 28, opens: 'C12' },
  { id: 'pool-basket', icon: 'pool', title: 'Clean pool pump basket', meta: 'Pool Pump · Due Nov 30', tag: 'DIY', month: 'November', day: 30, opens: 'C12' },
  { id: 'gfci', icon: 'outlet', title: 'Test GFCI outlets', meta: 'Electrical · Due Nov 30', tag: 'Pro', month: 'November', day: 30, opens: 'C12' },
  { id: 'flush-wh', icon: 'water-heater', title: 'Flush water heater', meta: 'Water Heater · Due Dec 3', tag: 'Pro', month: 'December', day: 3, opens: 'C12' },
  { id: 'coils', icon: 'ac-unit', title: 'Clean AC condenser coils', meta: 'AC / Heat Pump · Due Dec 10', tag: 'Pro', month: 'December', day: 10, webOnly: true, opens: 'C12' },
  { id: 'roof-check', icon: 'roof', title: 'Roof line photo check-up', meta: 'Roof · Due Dec 12', tag: 'Check-up', tone: 'success', month: 'December', day: 12, mobileOnly: true, opens: 'C61' },
  // Review change: every item's task from Systems and appliances (data/sample.ts homeItems), so the plan lists them all
  { id: 'smoke-test', icon: 'smoke-alarm', title: 'Test smoke alarms', meta: 'Smoke Alarms · Due Dec 1', tag: 'DIY', month: 'December', day: 1, opens: 'C12' },
  { id: 'fan-direction', icon: 'fan', title: 'Switch fans to winter direction', meta: 'Ceiling Fans · Due Dec 1', tag: 'DIY', month: 'December', day: 1, opens: 'C12' },
  { id: 'irrigation-winter', icon: 'sprinkler', title: 'Set winter watering schedule', meta: 'Irrigation · Due Dec 1', tag: 'DIY', month: 'December', day: 1, opens: 'C12' },
  { id: 'softener-salt', icon: 'faucet', title: 'Add softener salt', meta: 'Water Softener · Due Dec 10', tag: 'DIY', month: 'December', day: 10, opens: 'C12' },
  { id: 'washer-filter', icon: 'dryer', title: 'Clean washer drain filter', meta: 'Washer · Due Jan 12', tag: 'DIY', month: 'January', day: 12, opens: 'C12' },
  { id: 'dishwasher-filter', icon: 'dishwasher', title: 'Clean dishwasher filter', meta: 'Dishwasher · Due Jan 20', tag: 'DIY', month: 'January', day: 20, opens: 'C12' },
  { id: 'fridge-filter', icon: 'fridge', title: 'Replace fridge water filter', meta: 'Refrigerator · Due Feb 3', tag: 'DIY', month: 'February', day: 3, opens: 'C12' },
  { id: 'garage-rollers', icon: 'garage', title: 'Lubricate garage door rollers', meta: 'Garage Door Opener · Due Apr 22', tag: 'DIY', month: 'April', day: 22, opens: 'C12' },
] as PlanTask[]).sort((a, b) => MONTHS.indexOf(a.month) - MONTHS.indexOf(b.month) || a.day - b.day);

// Review change: a List / Calendar toggle above the months (the List / Month chips were removed earlier); List is the
// month cards with their jobs, Calendar shows each month as a calendar with the jobs on their days. ?view=calendar

/** C11 Maintenance calendar (Plan tab) — Figma mobile 216:14971, web 216:16496 (J1 Home record step 1). States 110:4451… on B2. */
/**
 * Review change: Plan is shown for all properties (the menu's Plan: one section per property, _all-properties.tsx) and
 * as each property's Plan tab (C95 ?tab=plan); both show this screen embedded.
 */
export default function MaintenanceCalendar(props: ScreenProps) {
  const embedded = useEmbedded();
  if (embedded) return <PlanScreen {...props} />;
  return (
    <AllPropertiesPage
      kind="plan"
      body={
        <Embedded>
          <PlanScreen {...props} />
        </Embedded>
      }
    />
  );
}

/**
 * Review change: the Plan's tasks: the care plan, the saved items' and rooms' upkeep and the jobs from New project, less
 * what's marked done, by month. Shared by Plan and by a property's Plan tab count, so the two always match.
 */
export function usePlanTasks() {
  const [params] = useSearchParams();
  const doneId = params.get('done');
  // Review change: a task marked done stays off Plan for the visit (prototype/ownerJobs.ts), not only while ?done= is in
  // the address
  const { jobs, done } = useOwnerJobs();
  // Review change: the new homeowner (prototype/newUser.ts) has no care plan until they add systems: Plan shows its empty
  // state (unless they've started a job)
  const newOwner = useNewUser() === 'homeowner';
  // Review change: the care tasks of the items saved on Add an item (_saved-tasks.ts), in the month they're due. The new
  // homeowner has only theirs (and their jobs), none of the sample plan's tasks.
  const savedTasks = savedItemTasks(newOwner)
    .map((s): PlanTask => ({
      id: s.id,
      icon: s.item.icon,
      title: s.detail.title,
      meta: `${s.item.name} · Due ${s.detail.due.split(' · ')[0]}`,
      tag: s.detail.kind,
      tone: s.detail.kind === 'Check-up' ? 'success' : undefined,
      month: s.month as Month,
      day: s.day,
      opens: 'C12',
    }))
    .filter((t) => MONTHS.includes(t.month));
  // Review change: the rooms' material upkeep (_material-tasks.ts: sealing grout, recaulking the tub, refinishing
  // floors…), worked out from each room's Materials tab, in the month it's due; past due shows in November as Overdue
  const roomTasks = materialTasks(newOwner).map(
    (m): PlanTask => ({
      id: m.id,
      icon: m.icon,
      title: m.detail.title,
      meta: `${materialWhat(m)} · ${m.detail.due.split(' · ')[0].replace(/^(?!Overdue)/, 'Due ')}`,
      tag: m.overdue ? 'Overdue' : m.detail.kind,
      tone: m.overdue ? 'danger' : undefined,
      month: m.month as Month,
      day: m.day,
      opens: 'C12',
    }),
  );
  const allTasks = [...(newOwner ? [] : tasks), ...savedTasks, ...roomTasks];
  // Review change: a task with a saved job (Hire a pro → New job) shows the job's status (Draft, Finding pros, Visit
  // booked) and opens the job; a job from Plan's New job is listed in the month it's needed by
  const withJobs = allTasks.map((t): PlanTask => {
    const j = jobs.find((x) => x.task === t.id);
    return j ? { ...t, tag: OWNER_STAGE_LABEL[j.stage], tone: undefined, href: ownerJobHref(j, 'plan') } : t;
  });
  const planJobs = jobs
    .filter((j) => !j.task && j.base === 'from=plan' && j.needBy)
    .flatMap((j): PlanTask[] => {
      const [y, m, d] = j.needBy.split('-').map(Number);
      const month = MONTHS.find((x) => MONTH_INDEX[x] === m - 1 && yearOf(x) === y);
      if (!month) return [];
      const meta = `${j.item || 'New project'} · Needed by ${shortIso(j.needBy)}`;
      return [{ id: j.id, icon: ownerJobIcon(j), title: j.title, meta, tag: OWNER_STAGE_LABEL[j.stage], month, day: d, opens: 'C13', href: ownerJobHref(j, 'plan') }];
    });
  // Review change: every task shows on both phone and web (some were web only or phone only)
  const visible = [...withJobs.filter((t) => t.id !== doneId && !done.includes(t.id)), ...planJobs].sort(
    (a, b) => MONTHS.indexOf(a.month) - MONTHS.indexOf(b.month) || a.day - b.day,
  );
  return { doneId, jobs, done, newOwner, allTasks, savedTasks, roomTasks, visible };
}

function PlanScreen(_: ScreenProps) {
  // Review change: on a property's Plan tab, New project starts under that property (breadcrumb, Cancel back to the tab)
  const onProperty = useSearchParams()[0].get('tab') === 'plan';
  const newProject = onProperty ? '?from=plan&prop=plan' : '?from=plan';
  const embeddedHere = useEmbedded();
  // On Plan for all properties the page already says Plan, so a property's section shows only the buttons
  const allView = embeddedHere && !onProperty;
  const { device, screenState: rawState, setScreenState } = usePrototype();
  const flow = useFlow();
  // Review change: completing a task (C12 Mark done) comes back here with ?done=<task id>: a confirmation on top, and
  // the task is off the list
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
  // Phone calendar: the day tapped, as "<Month>-<day>"; its jobs show under that month's calendar
  const [picked, setPicked] = useState<string | null>(null);
  const navigate = useNavigate();
  // Review change: the list itself comes from usePlanTasks (below), which a property's Plan tab count uses too
  const { doneId, jobs, done, newOwner, allTasks, savedTasks, roomTasks, visible } = usePlanTasks();
  // Review change: This year counts the task list itself, for every homeowner: Done is the list's tasks marked done,
  // Due this month is November's tasks still on the list (was a fixed 12 done / 1 skipped / 4 due for the current
  // homeowner). Nothing on the list can be skipped yet, so Skipped is 0.
  const doneCount = allTasks.filter((t) => t.id === doneId || done.includes(t.id)).length;
  const doneTask = allTasks.find((t) => t.id === doneId);
  const fresh = newOwner && jobs.length === 0 && savedTasks.length === 0 && roomTasks.length === 0;
  const screenState = fresh && rawState === 'default' ? 'empty' : rawState;
  useEffect(() => {
    if (doneId) markTaskDone(doneId);
  }, [doneId]);
  const months = MONTHS.filter((m) => visible.some((t) => t.month === m));
  const dueNow = visible.filter((t) => t.month === 'November').length;
  const diyCount = visible.filter((t) => t.tag === 'DIY').length;
  const doneBanner = doneTask && (
    <Banner tone="success" title={`Marked done: ${doneTask.title}`}>
      Nice work. It’s off your list, and the next one is scheduled in your plan.
    </Banner>
  );

  // Review change: every task opens Task detail (C12) about that task (?task=<id>); the roof check-up starts from there
  const open = (t: PlanTask) => (t.href ? navigate(t.href) : flow.go('C12', `?task=${t.id}`));

  // Review change: the planned jobs use the Jobs / Home row format (_tenant-jobs-list.tsx): the job's icon in a tile on
  // the left, the due date under the job's name, then the system and a status pill. Web: a Job · System · Status table
  // per month, edge to edge across the card; phone: the Jobs rows (due date · system under the name, pill on the right).
  const split = (t: PlanTask) => {
    const [system, when] = t.meta.split(' · ');
    return { system, when };
  };
  const icon = (t: PlanTask) => (
    <span className="hc-c40-job-icon" aria-hidden>
      <TaskIcon kind={t.icon} />
    </span>
  );
  const pill = (t: PlanTask) => <StatusPill label={t.tag} tone={t.tone ?? 'info'} />;
  // Review change: each month's projects through the shared DataTable: search, sort by any column, filter (System,
  // Status) and drag columns into another order; on the phone the same rows as a list, with search, filter and Sort by
  const rows = (month: PlanTask['month']) => {
    const list = visible.filter((t) => t.month === month);
    return (
      <DataTable<PlanTask>
        id={`plan-${month.toLowerCase()}`}
        label="projects"
        layout={device === 'mobile' ? 'list' : 'table'}
        rows={list}
        rowKey={(t) => t.id}
        onRowClick={open}
        searchText={(t) => split(t).when}
        wrapClassName="hc-c40-table-wrap hc-c40-table-wrap--flush"
        tableClassName="hc-c40-table hc-c40-table--tenant hc-c40-table--when-in-job hc-c11-plan-table"
        columns={[
          {
            key: 'project',
            label: 'Project',
            className: 'hc-c11-col--project',
            rowHeader: true,
            value: (t) => t.title,
            render: (t) => (
              <div className="hc-c40-job-cell">
                {icon(t)}
                <div className="hc-c40-job">
                  <span>{t.title}</span>
                  <span className="hc-small hc-muted">{split(t).when}</span>
                </div>
              </div>
            ),
          },
          { key: 'system', label: 'System', className: 'hc-c11-col--system', filter: true, value: (t) => split(t).system, render: (t) => split(t).system },
          { key: 'status', label: 'Status', filter: true, value: (t) => t.tag, render: pill },
        ]}
        renderList={(shown) => (
          <div className="hc-c40-tenant-list">
            {shown.map((t) => (
              <div key={t.id} className="hc-c40-tenant-row hc-c40-tenant-row--link" onClick={() => open(t)} role="button" tabIndex={0}>
                {icon(t)}
                <div className="hc-c40-tenant-row__text">
                  <p className="hc-medium-semibold">{t.title}</p>
                  <p className="hc-small hc-muted">
                    {split(t).when} · {split(t).system}
                  </p>
                </div>
                {pill(t)}
              </div>
            ))}
          </div>
        )}
      />
    );
  };

  const toggle = (
    <div className="hc-c11-segmented" role="group" aria-label="View">
      {(['list', 'calendar'] as View[]).map((v) => (
        <button
          key={v}
          type="button"
          className={['hc-c11-segment', view === v && 'hc-c11-segment--selected'].filter(Boolean).join(' ')}
          aria-pressed={view === v}
          onClick={() => setView(v)}
        >
          {v === 'list' ? 'List' : 'Calendar'}
        </button>
      ))}
    </div>
  );

  // Review change: Calendar view. Web: a full month grid with each job as a chip on its day (red overdue, green
  // check-up); the chip opens the job. Phone: a compact month with the job days highlighted (a dot per job); tapping a
  // day lists its jobs under the calendar. Today is ringed, days before today are muted.
  const now = new Date();
  const calendar = (month: Month) => {
    const year = yearOf(month);
    const mi = MONTH_INDEX[month];
    const lead = new Date(year, mi, 1).getDay();
    const days = new Date(year, mi + 1, 0).getDate();
    const list = visible.filter((t) => t.month === month);
    const on = (day: number) => list.filter((t) => t.day === day);
    const isToday = (day: number) => now.getFullYear() === year && now.getMonth() === mi && now.getDate() === day;
    const isPast = (day: number) => new Date(year, mi, day) < new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayClass = (day: number, extra: string | false) =>
      ['hc-c11-cal__day', isToday(day) && 'is-today', isPast(day) && 'is-past', extra].filter(Boolean).join(' ');
    const head = DOW.map((d) => (
      <span key={d} className="hc-c11-cal__dow" aria-hidden>
        {device === 'mobile' ? d[0] : d}
      </span>
    ));
    const pads = Array.from({ length: lead }, (_, i) => <span key={`pad-${i}`} className="hc-c11-cal__pad" aria-hidden />);
    if (device === 'mobile') {
      const pickedDay = picked?.startsWith(`${month}-`) ? Number(picked.split('-')[1]) : null;
      const dayJobs = pickedDay ? on(pickedDay) : [];
      return (
        <>
          <div className="hc-c11-cal hc-c11-cal--compact" aria-label={`${month} ${year} calendar`}>
            {head}
            {pads}
            {Array.from({ length: days }, (_, i) => {
              const day = i + 1;
              const jobs = on(day);
              if (!jobs.length)
                return (
                  <span key={day} className={dayClass(day, false)}>
                    {day}
                  </span>
                );
              return (
                <button
                  key={day}
                  type="button"
                  className={dayClass(
                    day,
                    ['hc-c11-cal__day--jobs', jobs.some((t) => t.tone === 'danger') && 'hc-c11-cal__day--overdue', pickedDay === day && 'is-picked']
                      .filter(Boolean)
                      .join(' '),
                  )}
                  aria-pressed={pickedDay === day}
                  aria-label={`${month} ${day}: ${plural(jobs.length, 'project')}`}
                  onClick={() => setPicked(pickedDay === day ? null : `${month}-${day}`)}
                >
                  {day}
                  <span className="hc-c11-cal__dots" aria-hidden>
                    {jobs.slice(0, 3).map((t) => (
                      <span key={t.id} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          {pickedDay ? (
            <div className="hc-c40-tenant-list hc-c11-cal__picked">
              {dayJobs.map((t) => (
                <div key={t.id} className="hc-c40-tenant-row hc-c40-tenant-row--link" onClick={() => open(t)} role="button" tabIndex={0}>
                  {icon(t)}
                  <div className="hc-c40-tenant-row__text">
                    <p className="hc-medium-semibold">{t.title}</p>
                    <p className="hc-small hc-muted">
                      {split(t).when} · {split(t).system}
                    </p>
                  </div>
                  {pill(t)}
                </div>
              ))}
            </div>
          ) : (
            <p className="hc-small hc-muted hc-c11-cal__hint">Tap a highlighted day to see what’s due.</p>
          )}
        </>
      );
    }
    return (
      <div className="hc-c11-cal" aria-label={`${month} ${year} calendar`}>
        {head}
        {pads}
        {Array.from({ length: days }, (_, i) => {
          const day = i + 1;
          return (
            <div key={day} className={dayClass(day, false)}>
              <span className="hc-c11-cal__num">{day}</span>
              {on(day).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={['hc-c11-cal__job', t.tone && `hc-c11-cal__job--${t.tone}`].filter(Boolean).join(' ')}
                  title={`${t.title} · ${split(t).system}`}
                  onClick={() => open(t)}
                >
                  {t.title}
                </button>
              ))}
            </div>
          );
        })}
        {/* Blank days after the month, so the last week's row is closed */}
        {Array.from({ length: (7 - ((lead + days) % 7)) % 7 }, (_, i) => (
          <span key={`end-${i}`} className="hc-c11-cal__pad" aria-hidden />
        ))}
      </div>
    );
  };

  /** First month's list, replaced by the Empty / Loading / Error frame; later sections are hidden in those frames */
  const sections = (): ReactNode => {
    if (screenState === 'loading') {
      return (
        <>
          <h2 className="hc-large-bold">November</h2>
          <SkeletonCard label="Loading tasks" />
          <SkeletonCard label="Loading tasks" />
          <SkeletonCard label="Loading tasks" />
        </>
      );
    }
    if (screenState === 'empty' || screenState === 'error') {
      return (
        <>
          <h2 className="hc-large-bold">November</h2>
          {screenState === 'empty' ? (
            <StateBlock
              title="No tasks scheduled"
              body="Add systems and appliances to get a care plan."
              actionLabel="Add a system"
              onAction={() => flow.go('C95', '?tab=appliances&add=1')}
            />
          ) : (
            <StateBlock
              kind="error"
              title="Couldn’t load your care plan"
              body="Check your connection and try again. Nothing was lost."
              actionLabel="Try again"
              onAction={() => setScreenState('default')}
            />
          )}
        </>
      );
    }
    // Review change: each month is its own card (on web they shared one card; on mobile they had no card).
    // Review change: the months are grouped by year, with the year and a line above each year's first month
    return months.map((m, i) => (
      <Fragment key={m}>
        {(i === 0 || yearOf(months[i - 1]) !== yearOf(m)) && (
          <h2 className={['hc-c11-yearbreak hc-medium-semibold', i === 0 && 'hc-c11-yearbreak--first'].filter(Boolean).join(' ')}>{yearOf(m)}</h2>
        )}
        <Card className={['hc-c11-card--table', device === 'mobile' && 'hc-c11-card--mobile'].filter(Boolean).join(' ')} aria-label={`${m} ${yearOf(m)}`} padding="large" gap={1}>
          <h3 className="hc-large-bold">{m}</h3>
          {view === 'calendar' ? calendar(m) : rows(m)}
        </Card>
      </Fragment>
    ));
  };

  // Review change: "This year" sits at the top as three stat tiles across the column, in its own card
  // Review change: the This year card shows on the phone too (under Savings center), not only on web
  const yearCard = (
    <Card className={['hc-c11-year', device === 'mobile' && 'hc-c11-year--mobile'].filter(Boolean).join(' ')} padding="large" gap={1} aria-labelledby="hc-c11-year-title">
      <h2 id="hc-c11-year-title" className="hc-large-bold">
        This year
      </h2>
      <div className="hc-c11-year__tiles">
        {/* Review change: Done on a green background */}
        {/* Review change: the tasks on the list marked done */}
        <StatTile label="Done" value={String(doneCount)} meta={doneCount === 1 ? 'task' : 'tasks'} className="hc-c11-year__done" />
        {/* Review change: Skipped on a yellow background */}
        <StatTile label="Skipped" value="0" meta="tasks" className="hc-c11-year__skipped" />
        {/* Review change: the DIY tasks still on the list, on a blue background */}
        <StatTile label="DIY" value={String(diyCount)} meta={diyCount === 1 ? 'task' : 'tasks'} className="hc-c11-year__diy" />
        {/* Review change: Due this month sits at the right end, on a red background */}
        {/* Review change: November's tasks still on the list */}
        <StatTile label="Due this month" value={String(dueNow)} meta={dueNow === 1 ? 'task' : 'tasks'} className="hc-c11-year__due" />
      </div>
    </Card>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Plan', showBack: false }} tab="plan">
        {doneBanner}
        {/* Review change: New job at the top, full width (as on web, it opens the New job page under Plan) */}
        <Button fullWidth onClick={() => flow.go('C13', newProject)}>
          New project
        </Button>
        {/* Review change: Savings center (C27: rebates, service plans) opens from Plan; it had no way in before */}
        <Button fullWidth variant="secondary" onClick={() => flow.go('C27')}>
          Savings center
        </Button>
        <Button fullWidth variant="secondary" onClick={() => flow.go('C71')}>
          Coming Replacements
        </Button>
        {yearCard}
        {/* Review change: the List / Calendar toggle is its own card on the phone too */}
        {screenState === 'default' && <Card className="hc-c11-viewcard" as="div" padding="large" gap={1}>{toggle}</Card>}
        {sections()}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="plan">
      <div className="hc-web">
        <header className={['hc-c11-web__head', allView && 'hc-c11-web__head--end'].filter(Boolean).join(' ')}>
          {allView ? null : embeddedHere ? <h2 className="hc-h3">Plan</h2> : <h1 className="hc-h2">Plan</h1>}
          {/* Review change: New job at the right of the title, like My jobs; opens the New job page under Plan */}
          {/* Review change: Savings center (C27: rebates, service plans) beside New job; it had no way in before */}
          <div className="hc-c11-web__actions">
            {/* Review change: Coming Replacements (C71, was Replacement Budget under Records): what's due for replacement and
                roughly what it'll cost */}
            <Button variant="secondary" onClick={() => flow.go('C71')}>
              Coming Replacements
            </Button>
            <Button variant="secondary" onClick={() => flow.go('C27')}>
              Savings center
            </Button>
            <Button onClick={() => flow.go('C13', newProject)}>New project</Button>
          </div>
        </header>
        {doneBanner}
        {yearCard}
        {/* Review change: the List / Calendar toggle is its own card, under the This year card */}
        {screenState === 'default' && <Card className="hc-c11-viewcard" as="div" padding="large" gap={1}>{toggle}</Card>}
        <div className="hc-web__cols">
          {/* Review change: no card around the months; each month is its own card */}
          <div className="hc-c11-web__main">
            {screenState === 'default' ? sections() : <Card padding="large" gap={1}>{sections()}</Card>}
          </div>
          {/* Review change: no bundle suggestion for the new homeowner (nothing is due) */}
          {!newOwner && (
            <aside className="hc-c11-web__side">
              <Banner title="Bundle 2 HVAC tasks?">
                Coil cleaning and the next filter change are both due in December. I can ask one pro to do both.
              </Banner>
            </aside>
          )}
        </div>
      </div>
    </WebShell>
  );
}
