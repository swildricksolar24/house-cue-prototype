import { screenPath } from '../../prototype/journeys';
import type { HomeSlot, HomeTimes, WeekSlot } from '../../prototype/availability';
import type { OwnerJob } from '../../prototype/ownerJobs';
import type { TenantJob } from './_tenant-jobs';
import { jobIconKind, type TaskIconKind } from './_task-icon';
import { MONTHS_SHORT } from '../../../components/DatePicker/DatePicker';
import { listJoin } from '../../format';
import { TODAY } from './_tasks';

/** "Plumbing and HVAC": every kind of work a request needs */
export const kindsText = (j: Pick<OwnerJob, 'kinds' | 'category'>) => (j.kinds?.length ? listJoin(j.kinds) : (j.category ?? ''));

/* ---- Exact times at home, and when quotes are due ---- */

const clock = (h: number, half: boolean) => `${Math.floor(h) % 12 || 12}${h % 1 ? ':30' : ''}${half ? (h >= 12 && h < 24 ? ' PM' : ' AM') : ''}`;
/** 13.5 → "1:30 PM" */
export const hourText = (h: number) => clock(h, true);
/** "9–11 AM", "10 AM–1 PM" */
export const hoursText = (from: number, to: number) => `${clock(from, from < 12 !== to < 12)}–${clock(to, true)}`;
const shortDate = (d: Date, comma = '') => `${d.toLocaleDateString('en-US', { weekday: 'short' })}${comma} ${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
/** "Fri Nov 21 (9–11 AM)" */
export const homeSlotText = (s: HomeSlot) => `${shortDate(new Date(`${s.day}T12:00`))} (${hoursText(s.from, s.to)})`;

/** Monday first, as days are numbered (1 = Monday) */
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** "Mon–Fri", "Mon and Fri", "Tue, Thu and Sat", "Every day" */
export function daysText(days: number[]) {
  const on = [...days].sort((a, b) => a - b);
  if (on.length === 7) return 'Every day';
  const run = on.length > 2 && on[on.length - 1] - on[0] === on.length - 1;
  return run ? `${DAY_NAMES[on[0] - 1]}–${DAY_NAMES[on[on.length - 1] - 1]}` : listJoin(on.map((n) => DAY_NAMES[n - 1]));
}
export const weekSlotText = (s: WeekSlot) => `${daysText(s.days)}, ${hoursText(s.from, s.to)}`;
/** When You're Home, a line each: "Mon and Fri, 9 AM–12 PM", "Fri Nov 21 (9–11 AM)", or that it follows your calendar */
export const homeTimesText = (t?: HomeTimes | null): string[] =>
  !t ? [] : t.mode === 'calendar' ? [`When your calendar is free, ${weekSlotText(t.hours)}`] : [...t.weekly.filter((s) => s.days.length).map(weekSlotText), ...t.dates.filter((s) => s.day).map(homeSlotText)];
/** A request's, whichever way it was saved */
export const requestHomeTimes = (j: OwnerJob) => (j.homeTimes ? homeTimesText(j.homeTimes) : j.home.map((h) => h.charAt(0).toUpperCase() + h.slice(1)));
/** The same times as Estimate visits (C49) asks for them: mornings, afternoons, evenings, weekends */
export function homeWords(t?: HomeTimes) {
  if (!t || t.mode === 'calendar') return [];
  const week = t.weekly.filter((s) => s.days.some((n) => n < 6));
  return [week.some((s) => s.from < 12) && 'mornings', week.some((s) => s.from < 17 && s.to > 12) && 'afternoons', week.some((s) => s.to > 17) && 'evenings', t.weekly.some((s) => s.days.some((n) => n > 5)) && 'weekends'].filter((x): x is string => !!x);
}

/** When the quotes are due, from Get Quotes Within (quoteWindow: 24 hours, 12, 48; or your own number). It's 9 AM today */
const QUOTES_DUE = ['Thu, Nov 19', 'tonight', 'Fri, Nov 20'];
export function quotesDueText(j: Pick<OwnerJob, 'quoteWindow' | 'quoteWithin'>) {
  if (!j.quoteWithin) return QUOTES_DUE[j.quoteWindow];
  const { n, unit } = j.quoteWithin;
  const due = new Date(new Date(`${TODAY}T09:00`).getTime() + n * { hours: 1, days: 24, weeks: 168 }[unit] * 3_600_000);
  return due.toDateString() === new Date(`${TODAY}T09:00`).toDateString() ? `today by ${hourText(due.getHours())}` : shortDate(due, ',');
}

/** The item's icon saved with the job, else one picked from the item's name or the title */
export const ownerJobIcon = (j: OwnerJob): TaskIconKind => (j.icon as TaskIconKind | undefined) ?? jobIconKind(j.item || j.title);

/**
 * Review change: where a saved homeowner job (prototype/ownerJobs.ts) opens, and how it's shown on My jobs, Home and
 * Plan. A draft opens the New job page filled in; a job finding pros opens Finding pros (C48); a booked one opens
 * Estimate visits (C49) with its pro. The job's pages share its search (where it's from + home times + job id).
 */
export const shortIso = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${MONTHS_SHORT[m - 1]} ${d}`;
};

