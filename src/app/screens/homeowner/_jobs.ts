import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { portfolioTasks } from '../../data/sample';
import type { KnownVendorTrade } from './_known-vendor-dialog';
import type { JobMessage } from './_conversation-dialog';

/**
 * Review change: the portfolio's jobs (tenant reports, planned maintenance and the other jobs), their statuses and the
 * Jobs page's sections. Moved here from C86 Jobs so a property's page can list its jobs too (prototype data, invented).
 */
export type Urgency = 'urgent' | 'soon' | 'routine';
export const URGENCY: Record<Urgency, { label: string; tone: StatusTone }> = {
  urgent: { label: 'Urgent', tone: 'danger' },
  soon: { label: 'Soon', tone: 'warning' },
  routine: { label: 'Routine', tone: 'info' },
};

export type Report = {
  id: string;
  title: string;
  /** Web table property cell */
  property: string;
  estimate: string;
  waiting: string;
  /** Mobile card meta / list title */
  mobileMeta: string;
  mobileTitle: string;
  mobileDescription: string;
  mobileBody: string;
  tenant: string;
  triage: string;
  estimateDetail: string;
  photos: string;
  /** Review change: the message Ask the tenant starts with (the agent's draft for this report) */
  askDraft: string;
  /** Review change: how urgent the issue is; colours its tag in the table (URGENCY) */
  urgency: Urgency;
  /** Review change: which pros Approve a known vendor lists */
  trade: KnownVendorTrade;
};

/** Tenant reports over the landlord's ceilings (Figma C86). Detail rows for the 2nd and 3rd report are prototype fill-ins. */
export const reports: Report[] = [
  {
    id: 'sink',
    title: 'Kitchen sink leaking',
    property: '1418 E Roosevelt · A',
    estimate: '$180–$260',
    waiting: '26 h',
    mobileMeta: '1418 E Roosevelt · Unit A · Plumbing',
    mobileTitle: '1418 E Roosevelt · Unit A · Plumbing',
    mobileDescription: 'Kitchen sink leaking · est. $180–$260 · 26 h',
    mobileBody: 'Est. $180–$260 · over your $150 ceiling · waiting 26 h',
    tenant: 'Clara Clayton · Unit A',
    triage: 'Slow leak at the P-trap; not urgent; plumber',
    estimateDetail: '$180–$260 (routine ceiling $150)',
    photos: '3 · video 1',
    urgency: 'routine',
    trade: 'Plumbing',
    askDraft: 'Hi Clara, thanks for reporting the leak. Could you send a closer photo of the pipe under the sink (the P-trap)? It helps me get the right plumber.',
  },
  {
    id: 'outlet',
    title: 'Outlet sparks when used',
    property: '2207 N 9th Ave',
    estimate: '$120–$200',
    waiting: '4 h',
    mobileMeta: '2207 N 9th Ave · Electrical',
    mobileTitle: '2207 N 9th Ave · Electrical',
    mobileDescription: 'Outlet sparks when used · est. $120–$200 · 4 h',
    mobileBody: 'Est. $120–$200 · over your $100 ceiling · waiting 4 h',
    tenant: 'Goldie W.',
    triage: 'Sparking outlet; stop using it; electrician',
    estimateDetail: '$120–$200 (routine ceiling $100)',
    photos: '2',
    urgency: 'urgent',
    trade: 'Electrical',
    askDraft: 'Hi Goldie, please don’t use that outlet until it’s fixed. Which room is it in, and has the breaker tripped?',
  },
  {
    id: 'dishwasher',
    title: 'Dishwasher won’t drain',
    property: '5602 E Pima · 3',
    estimate: '$140–$220',
    waiting: '1 h',
    mobileMeta: '5602 E Pima · Unit 3 · Appliances',
    mobileTitle: '5602 E Pima · Unit 3 · Appliances',
    mobileDescription: 'Dishwasher won’t drain · est. $140–$220 · 1 h',
    mobileBody: 'Est. $140–$220 · over your $100 ceiling · waiting 1 h',
    tenant: 'Douglas Needles · Unit 3',
    triage: 'Likely clogged drain hose; appliance repair',
    estimateDetail: '$140–$220 (routine ceiling $100)',
    photos: '1',
    urgency: 'soon',
    trade: 'Appliances',
    askDraft: 'Hi Douglas, is there still standing water in the dishwasher? A photo of the filter at the bottom would help.',
  },
  // Review change: a fourth report that starts Waiting on tenant (you asked Sam a question yesterday); when he replies
  // it's back in Awaiting Approval
  {
    id: 'fan',
    title: 'Ceiling fan buzzing',
    property: '1418 E Roosevelt · B',
    estimate: '$110–$170',
    waiting: '30 h',
    mobileMeta: '1418 E Roosevelt · Unit B · Electrical',
    mobileTitle: '1418 E Roosevelt · Unit B · Electrical',
    mobileDescription: 'Ceiling fan buzzing · est. $110–$170 · 30 h',
    mobileBody: 'Est. $110–$170 · over your $100 ceiling · waiting 30 h',
    tenant: 'Sam Baines · Unit B',
    triage: 'Likely loose wiring at the fan box; electrician',
    estimateDetail: '$110–$170 (routine ceiling $100)',
    photos: '1 · video 1',
    urgency: 'soon',
    trade: 'Electrical',
    askDraft: 'Hi Sam, does the buzzing happen with the light off too, or only when the fan runs?',
  },
];

