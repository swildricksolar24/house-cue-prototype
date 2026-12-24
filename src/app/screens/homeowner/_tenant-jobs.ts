import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import type { TaskIconKind } from './_task-icon';
import { portfolioProperties, type PropertyTenant } from '../../data/sample';
import { getAddedProperties, saveTenant, tenantsOf } from '../../prototype/portfolio';
import { getNewTenantRecord, saveNewTenantRecord, type TenantInvite } from '../../prototype/tenantInvite';
import { getTenantRequests, REQUEST_BOOKING, type TenantRequest } from '../../prototype/tenantRequests';
import { getRepairAnswer } from '../../prototype/tenantConfirmations';
import { jobPlace, OTHER_JOBS, portfolioJobs, type Stage } from './_jobs';

/**
 * Review change: what a tenant sees of the landlord's jobs on their unit (tenant Home, C84). The same jobs as the
 * landlord's Jobs page and property pages, filtered to the tenant's rental (their unit, plus building-wide upkeep),
 * with a tenant's wording for each status. Status only: no costs, quotes or invoices (#189).
 */
export type TenantJob = {
  id: string;
  title: string;
  status: string;
  tone: StatusTone;
  next: string;
  kind: 'open' | 'visit' | 'closed';
  /** Review change: the pro on the job, when one is booked (Jobs page Vendor column) */
  vendor?: string;
  /** Review change: the date on its own (Jobs page When column); defaults to `next` */
  when?: string;
  /** Review change: the landlord's stage, for the job details page's status steps */
  stage?: Stage;
  /** Review change: the tenant's answer at "Confirm it's fixed" (tenantConfirmations.ts) and their note */
  answer?: 'fixed' | 'problem';
  answerNote?: string;
  /**
   * Review change: a homeowner's own DIY job (OWNER_DIY_JOBS, homeowner only). `task` is the Plan task page it opens
   * (C12 ?task=); a finished one has what was done, where, and what it cost.
   */
  diy?: { task?: string; due: string; room?: string; category?: string; cost?: string; work?: string };
  /** Review change: a homeowner's saved job (_owner-jobs.ts) opens this page instead of the job details page */
  href?: string;
  /** Review change: the job's own icon (saved homeowner jobs: the item's icon); else it's picked from the title */
  icon?: TaskIconKind;
  /** Review change: when a past job ended (ISO date), so Past jobs list newest first; else it's read from `when` / `next` */
  ended?: string;
  /** Review change: what the homeowner paid for a past job ("$140 · Jun 28, 2025 · Visa ending 4242"), its Cost card */
  paid?: string;
};

/**
 * Review change: the tenant Jobs page's three groups and their colours. A job's status pill takes its group's colour, so
 * it matches the Upcoming / Active / Past labels: Upcoming = visits booked or due (blue), Active = requests being handled
 * (green), Past = closed (grey).
 */
export type TenantGroup = 'upcoming' | 'active' | 'past';
export const TENANT_GROUPS: { key: TenantGroup; label: string; tone: StatusTone }[] = [
  { key: 'upcoming', label: 'Upcoming', tone: 'info' },
  { key: 'active', label: 'Active', tone: 'success' },
  { key: 'past', label: 'Past', tone: 'neutral' },
];
export const tenantGroup = (j: TenantJob): TenantGroup => (j.kind === 'visit' ? 'upcoming' : j.kind === 'open' ? 'active' : 'past');
export const groupTone = (j: TenantJob): StatusTone => TENANT_GROUPS.find((g) => g.key === tenantGroup(j))!.tone;

/** Prior maintenance the sample tenant (Clara, Unit A) can see; a tenant who just joined sees only their closed jobs */
const SAMPLE_HISTORY: TenantJob[] = [
  { id: 'history-water-heater', title: 'Water heater flushed', status: 'Done', tone: 'success', next: 'Done Jun 2026', vendor: 'Copperwick Pipe Co.', kind: 'closed', stage: 'done' },
  { id: 'history-hvac-filter', title: 'HVAC filter replaced', status: 'Done', tone: 'success', next: 'Done Apr 2026', vendor: 'Bluequail Air Service', kind: 'closed', stage: 'done' },
];

/** Review change: a request the tenant sent with Report an issue, as a job: "With your landlord" until it's booked */
const requestJob = (r: TenantRequest): TenantJob =>
  r.stage === 'booked'
    ? { id: r.id, title: r.title, status: 'Visit booked', tone: 'info', next: REQUEST_BOOKING.visit, kind: 'visit', vendor: REQUEST_BOOKING.pro, stage: 'scheduled' }
    : { id: r.id, title: r.title, status: 'With your landlord', tone: 'warning', next: 'Reported just now', kind: 'open', stage: 'approval' };
