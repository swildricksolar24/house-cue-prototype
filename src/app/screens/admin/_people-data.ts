import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { useSupportState } from '../support/_support-data';
import { useVendorState, VENDORS, type Decision, type Vendor } from './_vendor-data';
import { setModerationMark, useModerationMarks } from './_moderation-data';

/**
 * Everyone on the platform, for the admin console's AD02 User management and AD27 View as user: homeowners, landlords,
 * tenants, pros and staff. The same world as the support console (support/_support-data.ts) and the rest of the admin
 * console:
 * - Marty McFly is the homeowner on #48213 (2218 W Palm Ln, Customer 360); Jennifer Parker is the locked homeowner on
 *   #48190; Goldie Wilson is the Tucson homeowner on #48199 (the agent booked the wrong slot), the one Figma's AD27
 *   frame views as.
 * - Saguaro Handyman Co. is the pro trust and safety proposes to remove (SS21, AD26 "Vendor · Phoenix"); Zephyrline
 *   HVAC is the written-warning proposal (SS15, AD14's "Pay cash for 10% off" review). The pros in _vendor-data.ts
 *   (AD04–AD06) are here too, with their verification decisions.
 * - Lorraine Baines and George McFly are AD15's deletion and deactivation requests.
 * - Biff Tannen (landlord), Clara Clayton and Marvin Berry (tenants) are the sample people of the landlord and tenant
 *   journeys (data/sample.ts). Staff names are invented.
 */

export type PersonType = 'Homeowner' | 'Landlord' | 'Tenant' | 'Vendor' | 'Staff';

/** An account's status; overrides from this visit's admin decisions replace the starting one */
export type AccountStatus =
  | 'active'
  | 'warned'
  | 'proposed-removal'
  | 'proposed-warning'
  | 'proposed-suspension'
  | 'suspended-auto'
  | 'suspended'
  | 'removed'
  | 'deactivated'
  | 'deactivated-user'
  | 'locked'
  | 'verifying'
  | 'documents'
  | 'rejected'
  | 'deletion';

export const STATUS_PILL: Record<AccountStatus, { label: string; tone: StatusTone }> = {
  active: { label: 'Active', tone: 'success' },
  warned: { label: 'Active · warned', tone: 'warning' },
  'proposed-removal': { label: 'Removal proposed', tone: 'warning' },
  'proposed-warning': { label: 'Warning proposed', tone: 'warning' },
  'proposed-suspension': { label: 'Suspension proposed', tone: 'warning' },
  'suspended-auto': { label: 'Suspended (auto: insurance)', tone: 'danger' },
  suspended: { label: 'Suspended · 30 days', tone: 'danger' },
  removed: { label: 'Removed', tone: 'danger' },
  deactivated: { label: 'Deactivated', tone: 'neutral' },
  'deactivated-user': { label: 'Deactivated by user', tone: 'neutral' },
  locked: { label: 'Locked · recovery', tone: 'danger' },
  verifying: { label: 'In verification', tone: 'info' },
  documents: { label: 'Documents requested', tone: 'info' },
  rejected: { label: 'Rejected', tone: 'danger' },
  deletion: { label: 'Deletion pending', tone: 'warning' },
};

export type Fact = [string, string];

/** A trust and safety proposal waiting for an admin (Figma AD02 "Proposal from trust and safety") */
export type Proposal = { kind: 'removal' | 'suspension' | 'warning'; facts: Fact[] };
/** The status an open proposal shows */
export const PROPOSED: Record<Proposal['kind'], AccountStatus> = { removal: 'proposed-removal', suspension: 'proposed-suspension', warning: 'proposed-warning' };

/** The user's own app, as AD27 View as user draws it (read-only) */
export type AppView = {
  /** What the app calls itself for this user: Homeowner app, Pro app … */
  app: string;
  /** Home tab: three tiles, then what's next */
  tiles: { label: string; value: string; meta?: string }[];
  next?: { title: string; meta: string; status: string; tone: StatusTone; action?: string };
  /** Jobs tab (or Requests, for a tenant) */
  listLabel: string;
  jobs: { title: string; meta: string; status: string; tone: StatusTone; amount: string }[];
  /** Agent tab: what the agent did for them */
  agent?: { what: string; when: string }[];
  /** Shown instead of the app (a deactivated account sees the sign-in page) */
  blocked?: string;
};