/**
 * Review change: every job has a status, grouped into four sections down the page (Awaiting Approval, Active, Planned
 * maintenance, Closed). Buttons move a job between statuses instead of taking it off the page.
 */
export type ProjectStage =
  | 'approval' | 'quotes-ready' | 'sign-off' | 'needs-access'
  | 'waiting-tenant' | 'quoting' | 'scheduled' | 'in-progress'
  | 'done' | 'disputed' | 'declined';
/** Upkeep the landlord does without a pro. It's a task, not a project: a project always has a pro (Hire a Pro makes it one) */
export type UpkeepStage = 'planned' | 'overdue';
export type Stage = ProjectStage | UpkeepStage;
export const isUpkeepTask = (stage: Stage): stage is UpkeepStage => stage === 'planned' || stage === 'overdue';
export type Section = 'needs' | 'motion' | 'planned' | 'closed';
export const STAGES: Record<Stage, { label: string; tone: StatusTone; section: Section; order: number }> = {
  approval: { label: 'Needs approval', tone: 'warning', section: 'needs', order: 0 },
  'quotes-ready': { label: 'Quotes ready', tone: 'warning', section: 'needs', order: 1 },
  'sign-off': { label: 'Awaiting sign-off', tone: 'warning', section: 'needs', order: 2 },
  'needs-access': { label: 'Needs access', tone: 'warning', section: 'needs', order: 3 },
  'waiting-tenant': { label: 'Waiting on tenant', tone: 'neutral', section: 'motion', order: 0 },
  quoting: { label: 'Getting quotes', tone: 'info', section: 'motion', order: 1 },
  scheduled: { label: 'Scheduled', tone: 'info', section: 'motion', order: 2 },
  'in-progress': { label: 'In progress', tone: 'info', section: 'motion', order: 3 },
  overdue: { label: 'Overdue', tone: 'danger', section: 'planned', order: 0 },
  planned: { label: 'To Do', tone: 'neutral', section: 'planned', order: 1 },
  done: { label: 'Done · paid', tone: 'success', section: 'closed', order: 0 },
  disputed: { label: 'Disputed', tone: 'danger', section: 'closed', order: 1 },
  declined: { label: 'Declined', tone: 'neutral', section: 'closed', order: 2 },
};
export const SECTIONS: { id: Section; title: string; note: string; empty: string }[] = [
  { id: 'needs', title: 'Awaiting Approval', note: 'Approvals, quotes to pick, work to sign off and access problems', empty: 'You’re all caught up.' },
  { id: 'motion', title: 'Active', note: 'Waiting on a tenant, getting quotes, booked or being worked on', empty: 'No active projects right now.' },
  { id: 'closed', title: 'Recently Closed', note: 'Paid, disputed and declined projects', empty: 'Nothing closed yet.' },
  // Review change (projects always have a pro): the landlord's own upkeep, after the projects and never counted as one
  // (was Upcoming Maintenance, among them)
  { id: 'planned', title: 'Upkeep Tasks', note: 'Yours to do in the next 30 days. Hire a pro and it becomes a project.', empty: 'Nothing due in the next 30 days.' },
];

