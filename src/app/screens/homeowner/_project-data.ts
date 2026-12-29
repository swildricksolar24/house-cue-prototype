import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { QUOTE_REQUESTS, type QuoteRequest, type QuoteTier } from '../../data/quotes';
import type { Fact } from '../../questions/homeowner';
import { getOwnerJob, type OwnerJob, useOwnerJobs } from '../../prototype/ownerJobs';
import { OTHER_JOBS, reports, type ProjectStage } from './_jobs';
import { TENANT_JOB_DETAILS, type TenantJobDetails } from './_tenant-job-details';
import { OWNER_PAST_JOBS, ownerWording, type TenantJob } from './_tenant-jobs';
import { PRO_INFO } from './_property-alerts-vendors';
import { getProjectState, setProjectState, useProjectStates, type ProjectState, type WorkSection } from './_project-state';
import { sectionsNow, splitText, type Section } from './_sections';
import { projectRefOf, quoteRefOf } from './_record-refs';
import { listJoin } from '../../format';
import { prosForKinds, prosForWork, type Outreach } from './_finding-pros';
import { ownerJobRow, quotesDueText, requestHomeTimes } from './_owner-jobs';
import { getUsualTimes, type HomeTimes } from '../../prototype/availability';
import { backOn, realDay } from './_visits';
import type { OwnerJob as SavedJob } from '../../prototype/ownerJobs';
import { HIRED, isStarred, PROS } from './_find-pro-views';
import { isNewUser } from '../../prototype/newUser';
import { adviceFor } from './_quote-advice';
import { PRO_NAME, sentQuote } from '../../standing/store';
import type { TaskLink } from './_tasks';

/*
 * Review change (quotes and projects are separate): one record, seen first as a quote request (Q-####, _quote-page.tsx) and,
 * once a vendor is chosen, as a project (PR-####, _project-page.tsx), whatever it started as: a sample job, a quote request
 * (data/quotes.ts) or a request saved from Request Quotes (prototype/ownerJobs.ts). `isQuote` says which it is now. Some
 * projects never had a quote: a pro you rebook, a service plan's visits. A project always has a pro: work you do yourself
 * is a task (_tasks.ts), and Convert to Task turns a project into one (_convert-project.tsx). Both pages read everything from here: what it's about, the pro, the quotes (with their
 * breakdown, what's included, warranty and terms), the work checklist (the pro marks each item done, you verify it), where
 * the money is, the documents and photos, and the history. What you do on the page (approve, choose a pro, book, verify,
 * flag, sign off, rate) is kept for the visit in sessionStorage. Invented sample data; today is Wed, Nov 18, 2026.
 */

export const PROJECT_TODAY = '2026-11-18';
const TODAY_LABEL = 'Nov 18';

/* ---------------- Types ---------------- */

/** Where a quote request is, then where its project is (`phase` counts through both: 0–1 a quote, 2–5 a project) */
export const QUOTE_PHASES = ['Requested', 'Quotes In', 'Vendor Chosen'] as const;
export const PHASES = ['Booked', 'Work', 'Verify', 'Paid'] as const;
/** The stages before a vendor is chosen */
const QUOTE_STAGES: ProjectStage[] = ['approval', 'waiting-tenant', 'quoting', 'quotes-ready'];

export type QuoteState = 'in' | 'waiting' | 'chosen' | 'not-chosen' | 'declined';
export type AskedBy = 'you' | 'agent' | 'recommended';
export type Trust = {
  license: boolean;
  licenseNo?: string;
  insurance: boolean;
  insuranceNote?: string;
  /** clear, running (Choose waits for it), none (not background-checked) */
  background: 'clear' | 'running' | 'none';
  /** No open ROC complaints (checked) */
  complaints: boolean;
};
export type ProjectQuote = {
  id: string;
  pro: string;
  trade: string;
  status: QuoteState;
  price?: number;
  revisedFrom?: number;
  tier: QuoteTier;
  inNetwork: boolean;
  earliest?: string;
  validUntil?: string;
  rating?: number;
  reviews?: number;
  city?: string;
  nearbyJobs?: number;
  /** How many jobs this pro has done for you */
  jobsWithYou: number;
  /** Who picked them: you, your agent, or you recommended them to HouseCue */
  askedBy: AskedBy;
  /** When they were asked ("Nov 15"; unset = with the request) */
  asked?: string;
  trust: Trust;
  lines: { label: string; amount: number }[];
  includes: string[];
  excludes: string[];
  warranty: string;
  warrantyMonths: number;
  duration: string;
  deposit: string;
  payment: string;
  /** How they'd split the work for review and payment */
  sections?: WorkSection[];
  note?: string;
};
export type ScopeItem = {
  id: string;
  text: string;
  /** When the pro marked it done ("Nov 17"); unset = not done yet */
  proDone?: string;
  /** The pro added a photo when they marked it done */
  photo?: boolean;
  /** Verified by you before this visit (a finished project) */
  verifiedOn?: string;
  /** The pro put it on the list after you chose them, at no extra charge */
  added?: boolean;
  /** Extra work you approved, and what it added to the price */
  extra?: number;
};
/** Extra work the pro asked for. `was`: its price before your agent questioned it; `reply`: what they said */
export type ChangeOrder = { label: string; amount: number; status: 'Approved' | 'Waiting on you' | 'Declined'; why?: string; asked?: boolean; was?: number; reply?: string; /** You asked for it */ yours?: boolean };
export type MoneyEvent = { id: string; date: string; title: string; detail?: string; amount?: number; state: 'done' | 'now' | 'upcoming' | 'frozen' };
export type ProjectPhoto = { id: string; label: string; phase: 'Reported' | 'Before' | 'During' | 'After'; by: string; video?: boolean };
export type ProjectFile = { id: string; name: string; kind: 'Quote' | 'Invoice' | 'Receipt' | 'Warranty' | 'Brief' | 'Change order'; date: string; by: string };
export type HistoryEvent = { id: string; date: string; title: string; detail?: string; by?: string; /** The message itself, as sent */ words?: string; kind: 'request' | 'quote' | 'booking' | 'work' | 'money' | 'note' | 'message' };
export type ProDetails = {
  name: string;
  trade: string;
  rating?: number;
  reviews?: number;
  phone: string;
  email: string;
  website: string;
  city: string;
  tier: QuoteTier;
  inNetwork: boolean;
  trust: Trust;
  since: string;
  replies: string;
  jobsWithYou: number;
  /** Who to ask for (a vendor you typed in) */
  contactName?: string;
};

export type Project = {
  id: string;
  /** PR-####: shown only once a vendor is chosen */
  ref: string;
  title: string;
  /** Still a quote request: no vendor chosen yet (or it was declined before one was) */
  isQuote: boolean;
  /** The quote request behind it (Q-####); none for a project that skipped quotes */
  quoteRef?: string;
  source: 'sample' | 'quote' | 'saved';
  stage: ProjectStage;
  phase: number;
  status: string;
  tone: StatusTone;
  /** One line on what's next ("Bluequail Air · Thu Nov 20, 8–10 AM") */
  next: string;
  closed: boolean;
  upkeep: boolean;
  /** Added with a vendor you'd picked, no quote */
  added: boolean;
  /** Its vendor isn't on HouseCue: it's Tracking Only until they join and accept the job (_project-outside.tsx) */
  outside: boolean;
  /** You typed the vendor in; they've since joined, unless it's still `outside` */
  joined: boolean;
  /** You pay them yourself: not on HouseCue, or joined and the price isn't on hold yet */
  payDirect: boolean;
  description: string;
  room: string;
  category: string;
  priority: 'High' | 'Normal' | 'Low';
  reported: string;
  needBy?: string;
  triage?: string;
  attachments: string;
  /** Review change (simpler Request Quotes): what you told vendors on the form (your own requests) */
  priorities: string[];
  links: TaskLink[];
  homeTimes: string[];
  /** The same as times to check a visit against; your usual ones when the request didn't say */
  home?: HomeTimes;
  visitNotes?: string;
  /** What you told your agent about the job */
  facts: Fact[];
  extras?: string;
  /** You handle the request yourself: no agent picks, advice or follow-ups */
  selfRun: boolean;
  declineReason?: string;
  homeId: string;
  pro?: ProDetails;
  visit?: { when: string; kind: 'Estimate' | 'Repair' | 'Upkeep'; status: 'Booked' | 'On the way' | 'On site' | 'Done' | 'Missed'; /** Before it moved */ was?: string };
  quotes: ProjectQuote[];
  quotesDue?: string;
  quotesAsked: number;
  /** The Agent's line on the quotes */
  agentNote?: string;
  /** Budget before a price is agreed: "Up to $200", "$80–$140 estimated" */
  budget?: string;
  price?: number;
  scope: ScopeItem[];
  changeOrders: ChangeOrder[];
  /** The price with the changes you approved */
  total: number;
  /** How it's split for review and payment, once you agreed; empty is one payment at the end */
  sections: Section[];
  /** `due`: what signing off pays; `logged`: what you paid them yourself, outside HouseCue */
  money: { due: number; logged: number; events: MoneyEvent[]; method: string; paidToPro: number; held: number; holdback?: { amount: number; until: string }; fee: number; frozen?: boolean };
  invoice?: { no: string; date: string; lines: { label: string; amount: number }[]; total: number; status: 'Paid' | 'Part paid' | 'Due when you sign off' | 'Frozen' };
  warranty?: { label: string; until: string };
  photos: ProjectPhoto[];
  files: ProjectFile[];
  history: HistoryEvent[];
  /** What you've confirmed on the quote, newest first: details shared, estimate visits, the final choice */
  confirmations: { id: string; date: string; title: string; detail?: string }[];
  /** What you did here this visit */
  mine: ProjectState;
  rated?: number;
};

