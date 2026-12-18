import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { readHelpReports, useHelpState, type HelpReport } from '../../prototype/helpData';
import { createSignal, loadJson, saveJson } from '../../prototype/store';

/**
 * Placeholder data for the J3 support console (SS02 My queue, SS03 Ticket inbox, SS04 Ticket detail, SS05 Live chats,
 * SS06 Customer 360, SS08 Job timeline). Figma's rows, with these review changes so the pages agree with each other:
 * - The refund ticket (#48213) is about a cancelled estimate visit, so its job is J-20917 (Figma: J-20931, which SS08
 *   and Customer 360 draw as the water heater repair). J-20931 links the pro's payout ticket (#48207) instead.
 * - #48213 is in Phoenix (Figma's SS04 says Tucson; the Live chat and Customer 360 put the home at 2218 W Palm Ln, Phoenix).
 * - The inbox and queue share one set of tickets, so the counts on the filters and tiles count the rows shown.
 */

/** Review change: + Form, a problem sent from the app's Help menu (Report a Problem) */
export type Channel = 'Chat' | 'Email' | 'Call-back' | 'Form';

export type Ticket = {
  id: string;
  title: string;
  /** Who asked: the role (inbox) and, for a pro, the business (queue) */
  requester: 'Homeowner' | 'Vendor';
  requesterName?: string;
  type: string;
  channel: Channel;
  metro: 'Phoenix' | 'Tucson';
  lang: 'EN' | 'ES';
  /** Minutes until the reply is due (sorting); `slaLabel` overrides the pill text (a booked call-back) */
  sla: number;
  slaLabel?: string;
  assignee: 'You' | 'Unassigned' | 'Senior queue' | 'Finance';
  linked: string;
  /** Ticket detail (SS04) */
  summary: string;
  tried: string;
  messages: { from: string; text: string }[];
  records: { title: string; meta: string; to?: 'job' | 'customer' | 'vendor'; job?: string }[];
};