/** Review change: other jobs on the portfolio, one per status (invented names, vendors and amounts) */
type OtherJob = { id: string; property: string; title: string; stage: Stage; cost: string; when: string; tenant: string; facts: [string, string][] };
export const OTHER_JOBS: OtherJob[] = [
  { id: 'roof', property: '5602 E Pima · 2', title: 'Roof leak over bedroom', stage: 'quotes-ready', cost: '$420–$610', when: 'Quotes in today', tenant: 'Gerald Strickland · Unit 2', facts: [['Quote', 'Desert Roof Co. · $420 · ★ 4.8 · Fri 9–11 AM'], ['Quote', 'Mesa Roofing · $515 · ★ 4.6 · Mon'], ['Quote', 'Copper State Roofing · $610 · ★ 4.7 · Tue'], ['Approved up to', '$650'], ['Tenant', 'Gerald Strickland · Unit 2'], ['Photos', '4']] },
  { id: 'faucet', property: '5602 E Pima · 1', title: 'Bathroom faucet drip', stage: 'sign-off', cost: '$165', when: 'Done yesterday', tenant: 'Lou Caruthers · Unit 1', facts: [['Pro', 'Sonoran Plumbing Co.'], ['Work', 'Replaced cartridge and seals'], ['Cost', '$165 · held until you sign off'], ['Tenant says', 'Fixed, no drip since'], ['Photos', '2 after photos']] },
  { id: 'water-heater', property: '812 S 4th Ave', title: 'Water heater pilot out', stage: 'needs-access', cost: '$95–$150', when: 'Visit missed today', tenant: 'Marvin B.', facts: [['Pro', 'Sonoran Plumbing Co.'], ['Problem', 'No one home for the 10–12 visit'], ['Tenant', 'Marvin B. · away until Fri'], ['Lockbox', 'None on file'], ['Next opening', 'Fri 1–3 PM']] },
  { id: 'paint', property: '3315 E Fairmount Ave', title: 'Turnover paint, 2 bed', stage: 'quoting', cost: 'Up to $1,800', when: 'Quotes due Nov 21', tenant: 'Vacant', facts: [['Pros asked', '3 painters near Phoenix'], ['Quotes in', '1 of 3'], ['Approved up to', '$1,800'], ['Access', 'Lockbox 4417']] },
  { id: 'ac', property: '1418 E Roosevelt · A', title: 'AC not cooling', stage: 'scheduled', cost: '$189', when: 'Thu Nov 20, 8–10 AM', tenant: 'Clara Clayton · Unit A', facts: [['Pro', 'Bluequail Air'], ['Visit', 'Thu Nov 20, 8–10 AM'], ['Approved', '$189 · held'], ['Tenant', 'Clara Clayton · told by text']] },
  { id: 'disposal', property: '2207 N 9th Ave', title: 'Garbage disposal jammed', stage: 'in-progress', cost: '$140', when: 'On site since 9:50 AM', tenant: 'Goldie W.', facts: [['Pro', 'Saguaro Appliance Repair'], ['Started', '9:50 AM · arrived 9:41'], ['Approved', '$140 · held'], ['Parts', 'None needed so far']] },
  { id: 'smoke-battery', property: '812 S 4th Ave', title: 'Smoke alarm chirping', stage: 'done', cost: '$85', when: 'Paid Nov 12', tenant: 'Marvin B.', facts: [['Pro', 'Camelback Electric'], ['Paid', '$85 · Nov 12 · Visa ending 4242'], ['Signed off by', 'You']] },
  { id: 'garage', property: '2207 N 9th Ave', title: 'Garage door spring', stage: 'disputed', cost: '$310', when: 'Frozen since Nov 6', tenant: 'Goldie W.', facts: [['Pro', 'Valley Fix-It'], ['Payment', '$310 frozen while the dispute is open'], ['Reason', 'Door still sticks after the repair']] },
  { id: 'repaint', property: '5602 E Pima · 3', title: 'Repaint bedroom', stage: 'declined', cost: '—', when: 'Declined Nov 10', tenant: 'Douglas Needles · Unit 3', facts: [['Reason', 'Not my responsibility under the lease'], ['Tenant told', 'Yes, by message']] },
  { id: 'drains', property: '3315 E Fairmount Ave', title: 'Clear roof drains', stage: 'overdue', cost: '$0', when: 'Was due Nov 15', tenant: 'Vacant', facts: [['Type', 'Upkeep task'], ['Due', 'Nov 15 · 4 days ago'], ['Time', '~45 min'], ['Cost', '$0 · or hire a pro'], ['Access', 'Lockbox 4417']] },
  // Review change: more jobs on Clara Clayton's unit (1418 E Roosevelt · A), so the tenant's Home and Jobs have a fuller list
  { id: 'window-lock', property: '1418 E Roosevelt · A', title: 'Bedroom window won’t lock', stage: 'quoting', cost: 'Up to $200', when: 'Quotes due Nov 22', tenant: 'Clara Clayton · Unit A', facts: [['Pros asked', '3 locksmiths near Phoenix'], ['Quotes in', '1 of 3'], ['Approved up to', '$200'], ['Tenant', 'Clara Clayton · Unit A']] },
  { id: 'shower-drain', property: '1418 E Roosevelt · A', title: 'Shower drain slow', stage: 'waiting-tenant', cost: '—', when: 'Asked for a photo today', tenant: 'Clara Clayton · Unit A', facts: [['Asked', 'A photo of the drain and how far the water rises'], ['Tenant', 'Clara Clayton · Unit A']] },
  { id: 'smoke-test', property: '1418 E Roosevelt · A', title: 'Smoke alarm test', stage: 'scheduled', cost: '$60', when: 'Fri Dec 5, 9–11 AM', tenant: 'Clara Clayton · Unit A', facts: [['Pro', 'Camelback Electric'], ['Visit', 'Fri Dec 5, 9–11 AM'], ['Approved', '$60 · held'], ['Tenant', 'Clara Clayton · told by text']] },
  { id: 'pest', property: '1418 E Roosevelt · A', title: 'Quarterly pest control', stage: 'scheduled', cost: '$75', when: 'Fri Dec 12, 1–3 PM', tenant: 'Clara Clayton · Unit A', facts: [['Pro', 'Desert Shield Pest Control'], ['Visit', 'Fri Dec 12, 1–3 PM'], ['Approved', '$75 · held'], ['Tenant', 'Clara Clayton · told by text']] },
  // Review change: more jobs on Marvin Berry's rental (812 S 4th Ave, the Tenant Demo), so his Home and Jobs are as full
  { id: '4th-hvac-tuneup', property: '812 S 4th Ave', title: 'Annual HVAC tune-up', stage: 'scheduled', cost: '$129', when: 'Mon Dec 8, 8–10 AM', tenant: 'Marvin B.', facts: [['Pro', 'Desert Air Co.'], ['Visit', 'Mon Dec 8, 8–10 AM'], ['Approved', '$129 · held'], ['Tenant', 'Marvin B. · told by text']] },
  { id: '4th-water-heater-flush', property: '812 S 4th Ave', title: 'Water heater flush', stage: 'scheduled', cost: '$95', when: 'Wed Dec 10, 1–3 PM', tenant: 'Marvin B.', facts: [['Pro', 'Sonoran Plumbing Co.'], ['Visit', 'Wed Dec 10, 1–3 PM'], ['Approved', '$95 · held'], ['Tenant', 'Marvin B. · told by text']] },
  { id: '4th-termite', property: '812 S 4th Ave', title: 'Termite inspection', stage: 'scheduled', cost: '$85', when: 'Thu Dec 18, 9–11 AM', tenant: 'Marvin B.', facts: [['Pro', 'Desert Shield Pest Control'], ['Visit', 'Thu Dec 18, 9–11 AM'], ['Approved', '$85 · held'], ['Tenant', 'Marvin B. · told by text']] },
  { id: '4th-garage-remote', property: '812 S 4th Ave', title: 'Garage door remote not working', stage: 'approval', cost: '$60–$120', when: '5 h', tenant: 'Marvin B.', facts: [['Reported', '5 hours ago by Marvin B.'], ['Agent triage', 'Likely the opener’s receiver; not urgent; handyman'], ['Estimate', '$60–$120'], ['Photos', '1']] },
  { id: '4th-patio-light', property: '812 S 4th Ave', title: 'Patio light flickering', stage: 'quoting', cost: 'Up to $180', when: 'Quotes due Dec 3', tenant: 'Marvin B.', facts: [['Pros asked', '3 electricians near Tucson'], ['Quotes in', '2 of 3'], ['Approved up to', '$180'], ['Tenant', 'Marvin B.']] },
  { id: '4th-gate-latch', property: '812 S 4th Ave', title: 'Back gate latch broken', stage: 'sign-off', cost: '$75', when: 'Done yesterday', tenant: 'Marvin B.', facts: [['Pro', 'Valley Fix-It'], ['Work', 'Replaced the latch and strike plate'], ['Cost', '$75 · held until you sign off'], ['Tenant', 'Asked to confirm it’s fixed']] },
  { id: '4th-cooler', property: '812 S 4th Ave', title: 'Swamp cooler winterized', stage: 'done', cost: '$90', when: 'Paid Oct 30', tenant: 'Marvin B.', facts: [['Pro', 'Desert Air Co.'], ['Work', 'Drained, covered and shut off the water line'], ['Paid', '$90 · Oct 30'], ['Signed off by', 'You']] },
  { id: '4th-dishwasher-seal', property: '812 S 4th Ave', title: 'Dishwasher door seal replaced', stage: 'done', cost: '$110', when: 'Paid Oct 2', tenant: 'Marvin B.', facts: [['Pro', 'Saguaro Appliance Repair'], ['Work', 'New door gasket'], ['Paid', '$110 · Oct 2'], ['Signed off by', 'You']] },
  { id: '4th-roof-inspection', property: '812 S 4th Ave', title: 'Roof inspection', stage: 'done', cost: '$150', when: 'Paid Sep 15', tenant: 'Marvin B.', facts: [['Pro', 'Desert Roof Co.'], ['Work', 'Inspected after monsoon season; no repairs needed'], ['Paid', '$150 · Sep 15'], ['Signed off by', 'You']] },
  { id: 'ra-dryer-vent', property: '1418 E Roosevelt · A', title: 'Dryer vent cleaning', stage: 'scheduled', cost: '$110', when: 'Tue Dec 16, 10 AM–12 PM', tenant: 'Clara Clayton · Unit A', facts: [['Pro', 'Saguaro Appliance Repair'], ['Visit', 'Tue Dec 16, 10 AM–12 PM'], ['Approved', '$110 · held'], ['Tenant', 'Clara Clayton · told by text']] },
  { id: 'ra-front-door', property: '1418 E Roosevelt · A', title: 'Front door sticks', stage: 'in-progress', cost: '$95', when: 'On site since 9:30 AM', tenant: 'Clara Clayton · Unit A', facts: [['Pro', 'Valley Fix-It'], ['Started', '9:30 AM · arrived 9:20'], ['Approved', '$95 · held'], ['Parts', 'None needed so far']] },
  { id: 'ra-ceiling-fan', property: '1418 E Roosevelt · A', title: 'Ceiling fan wobbling', stage: 'approval', cost: '$80–$140', when: '2 d', tenant: 'Clara Clayton · Unit A', facts: [['Reported', '2 days ago by Clara Clayton'], ['Agent triage', 'Loose mount; not urgent; handyman'], ['Estimate', '$80–$140'], ['Photos', '1 video']] },
  { id: 'ra-faucet', property: '1418 E Roosevelt · A', title: 'Kitchen faucet loose', stage: 'sign-off', cost: '$125', when: 'Done yesterday', tenant: 'Clara Clayton · Unit A', facts: [['Pro', 'Sonoran Plumbing Co.'], ['Work', 'Tightened the mounting nut and replaced the gasket'], ['Cost', '$125 · held until you sign off'], ['Tenant', 'Asked to confirm it’s fixed']] },
  { id: 'bath-fan', property: '1418 E Roosevelt · A', title: 'Bathroom fan noisy', stage: 'done', cost: '$120', when: 'Paid Oct 28', tenant: 'Clara Clayton · Unit A', facts: [['Pro', 'Copperwick Pipe Co.'], ['Work', 'Replaced the fan motor'], ['Paid', '$120 · Oct 28'], ['Signed off by', 'You']] },
  { id: 'ra-toilet', property: '1418 E Roosevelt · A', title: 'Toilet keeps running', stage: 'done', cost: '$140', when: 'Paid Sep 30', tenant: 'Clara Clayton · Unit A', facts: [['Pro', 'Sonoran Plumbing Co.'], ['Work', 'Replaced the fill valve and flapper'], ['Paid', '$140 · Sep 30'], ['Signed off by', 'You']] },
  { id: 'ra-repaint', property: '1418 E Roosevelt · A', title: 'Repaint living room', stage: 'declined', cost: '—', when: 'Declined Sep 12', tenant: 'Clara Clayton · Unit A', facts: [['Reason', 'Cosmetic; scheduled for the next turnover'], ['Tenant told', 'Yes, by message']] },
  // Review change: a second job for each status on Clara's and Marvin's rentals, so their Jobs list shows two per status
  { id: 'ra-furnace-filter', property: '1418 E Roosevelt · A', title: 'Replace the furnace filter', stage: 'planned', cost: '$0', when: 'Due Dec 15', tenant: 'Clara Clayton · Unit A', facts: [['Type', 'Upkeep task'], ['Due', 'Dec 15'], ['Time', '~10 min'], ['Cost', '$0 · or hire a pro']] },
  { id: 'ra-disposal', property: '1418 E Roosevelt · A', title: 'Garbage disposal humming', stage: 'in-progress', cost: '$120', when: 'On site since 11:10 AM', tenant: 'Clara Clayton · Unit A', facts: [['Pro', 'Saguaro Appliance Repair'], ['Started', '11:10 AM · arrived 11:00'], ['Approved', '$120 · held'], ['Parts', 'None needed so far']] },
  { id: 'ra-outlet', property: '1418 E Roosevelt · A', title: 'Hallway outlet loose', stage: 'waiting-tenant', cost: '—', when: 'Asked for a photo yesterday', tenant: 'Clara Clayton · Unit A', facts: [['Asked', 'A photo of the outlet and cover plate'], ['Tenant', 'Clara Clayton · Unit A']] },
  { id: 'ra-closet-door', property: '1418 E Roosevelt · A', title: 'Closet door off track', stage: 'sign-off', cost: '$70', when: 'Done today', tenant: 'Clara Clayton · Unit A', facts: [['Pro', 'Valley Fix-It'], ['Work', 'Reset the door on its track and replaced a roller'], ['Cost', '$70 · held until you sign off'], ['Tenant', 'Asked to confirm it’s fixed']] },
  { id: 'ra-patio-door', property: '1418 E Roosevelt · A', title: 'Patio slider sticks', stage: 'quoting', cost: 'Up to $250', when: 'Quotes due Nov 25', tenant: 'Clara Clayton · Unit A', facts: [['Pros asked', '3 handymen near Phoenix'], ['Quotes in', '2 of 3'], ['Approved up to', '$250'], ['Tenant', 'Clara Clayton · Unit A']] },
  { id: 'ra-bedroom-fan', property: '1418 E Roosevelt · A', title: 'Add a ceiling fan in the bedroom', stage: 'declined', cost: '—', when: 'Declined Oct 3', tenant: 'Clara Clayton · Unit A', facts: [['Reason', 'An upgrade, not a repair'], ['Tenant told', 'Yes, by message']] },
  { id: '4th-smoke-detector', property: '812 S 4th Ave', title: 'Replace the bedroom smoke detector', stage: 'needs-access', cost: '$95', when: 'Visit missed yesterday', tenant: 'Marvin B.', facts: [['Pro', 'Camelback Electric'], ['Problem', 'No one home for the 2–4 visit'], ['Tenant', 'Marvin B.'], ['Next opening', 'Mon 9–11 AM']] },
  { id: '4th-dryer-vent', property: '812 S 4th Ave', title: 'Clean the dryer vent', stage: 'planned', cost: '$0', when: 'Due Dec 20', tenant: 'Marvin B.', facts: [['Type', 'Upkeep task'], ['Due', 'Dec 20'], ['Time', '~30 min'], ['Cost', '$0 · or hire a pro']] },
  { id: '4th-cabinet-hinge', property: '812 S 4th Ave', title: 'Kitchen cabinet door hanging', stage: 'sign-off', cost: '$60', when: 'Done today', tenant: 'Marvin B.', facts: [['Pro', 'Valley Fix-It'], ['Work', 'Replaced two hinges and realigned the door'], ['Cost', '$60 · held until you sign off'], ['Tenant', 'Asked to confirm it’s fixed']] },
  { id: '4th-tile', property: '812 S 4th Ave', title: 'Cracked bathroom floor tile', stage: 'approval', cost: '$90–$180', when: '1 d', tenant: 'Marvin B.', facts: [['Reported', '1 day ago by Marvin B.'], ['Agent triage', 'One cracked tile, no water damage; not urgent; handyman'], ['Estimate', '$90–$180'], ['Photos', '2']] },
  { id: '4th-fence', property: '812 S 4th Ave', title: 'Fence boards loose', stage: 'quoting', cost: 'Up to $300', when: 'Quotes due Dec 5', tenant: 'Marvin B.', facts: [['Pros asked', '3 handymen near Tucson'], ['Quotes in', '1 of 3'], ['Approved up to', '$300'], ['Tenant', 'Marvin B.']] },
];