/**
 * Review change: a homeowner has no landlord. Their Home and Jobs reuse this list, so the statuses that name the landlord
 * are reworded for them: a request waiting for approval is waiting on the homeowner ("Needs your OK"), and a request
 * nobody is paying for is "Declined" (was "Not covered"). Upkeep with no pro is theirs to do: DIY, like their own.
 */
export const ownerWording = (j: TenantJob): TenantJob =>
  (j.stage === 'planned' || j.stage === 'overdue') && !j.vendor
    ? { ...j, status: j.stage === 'overdue' ? 'Overdue' : 'DIY', tone: j.stage === 'overdue' ? 'warning' : 'info', vendor: 'You', diy: { due: j.next.replace(/^(Due|Was due) /, '') } }
    : j.stage === 'approval' ? { ...j, status: 'Needs your OK' } : j.stage === 'declined' ? { ...j, status: 'Declined' } : j;
/**
 * Review change: DIY jobs on the homeowner's My jobs and Home (the tenant's lists never show them): two coming up (the
 * Plan's DIY tasks, opening their task page) and two the homeowner already did. Vendor reads "You".
 */
export const OWNER_DIY_JOBS: TenantJob[] = [
  { id: 'diy-hvac-filter', title: 'Replace HVAC filter', status: 'DIY', tone: 'info', next: 'Due Nov 28', kind: 'visit', vendor: 'You', stage: 'planned', diy: { task: 'hvac-filter', due: 'Nov 28' } },
  { id: 'diy-pool-basket', title: 'Clean pool pump basket', status: 'DIY', tone: 'info', next: 'Due Nov 30', kind: 'visit', vendor: 'You', stage: 'planned', diy: { task: 'pool-basket', due: 'Nov 30' } },
  {
    id: 'diy-smoke-batteries',
    title: 'Replaced smoke alarm batteries',
    status: 'Done by you',
    tone: 'success',
    next: 'Done Oct 12',
    kind: 'closed',
    vendor: 'You',
    stage: 'done',
    diy: { due: 'Oct 12', room: 'Hallway and bedrooms · smoke alarms', category: 'Electrical', cost: '$14 · four 9-volt batteries', work: 'New batteries in all four alarms, then tested each one' },
  },
  {
    id: 'diy-disposal-clean',
    title: 'Cleaned the garbage disposal',
    status: 'Done by you',
    tone: 'success',
    next: 'Done Sep 20',
    kind: 'closed',
    vendor: 'You',
    stage: 'done',
    diy: { due: 'Sep 20', room: 'Kitchen · disposal', category: 'Appliances', cost: '$0', work: 'Ground ice and baking soda, then flushed it with cold water' },
  },
];
/**
 * Review change: more of the homeowner's job history for My jobs' Past jobs (homeowner only; Home's Requests and visits
 * still shows two per status, so it doesn't change). The pro jobs and DIY tasks are the ones on each item's History tab
 * (_item-details.ts: same work, pro, date and cost), plus a job the homeowner declined. Their details pages read
 * _tenant-job-details.ts (pro jobs) or `diy` (DIY).
 */