/**
 * The job's search, starting from the list it's opened from (`via`), so the breadcrumb is the real path: a task's job
 * from My jobs is My jobs / <task> / New job …, from Home Home / <task> / …, from Plan Plan / <task> / …; a job from New
 * job is under Plan from Plan, else under My jobs.
 */
type JobVia = 'jobs' | 'home' | 'plan';
const ownerJobSearch = (j: OwnerJob, via: JobVia) =>
  `${j.task ? `task=${j.task}${via === 'plan' ? '' : `&from=${via}`}` : `from=${via === 'plan' ? 'plan' : 'jobs'}`}${j.home.length ? `&home=${j.home.join(',')}` : ''}&job=${j.id}`;

export function ownerJobHref(j: OwnerJob, via: JobVia) {
  if (j.stage === 'draft') return `${screenPath('C13')}?${ownerJobSearch(j, via)}`;
  // Review change (project page): once it's past its draft (finding pros or booked) it opens the project page, which has
  // the pros' quotes side by side, the visit, the work and the money (was Finding pros, C48, or Estimate visits, C49)
  // Review change (quotes and projects are separate): finding pros opens its quote page, booked its project page
  return `${screenPath('C18')}?job=${j.id}&from=${via}${j.task && via === 'plan' ? `&task=${j.task}` : ''}${j.stage === 'finding' ? '&via=quotes' : ''}`;
}

/** Its chip: a request saved but not sent says Draft everywhere, as on the Quotes list */
export const OWNER_STAGE_LABEL: Record<OwnerJob['stage'], string> = { draft: 'Draft', finding: 'Getting quotes', booked: 'Visit booked' };
export const OWNER_STAGE_TONE: Record<OwnerJob['stage'], 'neutral' | 'info'> = { draft: 'neutral', finding: 'info', booked: 'info' };

/** The job's second line: the visit once booked, else when it's needed by */
const ownerJobWhen = (j: OwnerJob) =>
  j.stage === 'booked' && j.added && !j.visit ? 'No visit set yet' : j.stage === 'booked' && j.visit ? j.visit : j.needBy ? `Finish by ${shortIso(j.needBy)}` : j.stage === 'draft' ? 'Draft saved' : 'Agent is reaching out';

/** A row for the Jobs lists (_tenant-jobs-list.tsx, homeowner only) */
export const ownerJobRow = (j: OwnerJob, via: JobVia): TenantJob => ({
  id: j.id,
  title: j.title,
  // Added with a vendor you'd picked, its visit not set yet
  status: j.added && !j.visit ? 'Visit not set' : OWNER_STAGE_LABEL[j.stage],
  tone: 'info',
  next: ownerJobWhen(j),
  kind: j.stage === 'booked' ? 'visit' : 'open',
  vendor: j.stage === 'booked' ? j.proName : undefined,
  href: ownerJobHref(j, via),
  icon: ownerJobIcon(j),
});