/** A job as a property's page lists it: title, unit, status and its "when" line, as they start on the Jobs page */
export type JobSummary = { id: string; title: string; property: string; stage: Stage; when: string; tag: { tone: StatusTone; title: string }; hasThread: boolean };
export const portfolioJobs = (): JobSummary[] => [
  ...reports.map((r) => ({ id: r.id, title: r.title, property: r.property, stage: (r.id === 'fan' ? 'waiting-tenant' : 'approval') as Stage, when: r.id === 'fan' ? 'Asked 1 day ago' : r.waiting, tag: { tone: URGENCY[r.urgency].tone, title: URGENCY[r.urgency].label }, hasThread: !!INITIAL_THREADS[r.id] })),
  ...portfolioTasks.map((t) => ({ id: t.id, title: t.title, property: t.property, stage: 'planned' as Stage, when: t.due, tag: { tone: 'neutral' as StatusTone, title: 'Upkeep task' }, hasThread: !!INITIAL_THREADS[t.id] })),
  ...OTHER_JOBS.map((j) => ({ id: j.id, title: j.title, property: j.property, stage: j.stage, when: j.when, tag: { tone: 'neutral' as StatusTone, title: STAGES[j.stage].label }, hasThread: !!INITIAL_THREADS[j.id] })),
];
/** "1418 E Roosevelt · A" → its address prefix "1418 E Roosevelt" and unit "A" */
export const jobPlace = (property: string) => {
  const [street, unit] = property.split(' · ');
  return { street, unit };
};