export { setProjectState, useProjectStates };

/* ---------------- Sample facts ---------------- */

const money = (n: number) => `$${n.toLocaleString('en-US')}`;
export { money as projectMoney };
const priceOf = (s?: string) => {
  const m = s?.match(/\$([\d,]+)/);
  return m ? Number(m[1].replace(/,/g, '')) : undefined;
};
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** The price each pro quoted on the sample jobs (was C18's OWNER_QUOTES) */
const SAMPLE_QUOTES: Record<string, Record<string, number>> = {
  ac: { 'Bluequail Air': 189, 'Desert Air Co.': 225, 'Zephyrline HVAC': 249 },
  'window-lock': { 'Copper State Locksmith': 145 },
  'ra-patio-door': { 'Valley Fix-It': 180, 'Copper State Locksmith': 215 },
  'ra-faucet': { 'Sonoran Plumbing Co.': 125, 'Roadrunner Rooter': 160 },
  'ra-disposal': { 'Saguaro Appliance Repair': 120, 'Roadrunner Rooter': 145 },
  'bath-fan': { 'Copperwick Pipe Co.': 120, 'Camelback Electric': 150 },
};

/** What HouseCue has checked about each pro (invented); pros not listed are licensed, insured and background-checked */
type ProFacts = Partial<Omit<ProDetails, 'trust'>> & { trust?: Partial<Trust>; nearby?: number; revisedFrom?: number };
const PRO_FACTS: Record<string, ProFacts> = {
  'Zephyrline HVAC': { city: 'Phoenix', reviews: 312, rating: 4.8, tier: 'Preferred', since: 'On HouseCue since 2022', nearby: 3, trust: { licenseNo: 'ROC 312904' } },
  'Saguaro Air Pros': { city: 'Glendale', reviews: 140, rating: 4.6, tier: 'Approved', since: 'On HouseCue since 2024', nearby: 1, trust: { insurance: false, insuranceNote: 'Not yet verified' } },
  'Mesa Comfort Co.': { city: 'Mesa', reviews: 96, rating: 4.5, tier: 'Preferred', since: 'On HouseCue since 2023', nearby: 2, revisedFrom: 285 },
  'Desert Peak Cooling': { city: 'Phoenix', reviews: 38, rating: 4.6, tier: 'Approved', since: 'New on HouseCue · Oct 2026', trust: { background: 'running', insurance: false, insuranceNote: 'Not yet verified' } },
  'Ocotillo Air Repair': { city: 'Tempe', reviews: 22, rating: 4.4, tier: 'Provisional', inNetwork: false, since: 'Not on HouseCue · public reviews', trust: { background: 'none', complaints: false, insurance: false, insuranceNote: 'Not yet verified' } },
  'Bluequail Air': { city: 'Phoenix', reviews: 208, rating: 4.8, tier: 'Preferred', since: 'On HouseCue since 2022', nearby: 4 },
  'Desert Air Co.': { city: 'Phoenix', reviews: 117, rating: 4.6, tier: 'Approved', since: 'On HouseCue since 2023', nearby: 1 },
  'Sonoran Plumbing Co.': { city: 'Phoenix', reviews: 264, rating: 4.8, tier: 'Preferred', since: 'On HouseCue since 2022', nearby: 5 },
  'Roadrunner Rooter': { city: 'Phoenix', reviews: 88, rating: 4.6, tier: 'Approved', since: 'On HouseCue since 2024', nearby: 1 },
  'Copperwick Pipe Co.': { city: 'Phoenix', reviews: 189, rating: 4.7, tier: 'Preferred', since: 'On HouseCue since 2022', nearby: 3 },
  'Camelback Electric': { city: 'Phoenix', reviews: 231, rating: 4.9, tier: 'Preferred', since: 'On HouseCue since 2021', nearby: 2 },
  'Valley Fix-It': { city: 'Phoenix', reviews: 74, rating: 4.4, tier: 'Approved', since: 'On HouseCue since 2024', nearby: 2 },
  'Copper State Locksmith': { city: 'Phoenix', reviews: 61, rating: 4.7, tier: 'Approved', since: 'On HouseCue since 2023', nearby: 1 },
  'Saguaro Appliance Repair': { city: 'Tucson', reviews: 133, rating: 4.7, tier: 'Preferred', since: 'On HouseCue since 2022', nearby: 1 },
  'Valley 24/7 Plumbing': { city: 'Phoenix', reviews: 156, rating: 4.5, tier: 'Preferred', since: 'On HouseCue since 2023', nearby: 2 },
  'Spring Masters AZ': { city: 'Phoenix', reviews: 98, rating: 4.7, tier: 'Preferred', since: 'On HouseCue since 2023', nearby: 2 },
  'Overhead Pros': { city: 'Scottsdale', reviews: 57, rating: 4.4, tier: 'Approved', since: 'On HouseCue since 2024' },
  'Bright Line Electric': { city: 'Phoenix', reviews: 69, rating: 4.6, tier: 'Approved', since: 'On HouseCue since 2024', nearby: 1 },
};
/** The pros who quote on the sample requests */
export const QUOTING_PROS = Object.keys(PRO_FACTS);
const TRADE_OF: Record<string, string> = { HVAC: 'Heating and cooling' };

/** Every job a pro has finished for the homeowner (the sample jobs' and Pros You've Hired), newest first; none for a new one */
export const jobsDoneBy = (pro: string): { title: string; when: string }[] =>
  isNewUser('homeowner')
    ? []
    : [
        ...HIRED.filter((h) => !h.active && PROS[h.pro].name === pro).map((h) => ({ title: h.work, when: h.when })),
        ...OTHER_JOBS.filter((j) => j.stage === 'done' && j.facts.find(([l]) => l === 'Pro')?.[1] === pro).map((j) => ({ title: j.title, when: j.when.replace(/^\w+ (?=[A-Z])/, '') })),
        ...OWNER_PAST_JOBS.filter((j) => j.vendor === pro).map((j) => ({ title: j.title, when: j.next.replace(/^\w+ (?=[A-Z])/, '') })),
      ];
const jobsWithYou = (pro: string) => jobsDoneBy(pro).length;
/** One of your favorites (Find a Pro) */
export const isFavorite = isStarred;
/** On a sample request, the ones you'd know are the ones you picked */
const likelyBy = (pro: string): AskedBy => (jobsWithYou(pro) || isFavorite(pro) ? 'you' : 'agent');

function trustOf(pro: string, tier: QuoteTier): Trust {
  const f: Partial<Trust> = PRO_FACTS[pro]?.trust ?? {};
  const n = hash(pro) % 900000;
  return {
    license: f.license ?? true,
    licenseNo: f.licenseNo ?? `ROC ${300000 + n}`,
    insurance: f.insurance ?? true,
    insuranceNote: f.insuranceNote ?? `$1M liability · to ${tier === 'Provisional' ? 'Feb' : 'Aug'} 2027`,
    background: f.background ?? 'clear',
    complaints: f.complaints ?? true,
  };
}

export function proDetails(name: string): ProDetails {
  const domain = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '')}.example.com`;
  const info = PRO_INFO[name];
  const f = PRO_FACTS[name] ?? {};
  // Find a Pro's own details for one with no others
  const found = Object.values(PROS).find((p) => p.name === name);
  const tier = f.tier ?? 'Approved';
  const trade = info?.trade ?? f.trade ?? found?.trade ?? 'Home services';
  return {
    name,
    trade: TRADE_OF[trade] ?? trade,
    rating: f.rating ?? info?.rating ?? found?.rating ?? (43 + (hash(name) % 6)) / 10,
    reviews: f.reviews ?? found?.reviews ?? 40 + (hash(name) % 160),
    phone: info?.phone ?? `602-555-0${100 + (hash(name) % 99)}`,
    email: `office@${domain}`,
    website: domain,
    city: f.city ?? 'Phoenix',
    tier,
    inNetwork: f.inNetwork ?? true,
    trust: trustOf(name, tier),
    since: f.since ?? 'On HouseCue since 2023',
    replies: tier === 'Preferred' ? 'Usually replies within an hour' : 'Usually replies the same day',
    jobsWithYou: jobsWithYou(name),
  };
}

/* ---------------- The work: what each kind of project involves ---------------- */

/** Changing a filter: a few steps, whether a pro does it or you do */
const FILTER: [RegExp, string[]] = [/\b(furnace|air|ac|a\/c|hvac) filter/i, ['Turn the system off at the thermostat', 'Take out the old filter and check its size', 'Slide in the new one, arrow pointing the way the air flows', 'Write today’s date on the edge', 'Turn it back on: air flows and the panel is shut']];
const SCOPES: [RegExp, string[]][] = [
  [/water heater/i, ['Turn off the gas and the cold water in', 'Drain and flush until the water runs clear', 'Check the anode rod', 'Refill, relight and check for leaks']],
  [/faucet/i, ['Shut off the water under the sink', 'Tighten the faucet’s mounting nut', 'Replace the worn base gasket', 'Check both supply lines for drips', 'Run the water 5 minutes; the cabinet stays dry']],
  // Before the heating and cooling repair below, which “furnace” would match
  FILTER,
  [/\bac\b|cooling|hvac|furnace|heat pump/i, ['Check the thermostat, filter and breaker', 'Test the capacitor and contactor', 'Replace the failed part (quoted: run capacitor)', 'Check the refrigerant pressure', 'Rinse the outdoor coil', 'Vents blow under 60°F after 15 minutes']],
  [/bath(room)? fan/i, ['Take off the cover and the old motor', 'Fit the new motor', 'Check the duct to the roof is clear', 'Test on high and low: quiet, no rattle']],
  [/closet/i, ['Lift the door back onto its track', 'Replace the worn roller', 'Adjust it so it glides and closes flush']],
  [/front door/i, ['Find where the door rubs', 'Tighten or shim the top hinge', 'Plane and seal the top edge if needed', 'Door closes and latches with one hand']],
  [/disposal/i, ['Turn off power at the switch and breaker', 'Free the jammed flywheel from below', 'Reset the motor', 'Test with cold water running: no hum']],
  [/window/i, ['Take out the broken latch', 'Fit a new latch and keeper', 'Window locks, unlocks and opens smoothly']],
  [/slider|patio door/i, ['Clean the track', 'Replace both rollers', 'Adjust the height so it slides easily', 'Door locks properly']],
  [/garage/i, ['Release the spring tension safely', 'Replace both torsion springs', 'Oil the rollers and hinges', 'Balance the door and test the auto-reverse']],
  [/ceiling fan/i, ['Check the box is fan-rated (replace if not)', 'Assemble and hang the fan', 'Wire it to the wall switch', 'Balance the blades and test every speed']],
  [/sink|leak|drain|toilet|pipe/i, ['Find the leak and show you', 'Replace the worn part', 'Tighten every joint', 'Run the water 5 minutes; no drips']],
  [/smoke/i, ['Test each alarm', 'Replace batteries or alarms past their date', 'Test them all together']],
  [/gutter|roof/i, ['Clear the gutters and downspouts', 'Check the roof line for damage', 'Flush the downspouts', 'Send before and after photos']],
  [/pest/i, ['Treat the outside perimeter', 'Treat entry points inside', 'Note anything that needs fixing']],
];
const DEFAULT_SCOPE = ['Find the cause and confirm it with you', 'Make the repair', 'Test that it works', 'Clean up and take old parts away'];
export const scopeFor = (title: string) => SCOPES.find(([re]) => re.test(title))?.[1] ?? DEFAULT_SCOPE;

/** What a quote covers and leaves out, by trade */
const INCLUDES: [RegExp, { includes: string[]; excludes: string[]; duration: string }][] = [
  [/HVAC|cooling|heat/i, { includes: ['Diagnosis', 'Labor to repair', 'Run capacitor if needed', 'Coil rinse'], excludes: ['Refrigerant top-up (billed by the pound)', 'Compressor or fan motor'], duration: '1–2 hours' }],
  [/Plumb/i, { includes: ['Labor', 'Gaskets and washers', 'Leak test'], excludes: ['A new faucet or fixture', 'Wall or cabinet repair'], duration: '1 hour' }],
  [/Electric/i, { includes: ['Labor', 'Wire nuts and box hardware', 'Safety test'], excludes: ['Drywall patching', 'Permit (if needed)'], duration: '1–2 hours' }],
  [/Lock|Door|Handyman|Garage/i, { includes: ['Labor', 'Standard hardware', 'Haul away old parts'], excludes: ['Custom or keyed hardware', 'Paint touch-up'], duration: '1 hour' }],
  [/Appliance/i, { includes: ['Diagnosis', 'Labor', 'Test run'], excludes: ['A replacement unit'], duration: '1 hour' }],
];
const coverFor = (trade: string) => INCLUDES.find(([re]) => re.test(trade))?.[1] ?? { includes: ['Labor', 'Materials listed', 'Clean-up'], excludes: ['Anything not listed'], duration: '1–2 hours' };

function linesFor(price: number, trade: string): { label: string; amount: number }[] {
  const trip = price >= 150 ? 49 : 0;
  const parts = Math.round((price - trip) * (/Plumb|HVAC|cooling|Electric/i.test(trade) ? 0.35 : 0.25));
  return [
    ...(trip ? [{ label: 'Trip and diagnosis', amount: trip }] : []),
    { label: 'Parts and materials', amount: parts },
    { label: 'Labor', amount: price - trip - parts },
  ];
}

function makeQuote(projectId: string, pro: string, status: QuoteState, price: number | undefined, opts: { tier?: QuoteTier; earliest?: string; validUntil?: string; note?: string; trade?: string; askedBy?: AskedBy; asked?: string } = {}): ProjectQuote {
  const d = proDetails(pro);
  // Joined because you recommended them: no HouseCue rating yet
  const isNew = opts.askedBy === 'recommended';
  const tier = isNew ? 'Provisional' : (opts.tier ?? d.tier);
  const trade = opts.trade ?? d.trade;
  const cover = coverFor(trade);
  const months = tier === 'Preferred' ? 12 : tier === 'Approved' ? 6 : 3;
  return {
    id: `${projectId}:${pro}`,
    pro,
    trade,
    status,
    price,
    revisedFrom: PRO_FACTS[pro]?.revisedFrom,
    tier,
    inNetwork: d.inNetwork,
    earliest: notPast(opts.earliest),
    validUntil: opts.validUntil,
    rating: isNew ? undefined : d.rating,
    reviews: isNew ? undefined : d.reviews,
    city: d.city,
    nearbyJobs: PRO_FACTS[pro]?.nearby,
    jobsWithYou: d.jobsWithYou,
    askedBy: opts.askedBy ?? likelyBy(pro),
    asked: opts.asked,
    trust: tier === d.tier ? d.trust : trustOf(pro, tier),
    lines: price ? linesFor(price, trade) : [],
    includes: cover.includes,
    excludes: hash(pro) % 3 === 0 ? [...cover.excludes, 'After-hours visits'] : cover.excludes,
    warranty: months === 12 ? '1 year parts and labor' : months === 6 ? '6 months labor' : '90 days labor',
    warrantyMonths: months,
    duration: cover.duration,
    deposit: d.inNetwork ? 'None · held on your card, paid when you sign off' : '25% up front, outside HouseCue’s hold',
    payment: d.inNetwork ? 'Through HouseCue' : 'Paid to the pro directly',
    note: opts.note,
  };
}

/* ---------------- Building a project ---------------- */

const PHASE_OF: Record<ProjectStage, number> = {
  approval: 0,
  'waiting-tenant': 0,
  quoting: 1,
  'quotes-ready': 1,
  scheduled: 2,
  'needs-access': 2,
  'in-progress': 3,
  'sign-off': 4,
  done: 5,
  disputed: 4,
  declined: 0,
};
const STAGE_STATUS: Record<ProjectStage, { label: string; tone: StatusTone }> = {
  approval: { label: 'Needs your OK', tone: 'warning' },
  'waiting-tenant': { label: 'Waiting on you', tone: 'warning' },
  quoting: { label: 'Getting quotes', tone: 'info' },
  'quotes-ready': { label: 'Ready to compare', tone: 'success' },
  scheduled: { label: 'Visit booked', tone: 'info' },
  'needs-access': { label: 'Visit missed', tone: 'warning' },
  'in-progress': { label: 'Pro on site', tone: 'info' },
  'sign-off': { label: 'Check the work', tone: 'warning' },
  done: { label: 'Done', tone: 'success' },
  disputed: { label: 'Payment frozen', tone: 'danger' },
  declined: { label: 'Declined', tone: 'neutral' },
};

type Base = {
  id: string;
  title: string;
  stage: ProjectStage;
  /** Booked without asking for quotes (Book Again) */
  direct?: boolean;
  /** Added with a vendor you'd picked (Add Project); `outside`: one not on HouseCue, reached at `contact` */
  added?: boolean;
  outside?: boolean;
  contact?: { name?: string; phone?: string; email?: string };
  source: Project['source'];
  details: TenantJobDetails;
  vendor?: string;
  when?: string;
  next: string;
  price?: number;
  budget?: string;
  triage?: string;
  quotes: ProjectQuote[];
  quotesAsked: number;
  quotesDue?: string;
  agentNote?: string;
  paidOn?: string;
  upkeep: boolean;
  needBy?: string;
  /** On a sample request; a saved one has its own */
  priorities?: string[];
  facts?: Fact[];
  /** The saved request itself (what was put in the form) */
  request?: OwnerJob;
};
/** When you wanted a sample project finished by */
const SAMPLE_NEED: Record<string, string> = { ac: '2026-11-21', 'ra-front-door': '2026-11-19', 'ra-faucet': '2026-11-20', 'smoke-test': '2026-12-01' };
/** How a sample's pro split the work */
const SAMPLE_SECTIONS: Record<string, WorkSection[]> = {
  'ra-front-door': [
    { id: 'hinge', name: 'Find It and Fix the Hinge', items: ['s0', 's1'], share: 40 },
    { id: 'edge', name: 'Top Edge and Final Fit', items: ['s2', 's3'], share: 60 },
  ],
};
/** A sample job from My projects (the shared sample jobs, the homeowner's past jobs) */
function fromSample(j: TenantJob): Base {
  const job = ownerWording(j);
  const other = OTHER_JOBS.find((o) => o.id === job.id);
  const report = reports.find((r) => r.id === job.id);
  const d: TenantJobDetails = TENANT_JOB_DETAILS[job.id] ?? {
    description: job.title,
    room: '—',
    category: (job.vendor ? PRO_INFO[job.vendor]?.trade : undefined) ?? 'General',
    attachments: 'None',
    reported: '—',
  };
  const stage = job.stage ?? 'approval';
  const fact = (label: string) => other?.facts.find(([l]) => l === label)?.[1];
  const price = priceOf(job.paid) ?? (other && /^\$\d/.test(other.cost) ? priceOf(other.cost) : undefined);
  const prices = SAMPLE_QUOTES[job.id] ?? {};
  const quoting = stage === 'quoting' || stage === 'quotes-ready';
  const bids = d.bids ?? (job.vendor && !quoting ? [{ pro: job.vendor, status: 'chosen' as const, opening: job.next }] : []);
  const quotes = bids.map((b) => makeQuote(job.id, b.pro, b.status, prices[b.pro] ?? (b.status === 'chosen' ? price : b.status === 'in' ? 150 + (hash(b.pro) % 60) : undefined), { earliest: b.opening, validUntil: quoting ? 'Nov 30' : undefined }));
  const upkeep = /^Planned by|care plan/i.test(d.reported);
  return {
    id: job.id,
    title: job.title,
    stage,
    source: 'sample',
    details: { ...d, reported: d.reported.replace('Planned by your landlord', 'Your care plan').replace(' (set by your landlord)', '').replace('your landlord asked for a photo', 'your agent asked for a photo'), description: d.description.replace(' (set by your landlord)', '') },
    vendor: job.vendor && job.vendor !== 'You' ? job.vendor : undefined,
    when: job.when ?? job.next,
    next: job.next,
    price,
    budget: price ? undefined : fact('Approved up to') ? `Up to ${fact('Approved up to')}` : fact('Estimate') ? `${fact('Estimate')} estimated` : report ? `${report.estimate} estimated` : undefined,
    triage: fact('Agent triage') ?? report?.triage,
    quotes,
    quotesAsked: Math.max(bids.length, quoting ? 3 : 0),
    quotesDue: d.bidsDue,
    agentNote: quoting ? `${bids.filter((b) => b.status === 'in').length} of ${Math.max(bids.length, 3)} pros have quoted${d.bidsDue ? `; the rest have until ${d.bidsDue}` : ''}.` : undefined,
    paidOn: job.paid?.split(' · ')[1] ?? (stage === 'done' ? job.next.replace(/^(Paid|Fixed|Done) /, '') : undefined),
    upkeep,
    needBy: SAMPLE_NEED[job.id],
  };
}

/** A sample quote request (Quotes, Q-####) */
function fromQuote(r: QuoteRequest): Base {
  const [item, what] = r.item.split(' · ');
  const trade = r.quotes[0]?.trade ?? (/roof/i.test(r.title) ? 'Roofing' : 'General');
  // The pros still to quote are in the work's own trade
  const others = prosForWork(`${r.title} ${item}`, null).outreach.map((o) => o.name).filter((n) => !r.quotes.some((q) => q.pro === n));
  const quotes = [
    ...r.quotes.map((q) => makeQuote(r.id, q.pro, 'in', q.price, { tier: q.tier, earliest: q.earliest, validUntil: r.expires, note: q.note, trade: q.trade })),
    ...Array.from({ length: Math.max(0, r.asked - r.quotes.length) }, (_, i) => makeQuote(r.id, others[i % others.length], 'waiting', undefined, { trade })),
  ];
  return {
    id: r.id,
    title: r.title,
    stage: r.status === 'Ready to Compare' || r.status === 'Expiring Soon' ? 'quotes-ready' : 'quoting',
    source: 'quote',
    details: { description: `${r.title}: ${what ?? item}`, room: item, category: trade, attachments: r.id === 'Q-3104' ? '1 photo of the thermostat' : '1 photo', reported: r.sent },
    next: r.status === 'Waiting for Quotes' ? `${r.quotes.length} of ${r.asked} quoted · due Nov 20` : `Quotes expire ${r.expires}`,
    quotes,
    quotesAsked: r.asked,
    quotesDue: r.status === 'Waiting for Quotes' ? 'Fri, Nov 20' : undefined,
    agentNote: r.agent,
    priorities: r.priorities,
    facts: r.facts,
    upkeep: /upkeep/i.test(r.item),
  };
}

/** The kinds of work picked on the request (not Other) */
const kindsOf = (j?: OwnerJob) => (j?.kinds ?? (j?.category ? [j.category] : [])).filter((k) => k !== 'Other');
/** What the request said when it was sent: changing it later doesn't change who was asked */
const sentAs = (j: OwnerJob) => j.sentAs ?? { title: j.title, item: j.item, kinds: kindsOf(j) };

/** Saved from Request Quotes: finding pros (the Agent's outreach) or booked */
function fromSaved(j: OwnerJob): Base {
  // Chosen on the quote's page: buildProject books it from that quote, so its price and the other quotes stay
  const booked = j.stage === 'booked' && !getProjectState(j.id).chosen;
  // Who's asked: the vendors you ticked, then (your agent handling it) new ones in this kind of work for the rest of the
  // quotes you wanted; about half have answered. A request with no number asks the agent's usual list
  const kinds = kindsOf(j);
  const sent = sentAs(j);
  const usual = prosForKinds(`${sent.title} ${sent.item}`, j.task ?? null, sent.kinds).outreach;
  const picked = j.askPros ?? [];
  const more = usual.filter((o) => !picked.includes(o.name)).slice(0, !j.howMany ? 0 : Math.max(0, j.howMany - picked.length));
  const total = picked.length + more.length;
  const priced = usual.filter((o) => o.quote);
  const asked: Outreach[] = !j.howMany
    ? usual
    : [...picked.map((name) => ({ name, o: usual.find((x) => x.name === name) })), ...more.map((o) => ({ name: o.name, o }))].map(({ name, o }, i) => {
        const from = o ?? usual[i % usual.length];
        // The sample pro answers from their own side (V10); Quotes Arrive answers for them
        const quote = name !== PRO_NAME && i < Math.min(3, Math.ceil(total / 2)) ? priced[i % priced.length].quote : undefined;
        const trade = proDetails(name).trade;
        return { ...from, id: name, name, trade: trade === 'Home services' ? from.trade : trade, status: quote ? 'Quoted' : 'No reply', quote, why: undefined };
      });
  const selfRun = j.agent === false;
  const attached = [j.photos?.length && `${j.photos.length} photo${j.photos.length === 1 ? '' : 's'}`, j.video && '1 video', j.sound && '1 sound'].filter(Boolean).join(', ');
  const fromOutreach = asked.map((o) =>
    makeQuote(j.id, o.name, o.status === 'Quoted' ? 'in' : 'waiting', o.quote?.price, { earliest: o.quote?.earliest, validUntil: 'Nov 30', trade: o.trade === 'hvac' || !o.trade ? undefined : o.trade, note: o.why, askedBy: selfRun || picked.includes(o.name) ? 'you' : 'agent' }),
  );
  return {
    id: j.id,
    title: j.title,
    stage: booked ? 'scheduled' : fromOutreach.some((q) => q.status === 'in') ? 'quotes-ready' : 'quoting',
    source: 'saved',
    details: { description: j.description || j.title, room: [j.room === 'not-sure' ? '' : j.room, j.item].filter(Boolean).join(' · ') || '—', category: (kinds.length ? listJoin(kinds) : fromOutreach[0]?.trade) ?? 'General', attachments: attached || 'None', reported: 'Today' },
    vendor: booked ? j.proName : undefined,
    when: booked ? (j.visit ?? (j.added ? undefined : 'Visit booked')) : undefined,
    next: booked ? `${j.proName ?? 'Your pro'} · ${j.visit ?? (j.added ? 'visit not set yet' : 'visit booked')}` : selfRun ? 'Sent to the vendors you picked' : 'Your agent is asking pros near you',
    request: j,
    budget: j.budget,
    quotesDue: j.howMany && !booked ? quotesDueText(j) : undefined,
    direct: j.direct,
    added: j.added,
    outside: j.outside,
    contact: { name: j.contactName, phone: j.phone ?? (j.contact?.includes('@') ? undefined : j.contact), email: j.email ?? (j.contact?.includes('@') ? j.contact : undefined) },
    quotes: !booked
      ? fromOutreach
      : [
          makeQuote(j.id, j.proName ?? 'Your pro', 'chosen', j.added ? j.price : (j.price ?? asked.find((o) => o.name === j.proName)?.quote?.price ?? 165), { earliest: j.visit }),
          ...(j.direct ? [] : fromOutreach.filter((q) => q.status === 'in' && q.pro !== j.proName).map((q) => ({ ...q, status: 'not-chosen' as const }))),
        ],
    quotesAsked: booked && j.direct ? 0 : asked.length,
    agentNote: booked || selfRun ? undefined : `Your agent asked ${picked.length && more.length ? `${picked.length} you picked and ${more.length} new ${more.length === 1 ? 'one' : 'ones'}` : picked.length ? `the ${asked.length} vendor${asked.length === 1 ? '' : 's'} you chose` : `${asked.length} pros near you`}; ${fromOutreach.filter((q) => q.status === 'in').length} ${fromOutreach.filter((q) => q.status === 'in').length === 1 ? 'has' : 'have'} quoted. The rest usually reply within a day.`,
    upkeep: false,
    needBy: j.needBy || undefined,
  };
}

/** Every project id the page can open, in the homeowner's lists */
export function findProjectBase(id: string, ownerJobs: TenantJob[]): Base | undefined {
  const q = QUOTE_REQUESTS.find((r) => r.id === id);
  if (q) return fromQuote(q);
  const j = [...ownerJobs, ...OWNER_PAST_JOBS].find((x) => x.id === id);
  if (j) return fromSample(j);
  const saved = getOwnerJob(id);
  if (saved && saved.stage !== 'draft') return fromSaved(saved);
  return undefined;
}

/** Applies what you did this visit, then fills in the work, money, documents and history */
export function buildProject(b: Base, mine: ProjectState): Project {
  let stage = b.stage;
  let quotes = b.quotes;
  let vendor = b.vendor;
  let when = b.when;
  let next = b.next;
  // The vendor fell through: it's a quote again, with every quote open
  if (mine.requote) {
    stage = 'quotes-ready';
    vendor = undefined;
    when = undefined;
    next = 'Reopened by you: pick another vendor';
    quotes = quotes.map((q) => (q.status === 'chosen' || q.status === 'not-chosen' ? { ...q, status: 'in' as const } : q));
  }
  if (mine.declined) stage = 'declined';
  else if (mine.reopened && stage === 'declined') stage = 'approval';
  if (mine.approved && (stage === 'approval' || stage === 'waiting-tenant')) {
    stage = 'quoting';
    next = 'Your agent is asking 3 pros near you';
    if (!quotes.length) quotes = prosForWork(b.title, null).outreach.slice(0, 3).map((o) => makeQuote(b.id, o.name, 'waiting', undefined, { trade: b.details.category }));
  }
  if (mine.invited?.length) quotes = [...quotes, ...mine.invited.map((p) => makeQuote(b.id, p.name, 'waiting', undefined, { trade: [proDetails(p.name).trade].find((t) => t !== 'Home services') ?? kindsOf(b.request)[0] ?? b.details.category, askedBy: p.by ?? 'you', asked: 'Today' }))];
  // One you recommended is asked once they've joined
  quotes = [...quotes, ...(mine.recommended ?? []).filter((r) => r.joined).map((r) => makeQuote(b.id, r.name, 'waiting', undefined, { trade: r.trade, askedBy: 'recommended', asked: 'Today' }))];
  if (mine.passed?.length) quotes = quotes.filter((q) => !mine.passed!.includes(q.pro));
  if (mine.came?.length) {
    const mid = adviceFor(b.title, b.details.description).range;
    quotes = quotes.map((q) => (q.status === 'waiting' && mine.came!.includes(q.pro) ? { ...makeQuote(b.id, q.pro, 'in', mid[0] + (hash(q.pro) % (mid[1] - mid[0])), { earliest: 'Fri, Nov 20', validUntil: 'Nov 30', trade: q.trade, askedBy: q.askedBy, asked: q.asked }) } : q));
  }
  // What the sample pro sent from their side (V10)
  const own = sentQuote(b.id);
  if (own)
    quotes = quotes.map((q) =>
      q.pro === PRO_NAME
        ? { ...q, status: q.status === 'waiting' ? ('in' as const) : q.status, price: own.price, revisedFrom: own.from, lines: own.lines, includes: own.includes, excludes: own.excludes, earliest: own.earliest, warranty: own.warranty, warrantyMonths: own.warrantyMonths, sections: own.sections, payment: own.sections?.length ? `Through HouseCue, in ${own.sections.length} parts, each after you check it: ${splitText(own.sections)}` : q.payment, note: own.note, validUntil: q.validUntil ?? 'Nov 30' }
        : q,
    );
  quotes = quotes.map((q) => (mine.declinedQuotes?.includes(q.pro) && q.status === 'in' ? { ...q, status: 'declined' as const } : q));
  // Ready once every pro asked has answered, or the sample says so; back to waiting when no quote is left
  if (stage === 'quoting' && (mine.came?.length || own)) stage = 'quotes-ready';
  if (stage === 'quotes-ready' && !quotes.some((q) => q.status === 'in' || q.status === 'chosen') && !mine.chosen) stage = 'quoting';
  if (QUOTE_STAGES.includes(stage) && !mine.chosen) vendor = undefined;
  if (mine.chosen) {
    quotes = quotes.map((q) => (q.pro === mine.chosen ? { ...q, status: 'chosen' as const } : q.status === 'in' ? { ...q, status: 'not-chosen' as const } : q));
    vendor = mine.chosen;
    if (stage === 'quoting' || stage === 'quotes-ready') stage = 'scheduled';
  }
  if (mine.booked && vendor) {
    when = mine.booked.when;
    next = `${vendor} · ${mine.booked.when}`;
    if (stage === 'needs-access') stage = 'scheduled';
  }
  if (when) when = realDay(when);
  // The work, as the pro reports it
  if (vendor && mine.work?.started && ['scheduled', 'needs-access'].includes(stage)) stage = 'in-progress';
  if (mine.work?.finished && stage === 'in-progress') stage = 'sign-off';
  if (mine.fixed && stage === 'disputed') stage = 'sign-off';
  if (mine.signedOff && stage === 'sign-off') stage = 'done';
  // Reported while they're still working: the rest of the work isn't done
  const early = !!mine.problem && !mine.fixed && stage === 'in-progress';
  if (mine.problem && !mine.fixed && (stage === 'sign-off' || early)) stage = 'disputed';
  if (mine.cancelled) stage = 'declined';
  // A quote until a vendor is chosen; a project that never asked for quotes has no Q number
  const isQuote = QUOTE_STAGES.includes(stage) || (stage === 'declined' && !vendor);
  const quoteRef = !b.direct && (isQuote || b.source !== 'sample' || !!mine.chosen || !!mine.requote || b.quotes.length > 1) ? quoteRefOf(b.id) : undefined;

  const chosenQuote = quotes.find((q) => q.status === 'chosen');
  const price = chosenQuote?.price ?? b.price;
  // Its trade as on its quote, when the pro isn't one we list
  const known = vendor ? proDetails(vendor) : undefined;
  // A vendor you typed in: only what you told us, nothing HouseCue has checked. Once they've joined and accepted the job
  // it's a full project; what's paid through HouseCue starts when you put the price on hold
  const joined = !!b.outside && mine.network === 'in';
  const outside = !!b.outside && !joined;
  const payDirect = !!b.outside && !(joined && mine.protect);
  /** Nothing about the work comes from the pro: only what you add yourself */
  const yours = outside || !!mine.doneDirect;
  const typed: ProDetails | undefined =
    known && b.outside
      ? {
          ...known,
          trade: kindsOf(b.request)[0] ?? known.trade,
          rating: undefined,
          reviews: 0,
          phone: b.contact?.phone ?? '',
          email: b.contact?.email ?? '',
          contactName: b.contact?.name,
          website: '',
          city: '',
          tier: 'Provisional',
          inNetwork: joined,
          since: joined ? 'Joined HouseCue today' : 'Added by you',
          replies: '',
          jobsWithYou: 0,
          trust: joined ? known.trust : { license: false, insurance: false, background: 'none', complaints: false },
        }
      : undefined;
  const pro = typed ?? (known && { ...known, trade: known.trade === 'Home services' ? (quotes.find((q) => q.pro === vendor)?.trade ?? known.trade) : known.trade });
  const back = backOn(b.id, stage, mine);
  const status = back ? { label: 'Back later', tone: 'info' as StatusTone } : mine.problem && stage === 'disputed' ? { label: 'Problem reported', tone: 'danger' as StatusTone } : mine.cancelled ? { label: 'Cancelled', tone: 'neutral' as StatusTone } : b.added && stage === 'scheduled' && !when ? { label: 'Visit not set', tone: 'neutral' as StatusTone } : mine.work?.way && stage === 'scheduled' ? { label: 'On the way', tone: 'info' as StatusTone } : STAGE_STATUS[stage];
  if (mine.signedOff) next = mine.doneDirect ? 'Marked done by you today' : 'Signed off and paid today';
  if (mine.cancelled) next = mine.toTask ? 'Yours to do now, as a task' : 'Cancelled by you today';
  if (mine.declined) next = 'Declined by you just now';
  if (mine.approved && stage === 'quoting' && !mine.chosen) next = 'Approved by you just now · your agent is asking pros';

  // The work: what the chosen quote covers, ticked off by the pro as they go
  const proDoneAll = stage === 'sign-off' || stage === 'done' || (stage === 'disputed' && !early);
  const working = stage === 'in-progress' || early;
  const scope: ScopeItem[] = scopeFor(b.title).map((text, i, all) => ({
        id: `s${i}`,
        text,
        proDone: yours ? undefined : proDoneAll ? (stage === 'done' && !mine.signedOff ? (b.paidOn ?? 'before you signed off') : mine.work ? 'Today' : 'Yesterday') : working && ((b.stage === 'in-progress' && i < Math.ceil(all.length / 2)) || mine.work?.done?.[`s${i}`]) ? 'Today' : undefined,
        // As the pro sent it; on a sample, the first, third and last have one
        photo: yours ? !!mine.myPhotos?.[`s${i}`] : mine.proof?.[`s${i}`] === 'sent' || (mine.work?.done?.[`s${i}`]?.photo ?? ((proDoneAll || working) && (i === 0 || i === all.length - 1 || i === 2))),
        verifiedOn: stage === 'done' && !mine.signedOff ? b.paidOn : undefined,
      }));
  if (!yours)
    for (const { id, text } of mine.plan?.items ?? []) {
      const did = mine.work?.done?.[id];
      scope.push({ id, text, added: true, proDone: did || proDoneAll ? 'Today' : undefined, photo: mine.proof?.[id] === 'sent' || !!did?.photo });
    }

  // A change order on the front door: the pro found the top edge swollen
  const changeOrders: Project['changeOrders'] = [...(b.id === 'ra-front-door' ? [{ label: 'Plane and reseal the top edge', amount: 35, why: 'The top edge has swollen, and that’s where it rubs.' }] : []), ...(mine.extra ?? [])].map((c) => {
    const pushed = mine.pushed?.[c.label];
    return { ...c, amount: pushed?.amount ?? c.amount, was: pushed?.amount !== undefined && pushed.amount !== c.amount ? c.amount : undefined, asked: !!pushed, reply: pushed?.reply, status: mine.changes?.[c.label] ?? 'Waiting on you' };
  });

  // Extra work you approved is on the checklist, so you verify it like the rest
  if (!yours)
    for (const c of changeOrders.filter((x) => x.status === 'Approved')) {
      const id = `x:${c.label}`;
      const did = mine.work?.done?.[id];
      scope.push({ id, text: c.label, extra: c.amount, proDone: did || proDoneAll ? 'Today' : undefined, photo: mine.proof?.[id] === 'sent' || !!did?.photo });
    }

  // Money: held on your card when you book, paid to the pro when you sign off (90% now, 10% after 30 days)
  const method = mine.card ?? 'Visa ending 4242';
  const total = (price ?? 0) + changeOrders.filter((c) => c.status === 'Approved').reduce((s, c) => s + c.amount, 0);
  // Sections you approved are paid as you go: 90% then, 10% with the rest of the last 10%
  const verified = new Set([...(mine.verified ?? []), ...scope.filter((s) => s.verifiedOn).map((s) => s.id)]);
  // What you paid them yourself isn't covered, and comes off what's held
  const logged = b.outside ? (mine.payments ?? []).reduce((n, x) => n + x.amount, 0) : 0;
  const owed = Math.max(0, total - logged);
  const sections = price && vendor && !yours && !payDirect ? sectionsNow(mine.plan?.sections ?? chosenQuote?.sections ?? SAMPLE_SECTIONS[b.id] ?? [], { scope, price: Math.max(0, price - logged), total: owed, verified, paid: mine.paid ?? [], done: stage === 'done' }) : [];
  const early90 = [...sections.filter((s) => mine.paid?.includes(s.id)), ...(sections.length ? [] : (mine.early ?? []).map((amount, i) => ({ id: `early${i}`, name: 'work you’d checked', amount })))].map((s) => ({ ...s, now: Math.round(s.amount * 0.9), fee: Math.round(s.amount * 0.05) }));
  const gross = early90.reduce((n, s) => n + s.amount, 0);
  const paidNow = early90.reduce((n, s) => n + s.now, 0);
  const paidFees = early90.reduce((n, s) => n + s.fee, 0);
  const due = Math.max(0, owed - gross);
  const events: MoneyEvent[] = [];
  let paidToPro = 0;
  let held = 0;
  let holdback: Project['money']['holdback'];
  const fee = price ? Math.round(owed * 0.05) : 0;
  const bookedOn = stage === 'done' ? shiftLabel(b.paidOn, -7) : b.direct && b.source === 'saved' ? TODAY_LABEL : 'Nov 14';
  if (price && !payDirect && stage !== 'declined' && PHASE_OF[stage] >= 2) {
    events.push({ id: 'approved', date: mine.chosen ? TODAY_LABEL : bookedOn, title: `You approved ${money(price)}`, detail: b.direct ? `Agreed with ${vendor ?? 'the pro'}` : `${vendor ?? 'The pro'}’s quote`, amount: price, state: 'done' });
    if (logged) events.push({ id: 'logged', date: 'Before', title: `You paid ${money(logged)} yourself`, detail: 'Before payment protection started, so it isn’t covered', amount: logged, state: 'done' });
    const parts: MoneyEvent[] = early90.map((s) => ({ id: s.id, date: TODAY_LABEL, title: `${money(s.now - s.fee)} paid to ${vendor} for ${s.name}`, detail: `You approved it. That’s 90%, less HouseCue’s ${money(s.fee)} fee (paid by the pro, not you). The other ${money(s.amount - s.now)} waits until 30 days after the job.`, amount: s.now, state: 'done' }));
    if (stage === 'done' || mine.signedOff) {
      const paidDay = mine.signedOff ? TODAY_LABEL : (b.paidOn ?? 'Oct 28');
      const now = Math.round(owed * 0.9);
      const until = shiftLabel(paidDay, 30);
      const holdbackDone = !mine.signedOff && laterThanToday(until) === false;
      events.push({ id: 'hold', date: mine.chosen ? TODAY_LABEL : bookedOn, title: `Held on your ${method}`, detail: gross ? 'Charged as you approved the work' : 'Not charged until you sign off', amount: owed, state: 'done' });
      events.push(...parts);
      events.push({ id: 'charged', date: paidDay, title: `Charged ${gross ? 'the last ' : ''}${money(due)}`, detail: `You signed off · receipt sent by email`, amount: due, state: 'done' });
      events.push({ id: 'paid', date: paidDay, title: `${money(now - paidNow - (fee - paidFees))} paid to ${vendor}`, detail: `90% of ${gross ? 'the rest' : 'the price'}, less HouseCue’s ${money(fee - paidFees)} fee (paid by the pro, not you)`, amount: now - paidNow - (fee - paidFees), state: 'done' });
      events.push({ id: 'holdback', date: until, title: holdbackDone ? `${money(owed - now)} released to ${vendor}` : `${money(owed - now)} held until ${until}`, detail: 'The last 10% waits 30 days, in case something comes back', amount: owed - now, state: holdbackDone ? 'done' : 'now' });
      paidToPro = (holdbackDone ? owed - fee : now - fee) + (mine.tip ?? 0);
      holdback = holdbackDone ? undefined : { amount: owed - now, until };
      held = holdbackDone ? 0 : owed - now;
      if (mine.tip) events.push({ id: 'tip', date: TODAY_LABEL, title: `${money(mine.tip)} tip to ${vendor}`, detail: 'All of it goes to them. HouseCue takes no fee.', amount: mine.tip, state: 'done' });
    } else if (stage === 'disputed') {
      const frozen = owed - paidNow;
      events.push({ id: 'hold', date: bookedOn, title: `${money(owed)} held on your ${method}`, state: 'done' });
      events.push(...parts);
      events.push({ id: 'frozen', date: TODAY_LABEL, title: `${money(frozen)} frozen`, detail: mine.problem ? `You reported: “${mine.problem}”. Nothing is paid until it’s sorted out.` : 'The door still sticks after the repair. Nothing is paid until it’s sorted out.', amount: frozen, state: 'frozen' });
      paidToPro = paidNow - paidFees;
      held = frozen;
    } else {
      events.push({ id: 'hold', date: mine.chosen ? TODAY_LABEL : bookedOn, title: `${money(owed)} held on your ${method}`, detail: gross ? `${money(due)} of it isn’t charged yet. It’s paid only as you approve the work.` : sections.length ? 'Not charged yet. Each section is paid only when you approve it.' : 'Not charged yet. It’s paid to the pro only when you sign off.', amount: owed, state: gross ? 'done' : 'now' });
      events.push(...parts);
      sections.filter((s) => s.state !== 'paid').forEach((s, i, all) => events.push({ id: `next-${s.id}`, date: s.state === 'open' ? 'When it’s done' : 'Now', title: `${money(s.amount)} for ${s.name}`, detail: i === all.length - 1 ? 'Paid when you check it all and sign off' : 'Paid when you’ve checked it and approve it', state: s.state === 'open' ? 'upcoming' : 'now' }));
      if (!sections.length && due) events.push({ id: 'verify', date: 'After the visit', title: 'You check the work and sign off', detail: 'Verify each item on the checklist first', state: 'upcoming' });
      events.push({ id: 'pay', date: 'When you sign off', title: sections.length ? 'The last 10% waits 30 days' : `90% ${gross ? 'of the rest ' : ''}paid to ${vendor ?? 'the pro'}`, detail: sections.length ? 'In case something comes back' : 'The last 10% 30 days later', state: 'upcoming' });
      paidToPro = paidNow - paidFees;
      held = due;
    }
  }
  const invoice: Project['invoice'] =
    price && !payDirect && proDoneAll && chosenQuote
      ? {
          no: `INV-${20400 + (hash(b.id) % 500)}`,
          date: stage === 'done' && !mine.signedOff ? (b.paidOn ?? 'Oct 28') : 'Nov 17',
          lines: [...chosenQuote.lines, ...changeOrders.filter((c) => c.status === 'Approved').map((c) => ({ label: `Change order: ${c.label}`, amount: c.amount }))],
          total,
          status: stage === 'done' ? 'Paid' : stage === 'disputed' ? 'Frozen' : gross ? 'Part paid' : 'Due when you sign off',
        }
      : undefined;
  // A vendor who isn't on HouseCue: only what they gave you, which is yours to add
  const warranty = stage === 'done' && chosenQuote && !payDirect ? { label: chosenQuote.warranty, until: monthsLater(mine.signedOff ? TODAY_LABEL : b.paidOn, chosenQuote.warrantyMonths) } : undefined;

  // Photos and files
  const count = (re: RegExp) => Number(b.details.attachments.match(re)?.[1] ?? 0);
  const photos: ProjectPhoto[] = [
    ...Array.from({ length: count(/(\d+) photo/) }, (_, i) => ({ id: `r${i}`, label: `Your photo ${i + 1}${isQuote || b.details.room === '—' ? '' : `: ${b.details.room}`}`, phase: 'Reported' as const, by: 'You' })),
    ...Array.from({ length: count(/(\d+) video/) }, (_, i) => ({ id: `rv${i}`, label: `Your video ${i + 1}`, phase: 'Reported' as const, by: 'You', video: true })),
    ...(mine.photo ? [{ id: 'mine', label: 'The photo you just added', phase: 'Reported' as const, by: 'You' }] : []),
    ...(vendor && !yours && PHASE_OF[stage] >= 3 ? [{ id: 'b0', label: `Before: ${b.details.room}`, phase: 'Before' as const, by: vendor }] : []),
    ...scope.filter((s) => s.proDone && s.photo).map((s) => ({ id: `p-${s.id}`, label: s.text, phase: (s.id === scope[scope.length - 1].id ? 'After' : 'During') as ProjectPhoto['phase'], by: vendor ?? 'The pro' })),
    ...scope.filter((s) => mine.myPhotos?.[s.id]).map((s) => ({ id: `my-${s.id}`, label: s.text, phase: 'After' as const, by: 'You' })),
  ];
  const files: ProjectFile[] = [
    ...quotes.filter((q) => !b.direct && q.price && q.status !== 'waiting').map((q) => ({ id: `q-${q.pro}`, name: `Quote from ${q.pro} · ${money(q.price!)}`, kind: 'Quote' as const, date: b.details.reported.replace(/^Today.*/, TODAY_LABEL), by: q.pro })),
    ...(b.source !== 'saved' ? [{ id: 'brief', name: 'Job brief you shared with pros', kind: 'Brief' as const, date: b.details.reported, by: 'Your agent' }] : []),
    ...changeOrders.map((c, i) => ({ id: `co${i}`, name: `Change order: ${c.label} · ${c.amount ? `+${money(c.amount)}` : 'no charge'}`, kind: 'Change order' as const, date: 'Today', by: vendor ?? 'The pro' })),
    ...(invoice ? [{ id: 'inv', name: `Invoice ${invoice.no} · ${money(invoice.total)}`, kind: 'Invoice' as const, date: invoice.date, by: vendor ?? 'The pro' }] : []),
    ...(stage === 'done' && price && !payDirect ? [{ id: 'rcpt', name: `Receipt · ${money(total)} · ${method}`, kind: 'Receipt' as const, date: mine.signedOff ? TODAY_LABEL : (b.paidOn ?? ''), by: 'HouseCue' }] : []),
    ...(mine.payments ?? []).filter((x) => x.files?.length).map((x) => ({ id: `pay-${x.id}`, name: `Receipt · ${money(x.amount)} · ${x.how}`, kind: 'Receipt' as const, date: shiftLabel(isoLabel(x.date), 0), by: 'You' })),
    ...(warranty ? [{ id: 'war', name: `Warranty · ${warranty.label}, until ${warranty.until}`, kind: 'Warranty' as const, date: mine.signedOff ? TODAY_LABEL : (b.paidOn ?? ''), by: vendor ?? 'The pro' }] : []),
  ];

  // History, newest first
  const h: HistoryEvent[] = [];
  const add = (date: string, title: string, kind: HistoryEvent['kind'], detail?: string, by?: string) => h.push({ id: `h${h.length}`, date, title, kind, detail, by });
  add(b.details.reported, b.upkeep ? 'Added to your care plan' : b.added ? 'You added the project' : 'You reported it', 'request', b.details.description, b.upkeep ? 'Your agent' : 'You');
  if (b.triage) add(b.details.reported, 'Your agent looked at it', 'note', b.triage, 'Your agent');
  if (quoteRef && (PHASE_OF[b.stage] >= 1 || mine.approved)) add(mine.approved ? TODAY_LABEL : b.details.reported, `Asked ${b.quotesAsked || quotes.length || 3} pros for quotes`, 'quote', undefined, b.request?.agent === false ? 'You' : 'Your agent');
  for (const q of quotes.filter((x) => !b.direct && x.price && x.status !== 'waiting')) add(q.earliest && PHASE_OF[stage] >= 2 ? bookedOn : 'Nov 15', `Quote from ${q.pro}: ${money(q.price!)}`, 'quote', q.revisedFrom ? `Revised from ${money(q.revisedFrom)}` : undefined, q.pro);
  for (const [pro, slot] of Object.entries(mine.estimates ?? {})) add(TODAY_LABEL, `Estimate visit with ${pro}`, 'booking', slot, 'You');
  if (vendor) add(mine.chosen ? TODAY_LABEL : bookedOn, b.added ? `You chose ${vendor}` : b.direct ? `You booked ${vendor} again` : `You chose ${vendor}`, 'quote', price ? money(price) : undefined, 'You');
  if (vendor && when && PHASE_OF[stage] >= 2) add(mine.chosen ? TODAY_LABEL : bookedOn, 'Visit booked', 'booking', when, b.outside ? 'You' : vendor);
  if (vendor && known?.trust.license && known.trust.insurance && PHASE_OF[stage] === 2 && !b.outside && b.stage === stage) add(mine.chosen ? TODAY_LABEL : bookedOn, 'Checked their license and insurance are still good', 'note', 'And put the visit on your calendar', 'Your agent');
  if (PHASE_OF[stage] >= 3 && !mine.work?.started) add(b.stage === 'in-progress' ? 'Today' : stage === 'done' && !mine.signedOff ? (b.paidOn ?? '') : 'Nov 17', 'Pro arrived', 'work', undefined, vendor);
  if (proDoneAll && !mine.work?.finished) add(stage === 'done' ? (b.paidOn ?? '') : 'Yesterday', 'Pro marked the work done', 'work', `${scope.length} checklist items, with photos`, vendor);
  if (stage === 'done' && !mine.signedOff) add(b.paidOn ?? '', `Signed off · ${price ? money(total) : 'paid'}`, 'money', undefined, 'You');
  if (b.stage === 'disputed') add('Nov 6', 'Problem reported · payment frozen', 'money', undefined, 'You');
  // What was said and done this visit, in order (both sides, and your agent)
  for (const u of mine.updates ?? []) {
    add(TODAY_LABEL, u.title, u.words ? 'message' : u.by === 'pro' ? 'work' : u.by === 'agent' ? 'note' : 'request', u.detail, u.by === 'you' ? 'You' : u.by === 'agent' ? 'Your agent' : (vendor ?? 'The pro'));
    h[h.length - 1].words = u.words;
  }
  if (mine.cancelled && !mine.toTask) add(TODAY_LABEL, isQuote ? 'You cancelled the request' : 'You cancelled the visit', 'booking', undefined, 'You');
  if (mine.declined) add(TODAY_LABEL, 'You declined it', 'request', undefined, 'You');
  if (mine.rating) add(TODAY_LABEL, `You rated ${vendor} ${mine.rating} stars`, 'note', mine.review, 'You');

  // What you confirmed: before this visit (from the sample), then what you did here
  const shared = (n: number) => ({
    title: `You shared your request with ${n} pro${n === 1 ? '' : 's'}`,
    detail: b.request?.howMany ? 'What you need, your photos and links, what matters most to you and when you’re home. Not your phone number, gate code or full address.' : 'What’s wrong, your photos and when you’re home. Not your phone number, gate code or full address.',
  });
  const past: { date: string; title: string; detail?: string }[] = [];
  if (quoteRef && (PHASE_OF[b.stage] >= 1 || b.source !== 'sample')) {
    past.push({ date: b.details.reported, title: 'You asked for quotes', detail: b.budget });
    past.push({ date: b.details.reported, ...shared(b.quotesAsked || quotes.length || 3) });
    if (b.vendor && PHASE_OF[b.stage] >= 2) past.push({ date: bookedOn, title: `You chose ${b.vendor}`, detail: [b.price ? money(b.price) : '', b.when].filter(Boolean).join(' · ') || undefined });
  }
  const confirmations = [...past, ...(mine.log ?? []).map((l) => ({ date: TODAY_LABEL, ...l }))].map((c, i) => ({ id: `c${i}`, ...c })).reverse();

  const closed = stage === 'done' || stage === 'declined';
  return {
    id: b.id,
    ref: projectRefOf(b.id),
    title: b.title,
    isQuote,
    quoteRef,
    source: b.source,
    stage,
    phase: stage === 'declined' ? -1 : early ? PHASE_OF['in-progress'] : PHASE_OF[stage],
    status: status.label,
    tone: status.tone,
    next,
    closed,
    upkeep: b.upkeep,
    added: !!b.added,
    outside,
    joined,
    payDirect,
    description: b.details.description,
    room: b.details.room,
    category: b.details.category,
    priority: b.request?.priority ?? (/leak|no hot|won’t lock|not cooling|warm air/i.test(`${b.title} ${b.details.description}`) ? 'High' : 'Normal'),
    reported: b.details.reported,
    needBy: b.needBy,
    triage: b.triage,
    attachments: b.details.attachments,
    priorities: b.request?.priorities ?? b.priorities ?? [],
    links: (b.request?.links ?? []) as TaskLink[],
    homeTimes: b.request ? requestHomeTimes(b.request) : [],
    // Your usual times when the request didn't say
    home: b.request?.homeTimes ?? (b.outside ? undefined : (getUsualTimes() ?? undefined)),
    visitNotes: b.request?.visitNotes,
    facts: b.request?.facts ?? b.facts ?? [],
    extras: b.request?.extras,
    selfRun: b.request?.agent === false,
    declineReason: b.details.reason,
    homeId: 'palm',
    pro,
    visit: vendor && when && PHASE_OF[stage] >= 2 ? { when, kind: b.upkeep ? 'Upkeep' : 'Repair', was: mine.movedFrom, status: working ? 'On site' : mine.work?.way && stage === 'scheduled' ? 'On the way' : stage === 'needs-access' ? 'Missed' : PHASE_OF[stage] >= 4 ? 'Done' : 'Booked' } : undefined,
    quotes,
    quotesDue: b.quotesDue,
    quotesAsked: b.quotesAsked,
    agentNote: b.agentNote,
    budget: b.budget,
    price,
    total,
    scope,
    changeOrders,
    sections,
    money: { due, logged, events, method, paidToPro, held, holdback, fee, frozen: stage === 'disputed' },
    invoice,
    warranty,
    photos,
    files,
    history: h.reverse(),
    confirmations,
    mine,
    rated: mine.rating,
  };
}

/* ---------------- Dates ("Oct 28" ± days) ---------------- */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function parseLabel(s?: string): Date | null {
  const m = s?.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w* (\d{1,2})(?:, (\d{4}))?/);
  if (!m) return null;
  return new Date(Date.UTC(m[3] ? Number(m[3]) : 2026, MONTHS.indexOf(m[1]), Number(m[2])));
}
/** "2026-11-18" as "Nov 18" */
export const isoLabel = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
/** How many days ago a request was made ("Nov 15", "2 days ago", "Today, 8:15 AM"); null when it isn't a date */
export function daysOld(reported: string): number | null {
  if (/^today|hours? ago/i.test(reported)) return 0;
  if (/^yesterday/i.test(reported)) return 1;
  const ago = reported.match(/^(\d+) days? ago/);
  if (ago) return Number(ago[1]);
  const d = parseLabel(reported);
  const n = d ? Math.round((Date.UTC(2026, 10, 18) - d.getTime()) / 86_400_000) : -1;
  return n < 0 ? null : n;
}
/** "3 days old", "New today" */
export const ageText = (reported: string) => {
  const n = daysOld(reported);
  return n === null ? '' : n === 0 ? 'New today' : `${n} day${n === 1 ? '' : 's'} old`;
};
function shiftLabel(s: string | undefined, days: number, year = false): string {
  const d = parseLabel(s) ?? new Date(Date.UTC(2026, 10, 18));
  d.setUTCDate(d.getUTCDate() + days);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}${year || d.getUTCFullYear() !== 2026 ? `, ${d.getUTCFullYear()}` : ''}`;
}
function monthsLater(s: string | undefined, months: number): string {
  const d = parseLabel(s) ?? new Date(Date.UTC(2026, 10, 18));
  d.setUTCMonth(d.getUTCMonth() + months);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}