export const TICKETS: Ticket[] = [
  {
    id: '48221',
    title: 'Emergency help',
    requester: 'Homeowner',
    type: 'Emergency help',
    channel: 'Chat',
    metro: 'Phoenix',
    lang: 'EN',
    sla: 1,
    assignee: 'Unassigned',
    linked: 'Emergency E-311',
    summary: 'Water is coming through the kitchen ceiling under an upstairs bathroom. The agent sent the shut-off steps and is finding an emergency plumber.',
    tried: 'Agent tried: shut-off steps; two emergency plumbers contacted, one replied.',
    messages: [{ from: 'Homeowner', text: 'I turned the water off but the ceiling is still dripping. Is someone coming?' }],
    records: [
      { title: 'Emergency E-311', meta: 'Opened Nov 21, 7:58 AM · dispatch board' },
      { title: 'Customer 360', meta: 'Open read-only record', to: 'customer' },
    ],
  },
  {
    id: '48213',
    title: 'Refund for cancelled visit',
    requester: 'Homeowner',
    type: 'Refund',
    channel: 'Chat',
    metro: 'Phoenix',
    lang: 'EN',
    sla: 3,
    assignee: 'You',
    linked: 'Job J-20917',
    summary:
      'The homeowner cancelled an estimate visit 30 hours ahead. The vendor’s trip fee of $49 was charged anyway; the homeowner asks for it back.',
    tried: 'Agent tried: explained the 24-hour rule; homeowner asked for a person.',
    messages: [
      { from: 'Homeowner', text: 'The visit was cancelled more than a day ahead. Why was I charged?' },
      { from: 'You', text: 'Thanks for waiting. I can see the charge and I’m checking the cancellation time now.' },
    ],
    records: [
      { title: 'Job J-20917', meta: 'Estimate visit · cancelled Nov 14, 9:12 AM', to: 'job', job: 'J-20917' },
      { title: 'Charge CH-88120', meta: '$49 trip fee · captured' },
      { title: 'Customer 360', meta: 'Open read-only record', to: 'customer' },
    ],
  },
  {
    id: '48207',
    title: 'Payout not received',
    requester: 'Vendor',
    requesterName: 'Copperwick Pipe Co.',
    type: 'Payout',
    channel: 'Chat',
    metro: 'Phoenix',
    lang: 'EN',
    sla: 12,
    assignee: 'You',
    linked: 'Payout P-7781',
    summary:
      'The pro finished the water heater repair on Nov 20 and hasn’t been paid. The job is still awaiting the homeowner’s sign-off: proof photos went to rater review, which paused the auto-approve clock.',
    tried: 'Agent tried: explained the hold; pro asked when the clock ends.',
    messages: [
      { from: 'Copperwick Pipe Co.', text: 'J-20931 was done on the 20th. Where’s my payout?' },
    ],
    records: [
      { title: 'Job J-20931', meta: 'Water heater repair · awaiting sign-off', to: 'job', job: 'J-20931' },
      { title: 'Payout P-7781', meta: '$360.20 · held until sign-off' },
      { title: 'Vendor 360', meta: 'Copperwick Pipe Co. · read-only record', to: 'vendor' },
    ],
  },
  {
    id: '48202',
    title: 'Chargeback evidence',
    requester: 'Vendor',
    requesterName: 'Ironwood Plumbing',
    type: 'Chargeback evidence',
    channel: 'Chat',
    metro: 'Phoenix',
    lang: 'EN',
    sla: 18,
    assignee: 'Finance',
    linked: 'Charge CB-102',
    summary: 'A homeowner’s bank opened a chargeback on a finished drain job. The pro is sending the signed-off photos and invoice as evidence.',
    tried: 'Agent tried: listed the evidence the bank needs.',
    messages: [{ from: 'Ironwood Plumbing', text: 'I’ve uploaded the photos and the invoice. Anything else you need?' }],
    records: [{ title: 'Charge CB-102', meta: '$215 · chargeback opened Nov 18' }],
  },
  {
    id: '48199',
    title: 'Agent booked wrong slot',
    requester: 'Homeowner',
    type: 'Agent action',
    channel: 'Chat',
    metro: 'Tucson',
    lang: 'ES',
    sla: 31,
    assignee: 'You',
    linked: 'Action A-5512',
    summary: 'The agent booked a dryer vent cleaning for Thursday morning; the homeowner had said only afternoons. They want it moved without a fee.',
    tried: 'Agent tried: offered Friday morning; homeowner asked for a person.',
    messages: [{ from: 'Homeowner', text: 'Dije que solo por las tardes. ¿Pueden cambiar la cita sin cobrarme?' }],
    records: [
      { title: 'Action A-5512', meta: 'Booking · Nov 19, 4:02 PM · agent' },
      { title: 'Customer 360', meta: 'Open read-only record', to: 'customer' },
    ],
  },
  {
    id: '48216',
    title: 'Claim dispute',
    requester: 'Vendor',
    requesterName: 'Zephyrline HVAC',
    type: 'Claim dispute',
    channel: 'Email',
    metro: 'Tucson',
    lang: 'EN',
    sla: 40,
    assignee: 'Senior queue',
    linked: 'HCV claim',
    summary: 'A homeowner filed a HouseCue Verified claim for an AC repair. The pro disputes it: the fault was a different part than the one they replaced.',
    tried: 'Agent tried: collected both sides’ photos.',
    messages: [{ from: 'Zephyrline HVAC', text: 'The capacitor we replaced is working. The new fault is the contactor, which wasn’t part of the job.' }],
    records: [{ title: 'HCV claim', meta: 'AC repair · filed Nov 17' }],
  },
  {
    id: '48190',
    title: 'Account recovery',
    requester: 'Homeowner',
    type: 'Recovery',
    channel: 'Call-back',
    metro: 'Phoenix',
    lang: 'EN',
    sla: 120,
    assignee: 'You',
    linked: '—',
    summary: 'The homeowner lost the phone with their email app and can’t get a sign-in code. They asked for a call on their recovery phone.',
    tried: 'Agent tried: sent a code to the recovery phone; it didn’t arrive.',
    messages: [{ from: 'Homeowner', text: 'Please call me back. I can’t get into my email.' }],
    records: [{ title: 'Customer 360', meta: 'Open read-only record', to: 'customer' }],
  },
  {
    id: '48185',
    title: 'Membership charged twice',
    requester: 'Homeowner',
    type: 'Billing',
    channel: 'Call-back',
    metro: 'Tucson',
    lang: 'ES',
    sla: 180,
    slaLabel: 'Call at 2:00 PM',
    assignee: 'You',
    linked: 'Membership',
    summary: 'The homeowner sees two $4.99 membership charges this month and booked a call-back in Spanish.',
    tried: 'Agent tried: found one charge and one pending authorization.',
    messages: [{ from: 'Homeowner', text: 'Me cobraron la membresía dos veces este mes.' }],
    records: [
      { title: 'Membership', meta: 'Monthly $4.99 · next charge Dec 3' },
      { title: 'Customer 360', meta: 'Open read-only record', to: 'customer' },
    ],
  },
];