/** Review change: messages with the tenant about a job (Ask the tenant); moved here from C86 Jobs */
export const INITIAL_THREADS: Record<string, JobMessage[]> = {
  // Review change: the question Lou hasn't answered yet (the fan job is Waiting on tenant)
  fan: [{ from: 'you', text: 'Hi Sam, does the buzzing happen with the light off too, or only when the fan runs?', time: 'Yesterday 4:10 PM' }],
  sink: [
    {
      from: 'you',
      text: 'Hi Clara, thanks for reporting the leak. Could you send a closer photo of the pipe under the sink (the P-trap)? It helps me get the right plumber.',
      time: 'Today 9:12 AM',
    },
    {
      from: 'tenant',
      text: 'Sure, here it is. It drips about once a minute, more when the dishwasher runs. There’s a towel under it for now.',
      time: 'Today 9:40 AM',
      attachment: 'Photo · under-sink.jpg',
    },
  ],
  // Review change: a long conversation (12 messages) to show the Conversation dialog scrolling
  outlet: [
    { from: 'you', text: 'Hi Goldie, please don’t use that outlet until it’s fixed. Which room is it in, and has the breaker tripped?', time: 'Yesterday 6:05 PM' },
    { from: 'tenant', text: 'It’s the one in the kitchen by the fridge. The breaker hasn’t tripped. We unplugged the toaster as soon as it sparked.', time: 'Yesterday 6:21 PM' },
    { from: 'you', text: 'Good call. Is the cover plate warm, or is there any burn mark around it?', time: 'Yesterday 6:24 PM' },
    { from: 'tenant', text: 'A little brown mark on the top-left corner of the plate. It’s not warm now. Photo attached.', time: 'Yesterday 6:40 PM', attachment: 'Photo · outlet-plate.jpg' },
    { from: 'you', text: 'Thanks, that helps. Can you switch off the kitchen breaker until the electrician comes? It should be labelled “Kitchen counters”.', time: 'Yesterday 6:45 PM' },
    { from: 'tenant', text: 'Done. The fridge is on a different circuit, so it’s still running.', time: 'Yesterday 7:02 PM' },
    { from: 'you', text: 'Perfect. I’m getting a quote from an electrician tonight. Are you home tomorrow morning?', time: 'Yesterday 7:05 PM' },
    { from: 'tenant', text: 'I leave at 8:30 but my partner is home all day.', time: 'Yesterday 7:18 PM' },
    { from: 'you', text: 'Great. What’s the best number for them, in case the electrician calls ahead?', time: 'Yesterday 7:20 PM' },
    { from: 'tenant', text: 'Same as mine is fine, I’ll pass it along. Should we stay off the other kitchen outlets too?', time: 'Yesterday 7:31 PM' },
    { from: 'you', text: 'Yes, please. They’re on the same breaker anyway. Thanks for being careful, Goldie.', time: 'Yesterday 7:34 PM' },
    { from: 'tenant', text: 'No problem. One more thing: it smelled a bit like burnt plastic this morning, but it’s gone now.', time: 'Today 7:48 AM' },
  ],
};
