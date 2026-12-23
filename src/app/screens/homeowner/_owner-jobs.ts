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
  // Review change (project page): once it's past its draft (finding pros or booked) it opens the project page, which has
  // the pros' quotes side by side, the visit, the work and the money (was Finding pros, C48, or Estimate visits, C49)
  // Review change (quotes and projects are separate): finding pros opens its quote page, booked its project page
  return `${screenPath('C18')}?job=${j.id}&from=${via}${j.task && via === 'plan' ? `&task=${j.task}` : ''}${j.stage === 'finding' ? '&via=quotes' : ''}`;
}

export const OWNER_STAGE_LABEL: Record<OwnerJob['stage'], string> = { draft: 'Quote draft', finding: 'Getting quotes', booked: 'Visit booked' };

/** The job's second line: the visit once booked, else when it's needed by */
const ownerJobWhen = (j: OwnerJob) =>
  j.stage === 'booked' && j.added && !j.visit ? 'No visit set yet' : j.stage === 'booked' && j.visit ? j.visit : j.needBy ? `Needed by ${shortIso(j.needBy)}` : j.stage === 'draft' ? 'Draft saved' : 'Agent is reaching out';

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