/** SLA pill: due within 5 min danger, within 15 warning, else success; a booked call-back is warning */
export function slaPill(t: Ticket): { label: string; tone: StatusTone } {
  if (t.slaLabel) return { label: t.slaLabel, tone: 'warning' };
  const label = t.sla < 60 ? `${t.sla} min` : `${Math.round(t.sla / 60)} h`;
  if (t.sla <= 5) return { label: t.assignee === 'You' ? `${t.sla} min left` : label, tone: 'danger' };
  if (t.sla <= 15) return { label, tone: 'warning' };
  return { label, tone: 'success' };
}

/**
 * Review change (Help menu): a problem someone sent with Report a Problem is a new, unassigned ticket in the inbox and
 * the queue: channel Form, due in a business day, with what they wrote, the page they were on and their files.
 */
export function reportTicket(r: HelpReport): Ticket {
  const name = r.name || (r.side === 'pro' ? 'Pro' : 'Homeowner');
  const where = r.page ? `Sent from ${r.page.name} (${r.page.path}) on ${r.page.device}.` : 'Sent without page details.';
  return {
    id: r.id,
    title: `Problem report · ${r.kind}`,
    requester: r.side === 'pro' ? 'Vendor' : 'Homeowner',
    requesterName: name,
    type: 'Problem report',
    channel: 'Form',
    metro: 'Phoenix',
    lang: 'EN',
    sla: 8 * 60,
    assignee: 'Unassigned',
    linked: r.page?.name ?? '—',
    summary: r.text,
    tried: [where, r.files.length ? `Attached: ${r.files.join(', ')}.` : ''].filter(Boolean).join(' '),
    messages: [{ from: name, text: r.text }],
    records: [],
  };
}

export const ticketById = (id: string | null) => TICKETS.find((t) => t.id === id) ?? readHelpReports().map(reportTicket).find((t) => t.id === id);

/* ---------------- What the agent did on this visit (session only) ---------------- */

type SupportState = {
  /** Tickets resolved, with the resolution code */
  resolved: Record<string, string>;
  /** Tickets escalated to the senior queue */
  escalated: string[];
  /** Tickets assigned to you from the inbox */
  assigned: string[];
  /** Replies you sent, per ticket */
  replies: Record<string, string[]>;
  /** Refunds requested, per ticket */
  refunds: string[];
  /** Everything else decided on this visit, by page: 'refund:r2' → 'approved', 'cancel:J-20977' → the fee, … */
  marks: Record<string, string>;
};
const KEY = 'hc-support-state';
const signal = createSignal();
const empty: SupportState = { resolved: {}, escalated: [], assigned: [], replies: {}, refunds: [], marks: {} };
const read = (): SupportState => ({ ...empty, ...loadJson<Partial<SupportState>>('session', KEY, {}) });
function update(change: (s: SupportState) => SupportState) {
  saveJson('session', KEY, change(read()));
  signal.emit();
}

export function useSupportState() {
  signal.useChanges();
  return read();
}
export const resolveTicket = (id: string, code: string) => update((s) => ({ ...s, resolved: { ...s.resolved, [id]: code } }));
export const escalateTicket = (id: string) => update((s) => ({ ...s, escalated: [...new Set([...s.escalated, id])] }));
export const assignToMe = (id: string) => update((s) => ({ ...s, assigned: [...new Set([...s.assigned, id])] }));
export const requestRefund = (id: string) => update((s) => ({ ...s, refunds: [...new Set([...s.refunds, id])] }));
export const sendReply = (id: string, text: string) =>
  update((s) => ({ ...s, replies: { ...s.replies, [id]: [...(s.replies[id] ?? []), text] } }));
export const resetSupportState = () => update(() => empty);
/** Records a decision made on a batch 2 page (key: '<what>:<id>') */
export const setMark = (key: string, value: string) => update((s) => ({ ...s, marks: { ...s.marks, [key]: value } }));