export type Person = {
  id: string;
  name: string;
  type: PersonType;
  metro: 'Phoenix' | 'Tucson';
  /** The muted line under the name, after type and metro */
  detail?: string;
  email: string;
  phone: string;
  /** Home, business area or staff role */
  place: [string, string];
  plan: string;
  joined: string;
  status: AccountStatus;
  openItems: string;
  proposal?: Proposal;
  /** The ticket or case a View as user session is usually opened for */
  caseHint?: string;
  view?: AppView;
};

const noJobs: AppView['jobs'] = [];

const BASE: Person[] = [
  /* Figma's three rows first: Vendor · Phoenix, Homeowner · Tucson, Vendor · Tucson */
  {
    id: 'saguaro-handyman',
    name: 'Saguaro Handyman Co.',
    type: 'Vendor',
    metro: 'Phoenix',
    detail: 'Handyman',
    email: 'office@saguarohm.example',
    phone: '602-555-0119',
    place: ['Area', 'Phoenix, Glendale'],
    plan: 'Pro · monthly',
    joined: 'Feb 2025',
    status: 'proposed-removal',
    openItems: '2 jobs · $410 held',
    caseHint: 'Fraud case · off-platform jobs',
    proposal: {
      kind: 'removal',
      facts: [
        ['Action', 'Remove · repeat off-platform job'],
        ['Evidence', '2 jobs, Oct and Nov'],
        ['Conversion fee', '$18 (plan rate)'],
        ['Booked jobs', '2 · agent reassigns'],
        ['Held funds', 'Paid out unless disputed'],
      ],
    },
    view: {
      app: 'Pro app',
      tiles: [
        { label: 'New requests', value: '3', meta: 'Phoenix · handyman' },
        { label: 'Booked jobs', value: '2', meta: '$410 held' },
        { label: 'Rating', value: '★4.5', meta: '96 reviews' },
      ],
      next: { title: 'Ceiling fan install · J-20890', meta: 'Fri, Nov 21 · 8–10 AM · 3120 N 16th St', status: 'Scheduled', tone: 'info', action: 'Start job' },
      listLabel: 'Jobs',
      jobs: [
        { title: 'Garage door opener · J-20855', meta: 'Disputed Nov 19 · the AI is reviewing', status: 'In dispute', tone: 'warning', amount: '$280 held' },
        { title: 'Ceiling fan install · J-20890', meta: 'Fri, Nov 21 · 8–10 AM', status: 'Scheduled', tone: 'info', amount: '$130 held' },
        { title: 'Drywall patch · J-18702', meta: 'Done Oct 30 · signed off', status: 'Paid', tone: 'success', amount: '$165' },
      ],
    },
  },
  {
    id: 'emmett-brown',
    name: 'Emmett Brown',
    type: 'Homeowner',
    metro: 'Tucson',
    email: 'doc.brown@example.com',
    phone: '520-555-0121',
    place: ['Home', '2950 N Swan Rd, Tucson'],
    plan: 'Free',
    joined: 'Oct 2026',
    status: 'active',
    openItems: '—',
    view: {
      app: 'Homeowner app',
      tiles: [
        { label: 'Home', value: '1', meta: '2950 N Swan Rd' },
        { label: 'Items', value: '9', meta: '2 tasks due' },
        { label: 'Plan', value: 'Free', meta: 'Since Oct 2026' },
      ],
      next: { title: 'Replace the AC filter', meta: 'Due Nov 30 · from the plan', status: 'Task due', tone: 'info', action: 'Mark done' },
      listLabel: 'Jobs',
      jobs: noJobs,
      agent: [{ what: 'Built the maintenance plan', when: 'Oct 21, 7:40 PM' }],
    },
  },
  {
    id: 'rillito-roofing',
    name: 'Rillito Roofing',
    type: 'Vendor',
    metro: 'Tucson',
    detail: 'Roofing',
    email: 'hi@rillitoroof.example',
    phone: '520-555-0174',
    place: ['Area', 'Tucson, Catalina Foothills'],
    plan: 'Free',
    joined: 'Jun 2025',
    status: 'suspended-auto',
    openItems: '1 job paused',
    caseHint: 'Insurance re-check · GL lapsed Nov 15',
    view: {
      app: 'Pro app',
      tiles: [
        { label: 'Account', value: 'Suspended', meta: 'Insurance lapsed Nov 15' },
        { label: 'Booked jobs', value: '1', meta: 'Paused' },
        { label: 'Rating', value: '★4.6', meta: '58 reviews' },
      ],
      next: { title: 'Upload your new insurance', meta: 'General liability lapsed Nov 15 · jobs are paused until it’s verified', status: 'Action needed', tone: 'danger', action: 'Upload policy' },
      listLabel: 'Jobs',
      jobs: [{ title: 'Roof leak repair · J-20902', meta: 'Was Nov 19 · paused, homeowner told', status: 'Paused', tone: 'warning', amount: '$540 held' }],
    },
  },

  /* Homeowners */
  {
    id: 'marty-mcfly',
    name: 'Marty McFly',
    type: 'Homeowner',
    metro: 'Phoenix',
    detail: 'on #48213',
    email: 'marty@example.com',
    phone: '602-555-0142',
    place: ['Home', '2218 W Palm Ln, Phoenix'],
    plan: 'Member · monthly',
    joined: 'Mar 2026',
    status: 'active',
    openItems: '1 job · $373 held',
    caseHint: 'Ticket #48213',
    view: {
      app: 'Homeowner app',
      tiles: [
        { label: 'Homes', value: '2', meta: 'Phoenix · Tucson' },
        { label: 'Held now', value: '$373', meta: '1 job awaiting sign-off' },
        { label: 'Membership', value: 'Member', meta: 'Monthly $4.99' },
      ],
      next: { title: 'Water heater repair · J-20931', meta: 'Copperwick Pipe Co. · done Nov 20 · auto-approves Nov 24', status: 'Awaiting sign-off', tone: 'warning', action: 'Approve and pay' },
      listLabel: 'Jobs',
      jobs: [
        { title: 'Water heater repair · J-20931', meta: '2218 W Palm Ln · Copperwick Pipe Co.', status: 'Awaiting sign-off', tone: 'warning', amount: '$373' },
        { title: 'Estimate visit · J-20917', meta: '2218 W Palm Ln · cancelled Nov 14', status: 'Cancelled', tone: 'neutral', amount: '$49 trip fee' },
        { title: 'AC repair · J-20722', meta: '5530 E Saguaro Dr · Zephyrline HVAC', status: 'Completed', tone: 'success', amount: '$189' },
      ],
      agent: [
        { what: 'Asked Copperwick Pipe Co. for a better price · $373 → $335', when: 'Nov 12, 1:20 PM' },
        { what: 'Booked the water heater repair · you approved', when: 'Nov 13, 9:02 AM' },
        { what: 'Explained the 24-hour cancellation rule', when: 'Nov 14, 9:35 AM' },
      ],
    },
  },
  {
    id: 'goldie-wilson',
    name: 'Goldie Wilson',
    type: 'Homeowner',
    metro: 'Tucson',
    detail: 'on #48199 · ES',
    email: 'goldie.wilson@example.com',
    phone: '520-555-0136',
    place: ['Home', '4410 E Fort Lowell Rd, Tucson'],
    plan: 'Free',
    joined: 'Jul 2026',
    status: 'active',
    openItems: '1 job · ticket #48199',
    caseHint: 'Ticket #48199',
    view: {
      app: 'Homeowner app',
      tiles: [
        { label: 'Home', value: '1', meta: '4410 E Fort Lowell Rd' },
        { label: 'Open jobs', value: '1', meta: 'Booked by the agent' },
        { label: 'Plan', value: 'Free', meta: 'Spanish' },
      ],
      next: { title: 'Dryer vent cleaning · J-20948', meta: 'Thu, Nov 20 · 9–11 AM · booked by the agent', status: 'Scheduled', tone: 'info', action: 'Reschedule' },
      listLabel: 'Jobs',
      jobs: [
        { title: 'Dryer vent cleaning · J-20948', meta: 'Thu, Nov 20 · 9–11 AM · Old Pueblo Handyman', status: 'Scheduled', tone: 'info', amount: '$129' },
        { title: 'Smoke alarm batteries · J-19310', meta: 'Done Sep 12 · signed off', status: 'Completed', tone: 'success', amount: '$85' },
      ],
      agent: [
        { what: 'Booked the dryer vent cleaning for Thursday morning', when: 'Nov 19, 4:02 PM' },
        { what: 'Offered Friday morning instead · you asked for a person', when: 'Nov 19, 4:20 PM' },
      ],
    },
  },
  {
    id: 'jennifer-parker',
    name: 'Jennifer Parker',
    type: 'Homeowner',
    metro: 'Phoenix',
    detail: 'on #48190',
    email: 'jennifer.parker@example.com',
    phone: '602-555-0158',
    place: ['Home', '7215 N 12th St, Phoenix'],
    plan: 'Member · yearly',
    joined: 'Jan 2026',
    status: 'locked',
    openItems: 'Ticket #48190 · recovery',
    caseHint: 'Ticket #48190',
    view: {
      app: 'Homeowner app',
      tiles: [
        { label: 'Home', value: '1', meta: '7215 N 12th St' },
        { label: 'Open jobs', value: '0', meta: '' },
        { label: 'Membership', value: 'Member', meta: 'Yearly · renews Jan 9' },
      ],
      listLabel: 'Jobs',
      jobs: [{ title: 'Pool pump repair · J-19876', meta: 'Done Oct 22 · signed off', status: 'Completed', tone: 'success', amount: '$240' }],
      blocked: 'Locked out: she sees the sign-in page and can’t get a code. Support is checking her identity (#48190).',
    },
  },
  {
    id: 'gerald-strickland',
    name: 'Gerald Strickland',
    type: 'Homeowner',
    metro: 'Tucson',
    email: 'g.strickland@example.com',
    phone: '520-555-0102',
    place: ['Home', '1801 E Grant Rd, Tucson'],
    plan: 'Member · monthly',
    joined: 'Apr 2025',
    status: 'active',
    openItems: 'Fraud review · 5 disputes',
    caseHint: 'Fraud case · 5 disputes in 60 days',
    view: {
      app: 'Homeowner app',
      tiles: [
        { label: 'Home', value: '1', meta: '1801 E Grant Rd' },
        { label: 'Disputes', value: '5', meta: 'In 60 days' },
        { label: 'Membership', value: 'Member', meta: 'Monthly $4.99' },
      ],
      listLabel: 'Jobs',
      jobs: [
        { title: 'Faucet repair · J-20811', meta: 'Disputed Nov 9 · ruled for the vendor', status: 'Closed', tone: 'neutral', amount: '$140' },
        { title: 'Outlet repair · J-20744', meta: 'Disputed Oct 30 · ruled for the vendor', status: 'Closed', tone: 'neutral', amount: '$95' },
        { title: 'Sprinkler valve · J-20690', meta: 'Disputed Oct 18 · partial refund', status: 'Closed', tone: 'neutral', amount: '$210' },
      ],
    },
  },
  {
    id: 'lorraine-baines',
    name: 'Lorraine Baines',
    type: 'Homeowner',
    metro: 'Phoenix',
    detail: 'asked to delete her account',
    email: 'lorraine.baines@example.com',
    phone: '602-555-0193',
    place: ['Home', '3321 E Indian School Rd, Phoenix'],
    plan: 'Free',
    joined: 'May 2026',
    status: 'deletion',
    openItems: '1 job awaiting sign-off',
    caseHint: 'Privacy request · deletion',
    view: {
      app: 'Homeowner app',
      tiles: [
        { label: 'Home', value: '1', meta: '3321 E Indian School Rd' },
        { label: 'Held now', value: '$118', meta: '1 job awaiting sign-off' },
        { label: 'Account', value: 'Deleting', meta: 'Runs when the job settles' },
      ],
      next: { title: 'Garbage disposal swap · J-20929', meta: 'Done Nov 16 · auto-approves Nov 23', status: 'Awaiting sign-off', tone: 'warning', action: 'Approve and pay' },
      listLabel: 'Jobs',
      jobs: [{ title: 'Garbage disposal swap · J-20929', meta: 'Done Nov 16 · Ironwood Plumbing', status: 'Awaiting sign-off', tone: 'warning', amount: '$118' }],
    },
  },
  {
    id: 'george-mcfly',
    name: 'George McFly',
    type: 'Homeowner',
    metro: 'Phoenix',
    detail: 'deactivated Nov 18',
    email: 'george.mcfly@example.com',
    phone: '602-555-0164',
    place: ['Home', '1727 W Lynwood St, Phoenix'],
    plan: 'Free',
    joined: 'Aug 2025',
    status: 'deactivated-user',
    openItems: '—',
    view: {
      app: 'Homeowner app',
      tiles: [],
      listLabel: 'Jobs',
      jobs: noJobs,
      blocked: 'Deactivated at his request on Nov 18: he sees the sign-in page. Everything is kept until he signs in again or asks for deletion.',
    },
  },

  /* Landlords and tenants */
  {
    id: 'biff-tannen',
    name: 'Biff Tannen',
    type: 'Landlord',
    metro: 'Phoenix',
    detail: 'Mesa Verde Holdings',
    email: 'biff@example.com',
    phone: '602-555-0187',
    place: ['Portfolio', '3 properties · 5 units'],
    plan: 'Landlord · monthly',
    joined: 'Dec 2025',
    status: 'active',
    openItems: '1 approval waiting',
    view: {
      app: 'Landlord app',
      tiles: [
        { label: 'Properties', value: '3', meta: '5 units' },
        { label: 'Awaiting you', value: '1', meta: 'Approval over $150' },
        { label: 'Spent in Nov', value: '$412', meta: 'Budget $500' },
      ],
      next: { title: 'Approve: kitchen sink leak', meta: '1418 E Roosevelt St, Unit A · $185 quote', status: 'Awaiting you', tone: 'warning', action: 'Approve' },
      listLabel: 'Jobs',
      jobs: [
        { title: 'Kitchen sink leak · Unit A', meta: '1418 E Roosevelt St · reported by Clara Clayton', status: 'Awaiting you', tone: 'warning', amount: '$185' },
        { title: 'Move-out clean · Unit B', meta: '1418 E Roosevelt St · Dec 1', status: 'Scheduled', tone: 'info', amount: '$220' },
      ],
    },
  },
  {
    id: 'clara-clayton',
    name: 'Clara Clayton',
    type: 'Tenant',
    metro: 'Phoenix',
    detail: '1418 E Roosevelt St, Unit A',
    email: 'clara.clayton@example.com',
    phone: '602-555-0129',
    place: ['Home', '1418 E Roosevelt St, Unit A'],
    plan: 'Tenant · invited by Mesa Verde Holdings',
    joined: 'Mar 2026',
    status: 'active',
    openItems: '1 request',
    view: {
      app: 'Tenant app',
      tiles: [
        { label: 'Home', value: 'Unit A', meta: '1418 E Roosevelt St' },
        { label: 'Open requests', value: '1', meta: 'Waiting for the landlord' },
        { label: 'Access times', value: 'Set', meta: 'Weekdays 7–9 AM' },
      ],
      next: { title: 'Kitchen sink leak', meta: 'Reported Nov 17 · waiting for the landlord’s OK', status: 'Waiting', tone: 'warning', action: 'Add a photo' },
      listLabel: 'Requests',
      jobs: [{ title: 'Kitchen sink leak', meta: 'Reported Nov 17', status: 'Waiting', tone: 'warning', amount: 'Hidden by landlord' }],
    },
  },
  {
    id: 'marvin-berry',
    name: 'Marvin Berry',
    type: 'Tenant',
    metro: 'Tucson',
    detail: '812 S 4th Ave',
    email: 'marvin.berry@example.com',
    phone: '520-555-0163',
    place: ['Home', '812 S 4th Ave, Tucson'],
    plan: 'Tenant · invited by Mesa Verde Holdings',
    joined: 'Sep 2026',
    status: 'active',
    openItems: '—',
    view: {
      app: 'Tenant app',
      tiles: [
        { label: 'Home', value: '812 S 4th Ave', meta: 'Tucson' },
        { label: 'Open requests', value: '0', meta: '' },
        { label: 'Access times', value: 'Not set', meta: '' },
      ],
      listLabel: 'Requests',
      jobs: [{ title: 'Bedroom window won’t latch', meta: 'Fixed Oct 3 · you confirmed', status: 'Done', tone: 'success', amount: 'Hidden by landlord' }],
    },
  },

  /* Pros the support console names */
  {
    id: 'copperwick',
    name: 'Copperwick Pipe Co.',
    type: 'Vendor',
    metro: 'Tucson',
    detail: 'Plumbing · Jordan Diaz',
    email: 'jordan@example.com',
    phone: '520-555-0187',
    place: ['Area', 'Tucson, Oro Valley, Marana'],
    plan: 'Free',
    joined: 'Jun 2025',
    status: 'active',
    openItems: '2 jobs · $1,033 held',
    caseHint: 'Ticket #48207',
    view: {
      app: 'Pro app',
      tiles: [
        { label: 'New requests', value: '2', meta: 'Tucson · plumbing' },
        { label: 'Held', value: '$1,033', meta: '2 jobs' },
        { label: 'Rating', value: '★4.8', meta: '73 reviews' },
      ],
      next: { title: 'Payout P-7781 · $360.20', meta: 'J-20931 · held until the homeowner signs off (Nov 24)', status: 'Held', tone: 'warning', action: 'Message homeowner' },
      listLabel: 'Jobs',
      jobs: [
        { title: 'Water heater repair · J-20931', meta: 'Done Nov 20 · awaiting sign-off', status: 'Awaiting sign-off', tone: 'warning', amount: '$383 held' },
        { title: 'Drain clearing · J-19004', meta: 'Appealed Nov 17 · senior review', status: 'In dispute', tone: 'warning', amount: '$650 held' },
      ],
    },
  },
  {
    id: 'zephyrline',
    name: 'Zephyrline HVAC',
    type: 'Vendor',
    metro: 'Tucson',
    detail: 'HVAC',
    email: 'service@zephyrline.example',
    phone: '520-555-0148',
    place: ['Area', 'Tucson, Marana'],
    plan: 'Pro · monthly',
    joined: 'Mar 2025',
    status: 'proposed-warning',
    openItems: 'Review flagged · HCV claim',
    caseHint: 'Review J-19140',
    proposal: {
      kind: 'warning',
      facts: [
        ['Action', 'Written warning · cash discount in a review'],
        ['Evidence', '★5 review: “Pay cash for 10% off” (J-19140)'],
        ['Prior warnings', 'None'],
      ],
    },
    view: {
      app: 'Pro app',
      tiles: [
        { label: 'New requests', value: '4', meta: 'Tucson · HVAC' },
        { label: 'Booked jobs', value: '1', meta: '$210 held' },
        { label: 'Rating', value: '★4.9', meta: '48 reviews' },
      ],
      listLabel: 'Jobs',
      jobs: [
        { title: 'AC tune-up · J-20951', meta: 'Mon, Nov 24 · 1–3 PM', status: 'Scheduled', tone: 'info', amount: '$210 held' },
        { title: 'Water heater flush · J-19140', meta: 'Done Nov 15 · signed off', status: 'Paid', tone: 'success', amount: '$145' },
        { title: 'AC repair · J-20722', meta: 'Done Oct 4 · paid out Oct 8', status: 'Paid', tone: 'success', amount: '$189' },
      ],
    },
  },
];