const pastPro = (id: string, title: string, vendor: string, ended: string, cost: string, fixed = true): TenantJob => {
  const day = new Date(`${ended}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return { id, title, status: 'Done', tone: 'success', next: `${fixed ? 'Fixed' : 'Done'} ${day}`, vendor, kind: 'closed', stage: 'done', ended, paid: `${cost} · ${day} · Visa ending 4242` };
};
const pastDiy = (id: string, title: string, ended: string, diy: Required<Omit<NonNullable<TenantJob['diy']>, 'task'>>): TenantJob => ({
  id,
  title,
  status: 'Done by you',
  tone: 'success',
  next: `Done ${diy.due}`,
  kind: 'closed',
  vendor: 'You',
  stage: 'done',
  ended,
  diy,
});
export const OWNER_PAST_JOBS: TenantJob[] = [
  pastDiy('past-softener-salt', 'Added softener salt', '2025-11-10', { due: 'Nov 10, 2025', room: 'Garage · water softener', category: 'Plumbing', cost: '$12 · two bags of salt', work: 'Topped up the brine tank with two bags of salt' }),
  pastDiy('past-dishwasher-filter', 'Cleaned the dishwasher filter', '2025-09-22', { due: 'Sep 22, 2025', room: 'Kitchen · dishwasher', category: 'Appliances', cost: '$0', work: 'Took the filter out, rinsed it and cleared the drain' }),
  pastDiy('past-fridge-filter', 'Replaced the fridge water filter', '2025-08-03', { due: 'Aug 3, 2025', room: 'Kitchen · refrigerator', category: 'Appliances', cost: '$45 · one filter', work: 'Swapped the water filter, then ran two gallons through it' }),
  { id: 'past-patio-tile', title: 'Re-tile the patio', status: 'Declined', tone: 'neutral', next: 'Declined Jul 8, 2025', kind: 'closed', stage: 'declined', ended: '2025-07-08' },
  pastPro('past-roof-tiles', 'Cracked roof tiles replaced', 'Summit Tile & Roof', '2025-07-02', '$240'),
  pastPro('past-drip-line', 'Broken drip line fixed', 'Greenline Irrigation', '2025-06-28', '$140'),
  pastPro('past-garage-tuneup', 'Garage door springs and rollers tuned', 'Ocotillo Garage Doors', '2025-04-22', '$129', false),
  pastPro('past-ac-tuneup', 'AC tune-up', 'Zephyrline HVAC', '2025-03-12', '$149', false),
  pastPro('past-pool-motor', 'Pool pump motor repaired', 'Fernhollow Pool Care', '2025-02-18', '$310'),
  pastPro('past-water-heater-flush', 'Water heater tank flushed', 'Ironwood Plumbing', '2024-12-02', '$135', false),
  pastPro('past-dryer-vent', 'Dryer vent cleaned', 'Cactus Duct Pros', '2024-10-14', '$95'),
  pastPro('past-softener-service', 'Water softener serviced', 'Clearwater Soft Water', '2024-09-05', '$110', false),
  pastPro('past-dishwasher-gasket', 'Dishwasher door gasket replaced', 'Pinnacle Appliance Repair', '2024-05-05', '$85'),
  pastPro('past-ice-maker', 'Ice maker repaired', 'Pinnacle Appliance Repair', '2024-01-14', '$165'),
];

/**
 * Review change: when a past job ended, for sorting Past jobs newest first: its `ended` date, else the date in its When or
 * status line ("Fixed Oct 28", "Jun 2026", "Done Sep 20"; no year means this year, 2026). Today and just now come first.
 */
const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function endedOn(j: TenantJob): number {
  if (j.ended) return Date.parse(j.ended);
  const text = `${j.when ?? ''} ${j.next}`;
  if (/today|just now/i.test(text)) return Number.MAX_SAFE_INTEGER;
  if (/yesterday/i.test(text)) return Number.MAX_SAFE_INTEGER - 1;
  const m = text.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:uary|ruary|ch|il|e|y|ust|tember|ober|ember)?\.?\s+(?:(\d{1,2})(?!\d))?,?\s*(\d{4})?/);
  if (!m) return 0;
  return Date.UTC(m[3] ? Number(m[3]) : 2026, MONTH_ABBR.indexOf(m[1]), m[2] ? Number(m[2]) : 1);
}

/** A sent request's id (it opens its status page, C18 ?request=) */
export const isRequest = (j: TenantJob) => j.id.startsWith('req-');

/**
 * Review change: the tenant's full list, shared by Home (Requests and visits) and Jobs: the requests they sent this
 * visit (newest first), their jobs, then prior history. Screens call useTenantRequests to re-render when it changes.
 */
export const tenantJobList = (persona: TenantInvite): TenantJob[] => [
  ...getTenantRequests(persona.tenantId).map(requestJob),
  // Review change: the new tenant (New tenant on the shortcuts panel, prototype/newUser.ts) has only what they reported
  ...(persona.tenantId === 'new-tenant' ? [] : tenantJobs(persona)),
  ...(persona.tenantId === 'clara' ? SAMPLE_HISTORY : []),
];

const TENANT_STATUS: Record<Stage, { label: string; tone: StatusTone; kind: TenantJob['kind'] }> = {
  approval: { label: 'With your landlord', tone: 'warning', kind: 'open' },
  'quotes-ready': { label: 'Getting quotes', tone: 'info', kind: 'open' },
  quoting: { label: 'Getting quotes', tone: 'info', kind: 'open' },
  'waiting-tenant': { label: 'Waiting on you', tone: 'warning', kind: 'open' },
  'needs-access': { label: 'Pro needs access', tone: 'warning', kind: 'visit' },
  scheduled: { label: 'Visit booked', tone: 'info', kind: 'visit' },
  'in-progress': { label: 'Pro on site', tone: 'info', kind: 'visit' },
  'sign-off': { label: 'Confirm it’s fixed', tone: 'warning', kind: 'open' },
  planned: { label: 'Upkeep visit', tone: 'neutral', kind: 'visit' },
  overdue: { label: 'Upkeep visit', tone: 'neutral', kind: 'visit' },
  done: { label: 'Done', tone: 'success', kind: 'closed' },
  disputed: { label: 'Being sorted out', tone: 'neutral', kind: 'closed' },
  declined: { label: 'Not covered', tone: 'neutral', kind: 'closed' },
};

/** The next-step line: a request waiting on the landlord shows how long ago it was reported ("26 h" → "Reported 26 h ago") */
const nextLine = (stage: Stage, when: string) =>
  // Tenants never see payments: "Paid Nov 12" reads "Fixed Nov 12"
  stage === 'approval' && /^\d+ ?(h|d|m)/.test(when) ? `Reported ${when} ago` : when.replace(/^Paid /, 'Fixed ');

export function tenantJobs(persona: TenantInvite): TenantJob[] {
  const order: TenantJob['kind'][] = ['open', 'visit', 'closed'];
  // Within a group, what needs the tenant first (a pro who couldn't get in, a request waiting on them)
  const urgent = (s: string) => (/needs access|Waiting on you|Confirm/.test(s) ? 0 : 1);
  return portfolioJobs()
    .filter((j) => {
      const { street, unit } = jobPlace(j.property);
      const sameBuilding = persona.short === street || persona.short.startsWith(`${street} `);
      // A unit's own jobs, plus building-wide upkeep (no unit); a one-unit home's jobs have no unit
      return sameBuilding && (!unit || unit === persona.unit);
    })
    .map((j) => {
      const s = TENANT_STATUS[j.stage];
      const vendor = OTHER_JOBS.find((o) => o.id === j.id)?.facts.find(([label]) => label === 'Pro')?.[1];
      const job: TenantJob = { id: j.id, title: j.title, status: s.label, tone: s.tone, next: nextLine(j.stage, j.when), kind: s.kind, vendor, stage: j.stage };
      // Review change: the tenant answered "Is it fixed?": done, or still a problem (back with the landlord)
      const answer = j.stage === 'sign-off' ? getRepairAnswer(j.id) : undefined;
      if (answer?.result === 'fixed') {
        const done: TenantJob = { ...job, status: 'Done', tone: 'success', kind: 'closed', stage: 'done', next: 'Confirmed by you today', answer: 'fixed', answerNote: answer.note };
        return done;
      }
      if (answer?.result === 'problem') {
        const reopened: TenantJob = { ...job, status: 'Still a problem', tone: 'warning', next: 'Pro asked to come back', answer: 'problem', answerNote: answer.note };
        return reopened;
      }
      return job;
    })
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || urgent(a.status) - urgent(b.status));
}

const personaProperty = (persona: TenantInvite) => [...portfolioProperties, ...getAddedProperties()].find((x) => x.id === persona.propertyId);

/** The tenant's own record on the landlord's side (access windows, move-in), with this visit's changes */
export function personaTenant(persona: TenantInvite): PropertyTenant | undefined {
  // Review change: the new tenant's record is their own (prototype/tenantInvite.ts), not on the landlord's list
  if (persona.tenantId === 'new-tenant') return getNewTenantRecord() ?? undefined;
  const p = personaProperty(persona);
  return p ? tenantsOf(p).find((t) => t.id === persona.tenantId) : undefined;
}

/** Review change: the tenant saved Access windows (C85): their Home, Account and the landlord's unit page show it */
export function savePersonaTenant(persona: TenantInvite, changes: Partial<PropertyTenant>) {
  if (persona.tenantId === 'new-tenant') {
    const base: PropertyTenant = getNewTenantRecord() ?? {
      id: 'new-tenant',
      name: persona.name,
      email: persona.email,
      unit: persona.unit,
      status: 'Active',
      tone: 'success',
      windows: 'Not set yet',
      since: 'Joined today',
      mobileMeta: 'Active · joined HouseCue today',
    };
    saveNewTenantRecord({ ...base, ...changes });
    return;
  }
  const p = personaProperty(persona);
  const t = personaTenant(persona);
  if (p && t) saveTenant(p, { ...t, ...changes }, false);
}