/** Every ticket with this visit's changes: assignee (Assign), and open ones only */
export function useTickets() {
  const s = useSupportState();
  const reports = useHelpState().reports.map(reportTicket);
  const tickets = [...reports, ...TICKETS].filter((t) => !s.resolved[t.id] && !s.escalated.includes(t.id)).map((t) =>
    s.assigned.includes(t.id) ? { ...t, assignee: 'You' as const } : t,
  );
  return { tickets: [...tickets].sort((a, b) => a.sla - b.sla), state: s };
}

/* ---------------- Live chats (SS05): the chat tickets assigned to you ---------------- */

export const LIVE_CHATS: { ticket: string; label: string; wait: string }[] = [
  { ticket: '48213', label: 'Homeowner · refund', wait: '0:42' },
  { ticket: '48207', label: 'Vendor · payout', wait: '2:10' },
  { ticket: '48199', label: 'Homeowner · ES · agent action', wait: '0:05' },
];

export const CANNED: Record<'EN' | 'ES', { title: string; text: string }[]> = {
  EN: [
    { title: 'Refund under review', text: 'We’ve sent your refund for approval. You’ll get an email as soon as it’s done, usually within one business day.' },
    { title: 'Cancellation rules', text: 'Free up to 24 hours before the visit. After that the pro’s trip fee may apply, as shown when you booked.' },
    { title: 'Hold explained', text: 'We hold payment until you sign off on the work, so you only pay for a job you’re happy with.' },
  ],
  ES: [
    { title: 'Reembolso en revisión', text: 'Enviamos su reembolso para aprobación. Le avisaremos por correo cuando esté listo, normalmente en un día hábil.' },
    { title: 'Reglas de cancelación', text: 'Gratis hasta 24 horas antes de la visita. Después puede aplicarse la tarifa de viaje del profesional.' },
    { title: 'Retención explicada', text: 'Retenemos el pago hasta que usted apruebe el trabajo, así solo paga por un trabajo con el que está satisfecho.' },
  ],
};

/** Customer card on Live chats, per chat */
export const CHAT_CUSTOMER: Record<string, [string, string][]> = {
  '48213': [
    ['Plan', 'Member · monthly'],
    ['Home', '2218 W Palm Ln, Phoenix'],
    ['Open jobs', '1'],
  ],
  '48207': [
    ['Business', 'Copperwick Pipe Co.'],
    ['Plan', 'Pro · monthly'],
    ['Open jobs', '2'],
  ],
  '48199': [
    ['Plan', 'Free'],
    ['Home', '4410 E Fort Lowell Rd, Tucson'],
    ['Open jobs', '1'],
  ],
};

/* ---------------- Jobs (SS08 Job timeline) ---------------- */

export type SupportJob = {
  id: string;
  title: string;
  meta: string;
  events: { title: string; meta: string; state: 'done' | 'current' }[];
  money: [string, string][];
  linked: { title: string; meta: string; ticket?: string }[];
  /** The ticket Open ticket opens */
  ticket: string;
  /** Not started yet, so support can record a cancellation (SS23) */
  scheduled?: { booked: string; confirmed: string; when: string };
  /** Vendor 360 (SS07) has this pro */
  vendor360?: boolean;
  /** The Jobs list (SS08 from the nav): status, amount and when it last changed */
  status: string;
  tone: StatusTone;
  amount: string;
  updated: string;
  /** Has a dispute case (SS09) */
  disputeCase?: boolean;
};