/** A pro from the verification pages (AD04–AD06) as a person */
function fromVendor(v: Vendor): Person {
  const live = !v.queued;
  const slug = v.name.toLowerCase().split(' ').slice(0, 2).join('').replace(/[^a-z]+/g, '');
  return {
    id: v.id,
    name: v.name,
    type: 'Vendor',
    metro: v.metro,
    detail: v.trades,
    email: `hi@${slug}.example`,
    phone: v.metro === 'Phoenix' ? '602-555-0110' : '520-555-0110',
    place: ['Area', v.area],
    plan: live ? 'Pro · monthly' : 'Free',
    joined: live ? 'Dec 2025' : 'Nov 2026',
    status: live ? 'active' : 'verifying',
    openItems: live ? `Background re-check ${v.check.nextRecheck}` : `${v.background.label === 'Adverse' ? 'Background adverse' : 'Waiting'} · ${v.waiting}`,
    caseHint: live ? undefined : 'Vendor verification',
    view: {
      app: 'Pro app',
      tiles: live
        ? [
            { label: 'Tier', value: v.tier, meta: `Score ${v.score ?? '—'}` },
            { label: 'Background', value: v.check.status, meta: `Re-check ${v.check.nextRecheck}` },
            { label: 'Insurance', value: v.insurance.label, meta: v.insuranceLine },
          ]
        : [
            { label: 'Go-live', value: 'In review', meta: `Waiting ${v.waiting}` },
            { label: 'License', value: v.license.label, meta: v.licenseLine.split(' · ')[0] },
            { label: 'Background', value: v.background.label, meta: '' },
          ],
      next: live
        ? undefined
        : { title: 'Finish setting up', meta: 'HouseCue is checking your license, insurance and background', status: 'In review', tone: 'info', action: 'Open checklist' },
      listLabel: 'Jobs',
      jobs: noJobs,
    },
  };
}