/** A sample visit day ("Fri, Nov 14") moved a week at a time until it's after today (Nov 18), its weekday fixed */
function notPast(s?: string): string | undefined {
  const d = parseLabel(s);
  if (!s || !d || !/^[A-Z][a-z]{2}, /.test(s)) return s;
  while (d.getTime() <= Date.UTC(2026, 10, 18)) d.setUTCDate(d.getUTCDate() + 7);
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()];
  return `${day}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}${s.replace(/^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}/, '')}`;
}
function laterThanToday(s: string): boolean | null {
  const d = parseLabel(s);
  return d ? d.getTime() > Date.UTC(2026, 10, 18) : null;
}

/* ---------------- Hooks ---------------- */

export function useProject(id: string | null, ownerJobs: TenantJob[]): Project | undefined {
  const states = useProjectStates();
  // A saved request changes when it's edited or handed to (or taken back from) your agent
  useOwnerJobs();
  if (!id) return undefined;
  const base = findProjectBase(id, ownerJobs);
  return base ? buildProject(base, states[id] ?? {}) : undefined;
}

/** Review change (project page): a list row (Projects, the Dashboard) as you left the project on its page this visit */
export function applyProjectState(raw: TenantJob, s?: ProjectState): TenantJob {
  const row = { ...raw, when: raw.when && realDay(raw.when), next: realDay(raw.next) };
  if (!s) return row;
  const back = backOn(row.id, s.work?.started && !s.work.finished ? 'in-progress' : row.stage ?? 'approval', s);
  if (back && !s.cancelled && !s.signedOff && !(s.problem && !s.fixed)) return { ...row, vendor: row.vendor ?? s.chosen, status: 'Back later', tone: 'info', kind: 'open', stage: 'in-progress', next: back.when, when: back.when };
  const j = s.requote ? { ...row, status: 'Ready to compare', tone: 'success' as const, kind: 'open' as const, stage: 'quotes-ready' as const, vendor: undefined, next: 'Pick another vendor', when: undefined } : row;
  if (s.cancelled) return { ...j, vendor: j.vendor ?? s.chosen, status: 'Cancelled', tone: 'neutral', kind: 'closed', stage: 'declined', next: s.toTask ? 'Yours to do now, as a task' : 'Cancelled by you today', when: 'Today' };
  if (s.declined) return { ...j, status: 'Declined', tone: 'neutral', kind: 'closed', stage: 'declined', next: 'Declined by you today', when: 'Today' };
  // The work moved on: the pro's on site, or it's yours to check
  const vendor = j.vendor ?? s.chosen;
  if (!s.signedOff && !(s.problem && !s.fixed) && (s.work?.finished || (s.fixed && j.stage !== 'in-progress' && !s.work?.started))) return { ...j, vendor, status: 'Check the work', tone: 'warning', kind: 'open', stage: 'sign-off', next: 'Done today', when: 'Today' };
  if (!s.signedOff && (!s.problem || s.fixed) && s.work?.started) return { ...j, vendor, status: 'Pro on site', tone: 'info', kind: 'open', stage: 'in-progress', next: 'On site now', when: 'Today' };
  if (s.signedOff) return { ...j, vendor, status: 'Done', tone: 'success', kind: 'closed', stage: 'done', next: s.doneDirect ? 'Marked done by you today' : 'Signed off and paid today', when: 'Today' };
  if (s.problem && !s.fixed) return { ...j, vendor, status: 'Problem reported', tone: 'danger', kind: 'open', stage: 'disputed', next: 'Payment frozen' };
  if (s.chosen && !j.vendor) return { ...j, status: 'Visit booked', tone: 'info', kind: 'visit', stage: 'scheduled', vendor: s.chosen, next: s.booked?.when ?? 'Visit booked', when: s.booked?.when, href: undefined };
  if (s.booked && (j.kind === 'visit' || j.stage === 'needs-access')) return { ...j, status: 'Visit booked', tone: 'info', kind: 'visit', stage: 'scheduled', next: s.booked.when, when: s.booked.when };
  if (s.approved && (j.stage === 'approval' || j.stage === 'waiting-tenant')) return { ...j, status: 'Getting quotes', tone: 'info', kind: 'open', stage: 'quoting', next: 'Approved by you today' };
  return j;
}

/** A saved project or request as it stands now (its status, tone and date), for an appliance's and a room's Upcoming */
export function savedJobNow(j: SavedJob) {
  const row = applyProjectState(ownerJobRow(j, 'jobs'), getProjectState(j.id));
  return { status: row.status, tone: row.tone, visit: row.when ?? j.visit };
}

/** The project's phase names, for the stepper (i: 0 Booked … 3 Paid) */
export const phaseLabel = (p: Project, i: number) => (p.upkeep && !p.quoteRef && i === 0 ? 'Planned' : PHASES[i]);

/** Whether a row in the homeowner's lists is still a quote request (it's listed under Quotes, not Projects) */
export function isQuoteRecord(id: string, ownerJobs: TenantJob[], s?: ProjectState): boolean {
  const base = findProjectBase(id, ownerJobs);
  return !!base && buildProject(base, s ?? {}).isQuote;
}