export const JOBS: SupportJob[] = [
  {
    id: 'J-20931',
    title: 'water heater repair',
    meta: 'Homeowner · Copperwick Pipe Co. · Phoenix',
    events: [
      { title: 'Request sent to 5 vendors', meta: 'Nov 12, 8:40 AM · agent', state: 'done' },
      { title: 'Quote $373 received', meta: 'Nov 12, 1:15 PM · vendor', state: 'done' },
      { title: 'Agent asked for a better price', meta: 'Nov 12, 1:20 PM · agent', state: 'done' },
      { title: 'Booked at $335', meta: 'Nov 13, 9:02 AM · homeowner approved', state: 'done' },
      { title: 'Arrived · in progress', meta: 'Nov 20, 9:02 AM · vendor', state: 'done' },
      { title: 'Change order +$48 approved', meta: 'Nov 20, 10:15 AM · homeowner', state: 'done' },
      {
        title: 'Completed · awaiting sign-off',
        meta: 'Nov 20, 11:40 AM · auto-approves Nov 23 if photos are consistent (before the pause)',
        state: 'current',
      },
      { title: 'Proof photos flagged for review', meta: 'Nov 20, 11:52 AM · rater review · 72 h clock paused', state: 'done' },
      {
        title: 'Rater review: consistent with the spec',
        meta: 'Nov 21, 9:10 AM · clock resumed · now auto-approves Nov 24, 8:40 AM (21 h 30 m pause added)',
        state: 'current',
      },
    ],
    money: [
      ['Charged and held', '$383'],
      ['Vendor fee (5% · Free at booking)', '$12.80'],
      ['Holdback', '10% for 30 days'],
    ],
    linked: [
      { title: 'Messages', meta: '12 messages · 1 call log' },
      { title: 'Disputes', meta: 'None' },
      { title: 'Tickets', meta: '#48207', ticket: '48207' },
    ],
    ticket: '48207',
    vendor360: true,
    status: 'Awaiting sign-off',
    tone: 'warning',
    amount: '$373',
    updated: 'Nov 21',
  },
  {
    id: 'J-20917',
    title: 'estimate visit',
    meta: 'Homeowner · Ironwood Plumbing · Phoenix',
    events: [
      { title: 'Request sent to 4 vendors', meta: 'Nov 10, 3:12 PM · agent', state: 'done' },
      { title: 'Estimate visit offered · $49 trip fee', meta: 'Nov 11, 10:30 AM · vendor', state: 'done' },
      { title: 'Booked for Nov 15, 3:00 PM', meta: 'Nov 11, 11:05 AM · homeowner approved', state: 'done' },
      { title: 'Cancelled 30 hours ahead', meta: 'Nov 14, 9:12 AM · homeowner', state: 'done' },
      { title: 'Trip fee $49 charged', meta: 'Nov 14, 9:13 AM · vendor’s cancellation policy', state: 'done' },
      { title: 'Ticket opened · refund asked', meta: 'Nov 14, 9:40 AM · homeowner asked for a person', state: 'current' },
    ],
    money: [
      ['Charged', '$49 trip fee'],
      ['Vendor fee', '$0 · no work done'],
      ['Refund', 'Not requested yet'],
    ],
    linked: [
      { title: 'Messages', meta: '4 messages' },
      { title: 'Disputes', meta: 'None' },
      { title: 'Tickets', meta: '#48213', ticket: '48213' },
    ],
    ticket: '48213',
    status: 'Cancelled',
    tone: 'neutral',
    amount: '$49 trip fee',
    updated: 'Nov 14',
  },
];

JOBS.push({
  id: 'J-20977',
  title: 'faucet replacement',
  meta: 'Homeowner · Ironwood Plumbing · Phoenix',
  events: [
    { title: 'Booked', meta: 'Nov 14', state: 'done' },
    { title: 'Confirmed by vendor', meta: 'Nov 14', state: 'done' },
    { title: 'Scheduled', meta: 'Fri, Nov 21 · 1–3 PM', state: 'current' },
  ],
  money: [
    ['Charged and held', '$164'],
    ['Late-cancel fee (vendor terms)', '$40 inside 24 h'],
    ['Holdback', '10% for 30 days'],
  ],
  linked: [
    { title: 'Messages', meta: '3 messages' },
    { title: 'Disputes', meta: 'None' },
    { title: 'Tickets', meta: 'None · homeowner called support Nov 20' },
  ],
  ticket: '',
  scheduled: { booked: 'Nov 14', confirmed: 'Nov 14', when: 'Fri, Nov 21 · 1–3 PM' },
  status: 'Scheduled',
  tone: 'info',
  amount: '$164',
  updated: 'Nov 14',
});

/* Review change: two jobs the console names elsewhere get timelines, for the Jobs list (Customer 360's AC repair,
   Vendor 360's disputed drain clearing) */
