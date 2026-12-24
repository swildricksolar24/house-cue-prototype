import { useSearchParams } from 'react-router-dom';
import type { TaskRowTagTone } from '../../../components/TaskRow/TaskRow';
import { useOwnerJobs } from '../../prototype/ownerJobs';
import { useNewUser } from '../../prototype/newUser';
import type { TaskIconKind } from './_task-icon';
import { savedItemTasks } from './_saved-tasks';
import { materialTasks, materialWhat } from './_material-tasks';
import { OWNER_STAGE_LABEL, ownerJobHref, ownerJobIcon, shortIso } from './_owner-jobs';

/**
 * Review change: the maintenance plan's tasks (moved here from C11 so the Tasks store, _tasks.ts, can build on them
 * without importing a screen). Not a screen.
 */
export type Month = 'November' | 'December' | 'January' | 'February' | 'March' | 'April';
/** Review change: the plan runs to April (was November and December); a month with nothing due isn't shown */
export const MONTHS: Month[] = ['November', 'December', 'January', 'February', 'March', 'April'];
/** Review change: the plan's year for each month (November and December are this year, the rest next year) */
export const yearOf = (m: Month) => (m === 'November' || m === 'December' ? 2026 : 2027);
export const MONTH_INDEX: Record<Month, number> = { November: 10, December: 11, January: 0, February: 1, March: 2, April: 3 };

export type PlanTask = {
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

export const sampleTasks: PlanTask[] = ([
  { id: 'dryer-vent', icon: 'dryer', title: 'Clean dryer vent', meta: 'Dryer · Overdue since Nov 1', tag: 'Overdue', tone: 'danger', month: 'November', day: 1, webOnly: true, opens: 'C12' },
  { id: 'hvac-filter', icon: 'hvac-filter', title: 'Replace HVAC filter', meta: 'AC / Heat Pump · Due Nov 28', tag: 'DIY', month: 'November', day: 28, opens: 'C12' },
  { id: 'gutters', icon: 'roof', title: 'Clean gutters', meta: 'Roof · Due Nov 28', tag: 'DIY', month: 'November', day: 28, opens: 'C12' },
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
  const allTasks = [...(newOwner ? [] : sampleTasks), ...savedTasks, ...roomTasks];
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
      const meta = `${j.item || 'New project'} · Finish by ${shortIso(j.needBy)}`;
      return [{ id: j.id, icon: ownerJobIcon(j), title: j.title, meta, tag: OWNER_STAGE_LABEL[j.stage], month, day: d, opens: 'C13', href: ownerJobHref(j, 'plan') }];
    });
  // Review change: every task shows on both phone and web (some were web only or phone only)
  const visible = [...withJobs.filter((t) => t.id !== doneId && !done.includes(t.id)), ...planJobs].sort(
    (a, b) => MONTHS.indexOf(a.month) - MONTHS.indexOf(b.month) || a.day - b.day,
  );
  return { doneId, jobs, done, newOwner, allTasks, savedTasks, roomTasks, visible };
}