const STAFF: Person[] = [
  {
    id: 'dana-ortiz',
    name: 'Dana Ortiz',
    type: 'Staff',
    metro: 'Phoenix',
    detail: 'Super-admin (you)',
    email: 'owner@housecue.example',
    phone: '602-555-0100',
    place: ['Role', 'Super-admin · all metros'],
    plan: 'Staff',
    joined: 'Nov 2026',
    status: 'active',
    openItems: '—',
  },
  {
    id: 'ray-molina',
    name: 'Ray Molina',
    type: 'Staff',
    metro: 'Phoenix',
    detail: 'Senior agent',
    email: 'ray.molina@housecue.example',
    phone: '602-555-0103',
    place: ['Role', 'Senior agent · Phoenix'],
    plan: 'Staff',
    joined: 'Sep 2026',
    status: 'active',
    openItems: '4 tickets',
  },
  {
    id: 'ana-ruiz',
    name: 'Ana Ruiz',
    type: 'Staff',
    metro: 'Tucson',
    detail: 'Support agent · EN, ES',
    email: 'ana.ruiz@housecue.example',
    phone: '520-555-0104',
    place: ['Role', 'Support agent · Tucson'],
    plan: 'Staff',
    joined: 'Oct 2026',
    status: 'active',
    openItems: '6 tickets',
  },
  {
    id: 'priya-shah',
    name: 'Priya Shah',
    type: 'Staff',
    metro: 'Phoenix',
    detail: 'Trust and safety',
    email: 'priya.shah@housecue.example',
    phone: '602-555-0105',
    place: ['Role', 'Trust and safety · all metros'],
    plan: 'Staff',
    joined: 'Sep 2026',
    status: 'active',
    openItems: '2 proposals sent',
  },
  {
    id: 'kim-lee',
    name: 'Kim Lee',
    type: 'Staff',
    metro: 'Tucson',
    detail: 'Support agent · contract ended Oct 31',
    email: 'kim.lee@housecue.example',
    phone: '520-555-0106',
    place: ['Role', 'Support agent · Tucson'],
    plan: 'Staff',
    joined: 'Jun 2026',
    status: 'deactivated',
    openItems: '—',
  },
];