JOBS.push(
  {
    id: 'J-19004',
    title: 'drain clearing',
    meta: 'Homeowner · Copperwick Pipe Co. · Tucson',
    events: [
      { title: 'Booked at $650', meta: 'Nov 3, 10:20 AM · homeowner approved', state: 'done' },
      { title: 'Done · photos uploaded', meta: 'Nov 5, 4:10 PM · vendor', state: 'done' },
      { title: 'Dispute opened · drain backed up again', meta: 'Nov 7, 8:15 AM · homeowner', state: 'done' },
      { title: 'AI ruling · vendor keeps $530, $120 refunded', meta: 'Nov 10, 2:00 PM · agent', state: 'done' },
      { title: 'Appealed to a person · $250 fee paid', meta: 'Nov 17, 9:30 AM · homeowner · senior review', state: 'current' },
    ],
    money: [
      ['Charged and held', '$650'],
      ['Appeal fee', '$250 · refunded if upheld, even in part'],
      ['Payout', 'Held until the appeal is decided'],
    ],
    linked: [
      { title: 'Messages', meta: '9 messages · 2 photos' },
      { title: 'Tickets', meta: 'None' },
    ],
    ticket: '',
    vendor360: true,
    disputeCase: true,
    status: 'Disputed',
    tone: 'warning',
    amount: '$650 held',
    updated: 'Nov 17',
  },
  {
    id: 'J-20722',
    title: 'AC repair',
    meta: 'Homeowner · Zephyrline HVAC · Tucson',
    events: [
      { title: 'Request sent to 3 vendors', meta: 'Sep 30, 6:05 PM · agent', state: 'done' },
      { title: 'Booked at $189', meta: 'Oct 1, 9:12 AM · homeowner approved', state: 'done' },
      { title: 'Done · capacitor replaced', meta: 'Oct 4, 11:30 AM · vendor', state: 'done' },
      { title: 'Signed off', meta: 'Oct 5, 8:02 AM · homeowner', state: 'done' },
      { title: 'Paid out', meta: 'Oct 8 · $170.10 to the vendor', state: 'current' },
    ],
    money: [
      ['Charged', '$189'],
      ['Vendor payout', '$170.10 · paid Oct 8'],
      ['Holdback', '10% until Nov 4 · released'],
    ],
    linked: [
      { title: 'Messages', meta: '5 messages' },
      { title: 'Disputes', meta: 'None' },
      { title: 'Tickets', meta: 'None' },
    ],
    ticket: '',
    status: 'Completed',
    tone: 'success',
    amount: '$189',
    updated: 'Oct 8',
  },
);

export const jobById = (id: string | null) => JOBS.find((j) => j.id === id) ?? JOBS[0];
/** The pro and metro from a job's meta ("Homeowner · <pro> · <metro>") */
export const jobParts = (j: SupportJob) => {
  const [, pro = '', metro = ''] = j.meta.split(' · ');
  return { pro, metro };
};

/* ---------------- Customer 360 (SS06): the homeowner on #48213 ---------------- */

export const CUSTOMER = {
  since: 'Read-only · member since Mar 2026 · EN',
  tiles: [
    { label: 'Membership', value: 'Member', meta: 'Monthly $4.99 · 2218 W Palm Ln' },
    { label: 'Homes', value: '2', meta: 'Phoenix · Tucson' },
    { label: 'Held now', value: '$373', meta: '1 job awaiting sign-off' },
    { label: 'Open disputes', value: '0', meta: '' },
  ],
  account: [
    ['Sign-in', 'Email code · Apple'],
    ['Recovery phone', 'On file (recovery only)'],
    ['Household', '2 members · 1 caregiver'],
    ['Agent spend cap', '$300 · ask before rebooking'],
    ['Status', 'Active'],
  ] as [string, string][],
  jobs: [
    { job: 'Water heater repair', id: 'J-20931', home: '2218 W Palm Ln', status: 'Awaiting sign-off', tone: 'warning' as StatusTone, amount: '$373' },
    { job: 'AC repair', id: 'J-20722', home: '5530 E Saguaro Dr', status: 'Completed', tone: 'success' as StatusTone, amount: '$189' },
    { job: 'Estimate visit', id: 'J-20917', home: '2218 W Palm Ln', status: 'Cancelled', tone: 'neutral' as StatusTone, amount: '$49 trip fee' },
  ],
  homes: [
    { address: '2218 W Palm Ln', city: 'Phoenix, AZ 85015', role: 'Owner · primary', systems: '14 items · 6 rooms' },
    { address: '5530 E Saguaro Dr', city: 'Tucson, AZ 85750', role: 'Owner · second home', systems: '9 items · 5 rooms' },
  ],
  payments: [
    { what: 'Water heater repair · J-20931', when: 'Nov 13', amount: '$383', status: 'Held until sign-off', tone: 'warning' as StatusTone },
    { what: 'Trip fee · J-20917', when: 'Nov 14', amount: '$49', status: 'Captured', tone: 'neutral' as StatusTone },
    { what: 'Membership · monthly', when: 'Nov 3', amount: '$4.99', status: 'Paid', tone: 'success' as StatusTone },
    { what: 'AC repair · J-20722', when: 'Oct 8', amount: '$189', status: 'Paid', tone: 'success' as StatusTone },
  ],
  agent: [
    { what: 'Asked Copperwick Pipe Co. for a better price', when: 'Nov 12, 1:20 PM', result: '$373 → $335' },
    { what: 'Booked the water heater repair', when: 'Nov 13, 9:02 AM', result: 'Homeowner approved' },
    { what: 'Explained the 24-hour cancellation rule', when: 'Nov 14, 9:35 AM', result: 'Handed off to a person' },
    { what: 'Planned the AC tune-up', when: 'Oct 2, 8:00 AM', result: 'On the maintenance plan' },
  ],
};

