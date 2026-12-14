import { screenPath } from '../../prototype/journeys';
import type { OwnerJob } from '../../prototype/ownerJobs';
import type { TenantJob } from './_tenant-jobs';
import { jobIconKind, type TaskIconKind } from './_task-icon';
import { MONTHS_SHORT } from '../../../components/DatePicker/DatePicker';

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
  // Review change: a job booked at checkout (the repair, not an estimate visit) opens the job tracker
  if (j.stage === 'booked' && j.tracker) return `${screenPath('C18')}?job=${j.id}&from=${via}`;
  if (j.stage === 'booked') return `${screenPath('C49')}?${ownerJobSearch(j, via)}&pro=${j.proId}`;
  return `${screenPath('C48')}?${ownerJobSearch(j, via)}`;
}

export const OWNER_STAGE_LABEL: Record<OwnerJob['stage'], string> = { draft: 'Draft', finding: 'Finding pros', booked: 'Visit booked' };

/** The job's second line: the visit once booked, else when it's needed by */
const ownerJobWhen = (j: OwnerJob) =>
  j.stage === 'booked' && j.visit ? j.visit : j.needBy ? `Needed by ${shortIso(j.needBy)}` : j.stage === 'draft' ? 'Draft saved' : 'Agent is reaching out';

/** A row for the Jobs lists (_tenant-jobs-list.tsx, homeowner only) */
export const ownerJobRow = (j: OwnerJob, via: JobVia): TenantJob => ({
  id: j.id,
  title: j.title,
  status: OWNER_STAGE_LABEL[j.stage],
  tone: 'info',
  next: ownerJobWhen(j),
  kind: j.stage === 'booked' ? 'visit' : 'open',
  vendor: j.stage === 'booked' ? j.proName : undefined,
  href: ownerJobHref(j, via),
  icon: ownerJobIcon(j),
});