/** Everyone, in table order: Figma's three rows, then homeowners, landlords and tenants, pros, staff */
export const PEOPLE: Person[] = [
  ...BASE,
  ...VENDORS.filter((v) => v.id !== 'copperwick').map(fromVendor),
  ...STAFF,
];

export const personById = (id: string | null) => PEOPLE.find((p) => p.id === id);
/** The person AD27 views as with no ?user=: Goldie Wilson, the homeowner on #48199 Figma's frame draws */
export const DEFAULT_VIEW_AS = 'goldie-wilson';

/* ---------------- What the admin changed on this visit (session only) ---------------- */

const KEY = 'hc-admin-people';
const signal = createSignal();
const read = (): Record<string, AccountStatus> => loadJson<Record<string, AccountStatus>>('session', KEY, {});

/** The AD26 Fraud queue's case for Saguaro Handyman Co. (one proposal, two pages) */
const FRAUD_CASE: Record<string, string> = { 'saguaro-handyman': 'fraud:vendor-phx' };

/** What confirming a proposal does to the account */
export const CONFIRMED: Record<Proposal['kind'], AccountStatus> = { removal: 'removed', suspension: 'suspended', warning: 'warned' };

/**
 * Set an account's status (null undoes this visit's change). `fraud` keeps AD26's case for the same proposal in step:
 * 'confirmed' (the proposal was confirmed as sent), 'declined' (rejected), 'suspended' (changed to a 30-day suspension), null (reopened).
 */