/* ---------------- Disputes (SS09): the list and each case ---------------- */

export type DisputeStage = 'appeal' | 'reviewing' | 'ruled' | 'closed';
type Evidence = { photos: number; video?: boolean; summary: string; more: string };
export type DisputeCase = {
  /** The job's ID; the case opens with ?case= */
  id: string;
  work: string;
  pro: string;
  metro: string;
  stage: DisputeStage;
  status: string;
  tone: StatusTone;
  amount: string;
  updated: string;
  title: string;
  subtitle: string;
  tiles: { label: string; value: string; meta: string }[];
  events: { title: string; meta: string; state: 'done' | 'current' }[];
  statement: string;
  evidence: { homeowner: Evidence; vendor: Evidence };
  /** What happens next, for a case support doesn't decide */
  next?: string;
  /** Has a job timeline (SS08) */
  job?: boolean;
};

/* Review change: Figma draws one appeal (J-19004); three more disputes, at other stages, fill the list */
export const DISPUTES: DisputeCase[] = [
  {
    id: 'J-19004',
    work: 'Drain clearing',
    pro: 'Copperwick Pipe Co.',
    metro: 'Tucson',
    stage: 'appeal',
    status: 'Appeal · senior review',
    tone: 'info',
    amount: '$650 held',
    updated: 'Nov 17',
    title: 'Appeal · job J-19004 · drain clearing',
    subtitle: 'Homeowner appealed the AI ruling · disputed $650 · fee $250 paid · senior review',
    tiles: [
      { label: 'Disputed', value: '$650', meta: 'Held' },
      { label: 'AI ruling', value: '$120', meta: 'Partial refund' },
      { label: 'Appeal fee', value: '$250', meta: 'Paid · refunded if upheld' },
    ],
    events: [
      { title: 'Done · photos uploaded', meta: 'Nov 5, 4:10 PM · vendor', state: 'done' },
      { title: 'Dispute opened · drain backed up again', meta: 'Nov 7, 8:15 AM · homeowner', state: 'done' },
      { title: 'AI ruling · partial refund of $120 from the hold', meta: 'Nov 10, 2:00 PM · the clog returned within 7 days', state: 'done' },
      { title: 'Appealed to a person · $250 fee paid', meta: 'Nov 17, 9:30 AM · homeowner', state: 'current' },
    ],
    statement: 'The drain backed up again after 3 days; the vendor never came back.',
    evidence: {
      homeowner: { photos: 2, video: true, summary: '2 photos · 1 video', more: '4 messages' },
      vendor: { photos: 3, summary: '3 photos', more: 'Invoice · contract terms' },
    },
    job: true,
  },
  {
    id: 'J-20855',
    work: 'Garage door opener',
    pro: 'Saguaro Handyman Co.',
    metro: 'Phoenix',
    stage: 'reviewing',
    status: 'AI reviewing',
    tone: 'neutral',
    amount: '$280 held',
    updated: 'Nov 19',
    title: 'Dispute · job J-20855 · garage door opener',
    subtitle: 'Homeowner disputed the work · $280 held · the AI is reviewing the evidence',
    tiles: [
      { label: 'Disputed', value: '$280', meta: 'Held' },
      { label: 'AI ruling', value: 'Due', meta: 'By Nov 22' },
      { label: 'Appeal fee', value: '—', meta: 'Only if appealed' },
    ],
    events: [
      { title: 'Done · photos uploaded', meta: 'Nov 17, 3:40 PM · vendor', state: 'done' },
      { title: 'Dispute opened · opener still reverses', meta: 'Nov 19, 7:20 AM · homeowner', state: 'done' },
      { title: 'Evidence asked from both sides', meta: 'Nov 19, 7:21 AM · agent · due Nov 21', state: 'current' },
    ],
    statement: 'The door still goes back up halfway down, same as before the visit.',
    evidence: {
      homeowner: { photos: 1, video: true, summary: '1 photo · 1 video', more: '2 messages' },
      vendor: { photos: 0, summary: 'Not sent yet', more: 'Due Nov 21' },
    },
    next: 'The AI rules by Nov 22. If either side appeals, the case comes to senior review here.',
  },
  {
    id: 'J-20640',
    work: 'AC tune-up',
    pro: 'Desert Peak Cooling',
    metro: 'Phoenix',
    stage: 'ruled',
    status: 'Appeal window open',
    tone: 'warning',
    amount: '$140 held',
    updated: 'Nov 15',
    title: 'Dispute · job J-20640 · AC tune-up',
    subtitle: 'The AI ruled for the vendor · either side can appeal until Nov 22',
    tiles: [
      { label: 'Disputed', value: '$140', meta: 'Held until Nov 22' },
      { label: 'AI ruling', value: '$0', meta: 'Vendor keeps it' },
      { label: 'Appeal fee', value: '$250', meta: 'If appealed' },
    ],
    events: [
      { title: 'Done · checklist and gauge photo', meta: 'Nov 8, 10:15 AM · vendor', state: 'done' },
      { title: 'Dispute opened · still not cooling', meta: 'Nov 9, 6:30 PM · homeowner', state: 'done' },
      { title: 'AI ruling · vendor keeps the $140', meta: 'Nov 15, 11:00 AM · the tune-up was done; the fault is a part', state: 'current' },
    ],
    statement: 'The house was 84° the day after the tune-up.',
    evidence: {
      homeowner: { photos: 1, summary: '1 photo (thermostat)', more: '3 messages' },
      vendor: { photos: 2, summary: '2 photos', more: 'Checklist · quote for a new capacitor' },
    },
    next: 'Either side can appeal until Nov 22 ($250 fee). After that the ruling stands and the hold is paid out.',
  },
  {
    id: 'J-20412',
    work: 'Roof leak repair',
    pro: 'Monsoon Roofing',
    metro: 'Tucson',
    stage: 'closed',
    status: 'Closed',
    tone: 'success',
    amount: '$900 paid out',
    updated: 'Oct 30',
    title: 'Appeal · job J-20412 · roof leak repair',
    subtitle: 'Closed · an admin upheld the AI ruling for the vendor on Oct 30',
    tiles: [
      { label: 'Disputed', value: '$900', meta: 'Paid out Oct 31' },
      { label: 'AI ruling', value: '$0', meta: 'Vendor keeps it' },
      { label: 'Appeal fee', value: '$250', meta: 'Kept (not upheld)' },
    ],
    events: [
      { title: 'Dispute opened · leak after the monsoon storm', meta: 'Oct 6 · homeowner', state: 'done' },
      { title: 'AI ruling · vendor keeps the $900', meta: 'Oct 12 · the leak is in another part of the roof', state: 'done' },
      { title: 'Appealed · senior recommended uphold', meta: 'Oct 20 · K. Ruiz', state: 'done' },
      { title: 'Admin upheld the ruling', meta: 'Oct 30 · AD09', state: 'current' },
    ],
    statement: 'Water came through the same ceiling after the first storm.',
    evidence: {
      homeowner: { photos: 3, summary: '3 photos', more: '6 messages' },
      vendor: { photos: 4, video: true, summary: '4 photos · 1 video', more: 'Invoice · roof diagram' },
    },
    next: 'Closed. The ruling stands; nothing more to do.',
  },
];
export const disputeById = (id: string | null) => DISPUTES.find((d) => d.id === id);