export function setAccountStatus(id: string, status: AccountStatus | null, fraud?: 'confirmed' | 'declined' | 'suspended' | null) {
  const next = { ...read() };
  if (status === null) delete next[id];
  else next[id] = status;
  saveJson('session', KEY, next);
  signal.emit();
  if (FRAUD_CASE[id] && fraud !== undefined) setModerationMark(FRAUD_CASE[id], fraud);
}

/**
 * Everyone with this visit's status: changes made here, AD26's decision on the same proposal, AD04's verification
 * decisions. Saguaro Handyman Co.'s proposal is the one trust and safety sent from SS21 when there is one (its action
 * and reason), else Figma's removal.
 */
export function usePeople() {
  signal.useChanges();
  const changes = read();
  const marks = useModerationMarks();
  const vendors = useVendorState();
  const support = useSupportState();
  const sent = support.marks['proposal:saguaro'];
  return PEOPLE.map((p) => {
    let person: Person = p;
    if (p.id === 'saguaro-handyman' && sent && p.proposal) {
      const kind: Proposal['kind'] = sent.startsWith('Suspend') ? 'suspension' : sent.startsWith('Written') ? 'warning' : 'removal';
      const reason = support.marks['proposal-reason:saguaro'];
      person = {
        ...p,
        status: PROPOSED[kind],
        proposal: { kind, facts: [['Action', reason ? `${sent} · ${reason.toLowerCase()}` : sent], ...p.proposal.facts.slice(1)] },
      };
    }
    let status = person.status;
    const fraud = FRAUD_CASE[p.id] && marks[FRAUD_CASE[p.id]];
    if (fraud === 'confirmed' && person.proposal) status = CONFIRMED[person.proposal.kind];
    else if (fraud === 'declined') status = 'active';
    else if (fraud === 'suspended') status = 'suspended';
    const d: Decision | undefined = vendors.decisions[p.id];
    if (d && p.status === 'verifying') status = d.kind === 'approved' ? 'active' : d.kind === 'rejected' ? 'rejected' : 'documents';
    if (changes[p.id]) status = changes[p.id];
    return { ...person, status, changed: !!changes[p.id] || !!fraud };
  });
}

export type PersonNow = ReturnType<typeof usePeople>[number];
