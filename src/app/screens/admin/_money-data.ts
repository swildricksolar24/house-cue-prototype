import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { MONTHS_SHORT } from '../../../components/DatePicker/DatePicker';
import { dollarsMaybeCents } from '../../format';
import { createSignal, loadJson, saveJson } from '../../prototype/store';

/**
 * Placeholder data for the admin console's money pages: AD07 Payments and holdback ledger (with its Clawbacks and
 * freezes (AD33) and Vendor subscriptions (AD37) tabs) and AD08 Payout release and overrides. One set of jobs, pros
 * and amounts so the pages agree with each other and with the support console (support/_support-data.ts):
 * - J-20931, the water heater repair (Copperwick Pipe Co., Phoenix): $383 charged and held until sign-off, booking fee
 *   $12.80 (5% · Free at booking), fee credit $11.25, 10% holdback $38.30 until Dec 20. Its release is paused for the
 *   rater review that support adjudicates on SS25 (case "wh"); a decision there resumes (or keeps) the hold here.
 * - J-19004, the drain clearing (Copperwick, Tucson): $650 held while the homeowner's appeal is with admin (SS09 → AD09).
 * - Copperwick owes the $120 clawback from the J-19004 dispute ruling, due Nov 19, as support's Vendor 360 shows; its
 *   plan is Free (5%), as Vendor 360 shows, so the "in grace" Pro subscription Figma gives Copperwick on AD37 belongs to
 *   Ironwood Plumbing (support's other Phoenix plumber) here.
 * - The other paused releases are SS25's other open photo-review cases; the two holds past their release date are the
 *   ones AD01's alert counts. Figma's placeholder parties ("Vendor", "Vendor · Phoenix", "Vendor · Tucson") get
 *   invented names.
 * What the admin does on a visit (release, extend, retry, payment plans, write-offs, subscription fixes) is kept for the
 * session, and each action adds a ledger row (time "Just now"), so AD07 shows what AD08 did.
 */

export type Pill = { label: string; tone: StatusTone };

/** "Jan 9, 2027" from "2027-01-09" */
export function dayLabel(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS_SHORT[m - 1]} ${d}, ${y}`;
}
export const money = dollarsMaybeCents;

/* ---------------- Ledger (AD07) ---------------- */

export const LEDGER_FILTERS = ['Holds', 'Fees', 'Holdbacks', 'Releases', 'Refunds', 'Instant payouts'] as const;
export type LedgerFilter = (typeof LEDGER_FILTERS)[number];

export type LedgerRow = {
  id: string;
  time: string;
  type: string;
  /** The type chip it's counted under (none: All types only) */
  filter: LedgerFilter | null;
  job: string;
  party: string;
  amount: string;
  /** Rate locked at booking (Figma's column) */
  rate: string;
  status: Pill;
  /** The held payout on AD08 this row belongs to */
  payout?: string;
};

/** Figma's seven rows (first), then the rows that make each type chip and AD08's holds show up in the ledger */
const LEDGER: LedgerRow[] = [
  { id: 'l1', time: 'Nov 20, 11:40', type: 'Hold', filter: 'Holds', job: 'J-20931 · water heater', party: 'Homeowner', amount: '$383', rate: '—', status: { label: 'Held', tone: 'warning' }, payout: 'J-20931' },
  { id: 'l2', time: 'Nov 20, 11:40', type: 'Booking fee', filter: 'Fees', job: 'J-20931', party: 'Copperwick Pipe Co.', amount: '−$12.80', rate: '5% · Free', status: { label: 'Pending sign-off', tone: 'warning' }, payout: 'J-20931' },
  { id: 'l3', time: 'Nov 20, 11:40', type: 'Holdback', filter: 'Holdbacks', job: 'J-20931', party: 'Copperwick Pipe Co.', amount: '$38.30', rate: '10% · 30 days', status: { label: 'Until Dec 20', tone: 'info' }, payout: 'J-20931' },
  { id: 'l4', time: 'Nov 21, 09:10', type: 'Release paused', filter: 'Releases', job: 'J-20931', party: 'Rater review (SS25)', amount: '$344.70', rate: '—', status: { label: 'Paused', tone: 'warning' }, payout: 'J-20931' },
  { id: 'l5', time: 'Nov 20, 11:40', type: 'Fee credit applied', filter: 'Fees', job: 'J-20931', party: 'Copperwick Pipe Co.', amount: '+$11.25', rate: 'credits first', status: { label: 'Applied', tone: 'success' }, payout: 'J-20931' },
  { id: 'l6', time: 'Nov 19, 16:02', type: 'Instant payout fee', filter: 'Instant payouts', job: '—', party: 'Zephyrline HVAC', amount: '−$31.00', rate: '2.5%', status: { label: 'Paid', tone: 'success' } },
  { id: 'l7', time: 'Nov 19, 09:15', type: 'Refund (void)', filter: 'Refunds', job: 'J-20512', party: 'Homeowner', amount: '$49', rate: '—', status: { label: 'Voided', tone: 'neutral' } },
  { id: 'l8', time: 'Nov 18, 06:00', type: 'Payout', filter: 'Releases', job: '—', party: 'Ironwood Plumbing', amount: '$212.40', rate: '—', status: { label: 'Failed · bank rejected', tone: 'danger' } },
  { id: 'l9', time: 'Nov 17, 00:00', type: 'Holdback', filter: 'Holdbacks', job: 'J-20702 · pool pump', party: 'Sonoran Pool Care', amount: '$41', rate: '10% · 30 days', status: { label: 'Past Nov 17', tone: 'danger' }, payout: 'J-20702' },
  { id: 'l10', time: 'Nov 16, 00:00', type: 'Holdback', filter: 'Holdbacks', job: 'J-20688 · ceiling fan', party: 'Mesquite Electric', amount: '$24.50', rate: '10% · 30 days', status: { label: 'Past Nov 16', tone: 'danger' }, payout: 'J-20688' },
  { id: 'l11', time: 'Nov 4, 00:00', type: 'Holdback released', filter: 'Releases', job: 'J-20722 · AC repair', party: 'Zephyrline HVAC', amount: '$18.90', rate: '10% · 30 days', status: { label: 'Released', tone: 'success' } },
  { id: 'l12', time: 'Nov 3, 10:20', type: 'Hold', filter: 'Holds', job: 'J-19004 · drain clearing', party: 'Homeowner', amount: '$650', rate: '—', status: { label: 'Held · appeal', tone: 'warning' }, payout: 'J-19004' },
];

/* ---------------- Held payouts (AD08) ---------------- */

export type PayoutKind = 'dispute' | 'paused' | 'overdue';

export type Payout = {
  /** Job ID */
  id: string;
  job: string;
  pro: string;
  metro: 'Phoenix' | 'Tucson';
  kind: PayoutKind;
  /** Charged on the job */
  total: number;
  /** Held now */
  held: number;
  holdback: number;
  holdbackRelease: string;
  feeLabel: string;
  fee: string;
  /** Lines between the fee and what's held (fee credits) */
  extra?: [string, string][];
  /** Already paid out to the pro */
  released: number;
  /** Status pill before any decision, and the line under it */
  status: Pill;
  why: string;
  openItem: string;
  /** SS25 photo-review case (the release waits for it) */
  caseId?: string;
  /** What "Extend the hold" says for this job */
  extendHint: string;
  /** Admin Demo's override for this job */
  demo: { option: 'release' | 'extend'; until: string; reason: string };
};

export const PAYOUTS: Payout[] = [
  {
    id: 'J-19004',
    job: 'Drain clearing',
    pro: 'Copperwick Pipe Co.',
    metro: 'Tucson',
    kind: 'dispute',
    total: 650,
    held: 650,
    holdback: 65,
    holdbackRelease: '30 days after the ruling',
    feeLabel: 'Booking fee (5% · Free at booking)',
    fee: '$27.50',
    released: 0,
    status: { label: 'Held · appeal', tone: 'warning' },
    why: 'Appeal with admin (AD09) · senior review',
    openItem: 'Appeal open · $250 fee paid',
    extendHint: 'While the appeal is open',
    demo: { option: 'extend', until: '2027-01-09', reason: 'Appeal open · waiting on the AD09 ruling' },
  },
  {
    id: 'J-20931',
    job: 'Water heater repair',
    pro: 'Copperwick Pipe Co.',
    metro: 'Phoenix',
    kind: 'paused',
    total: 383,
    held: 383,
    holdback: 38.3,
    holdbackRelease: 'Dec 20',
    feeLabel: 'Booking fee (5% · Free at booking)',
    fee: '$12.80',
    extra: [['Fee credit applied', '+$11.25']],
    released: 0,
    status: { label: 'Paused · rater review', tone: 'warning' },
    why: 'Raters split 1–1 · clock paused (SS25)',
    openItem: 'Photo review (SS25)',
    caseId: 'wh',
    extendHint: 'While the photo review is open',
    demo: { option: 'extend', until: '2026-11-28', reason: 'Raters split on the T&P discharge photos' },
  },
  ...(
    [
      ['J-20944', 'AC tune-up', 'Cholla Air & Heat', 129, 'ac', 'Charge reading cut off · paused 9 h'],
      ['J-20952', 'Garage door spring', 'Arcadia Door Works', 285, 'gd', 'Photo repeats an earlier upload · paused 4 h'],
      ['J-20958', 'Drain clearing', 'Ironwood Plumbing', 189, 'dc', 'Photo time mismatch · paused 2 h'],
      ['J-20963', 'Faucet replacement', 'Roadrunner Plumbing', 164, 'fr', 'Raters split 1–1 · paused 6 h'],
      ['J-20970', 'Water softener install', 'Roadrunner Plumbing', 890, 'ws', 'Raters split 1–1 · paused 1 h'],
    ] as const
  ).map(
    ([id, job, pro, total, caseId, why]): Payout => ({
      id,
      job,
      pro,
      metro: 'Phoenix',
      kind: 'paused',
      total,
      held: total,
      holdback: Math.round(total * 10) / 100,
      holdbackRelease: '30 days after sign-off',
      feeLabel: 'Booking fee (5% · Free at booking)',
      fee: money(Math.round(total * 5) / 100),
      released: 0,
      status: { label: 'Paused · rater review', tone: 'warning' },
      why,
      openItem: 'Photo review (SS25)',
      caseId,
      extendHint: 'While the photo review is open',
      demo: { option: 'extend', until: '2026-11-28', reason: 'Photo review still open' },
    }),
  ),
  {
    id: 'J-20688',
    job: 'Ceiling fan install',
    pro: 'Mesquite Electric',
    metro: 'Phoenix',
    kind: 'overdue',
    total: 245,
    held: 24.5,
    holdback: 24.5,
    holdbackRelease: 'Nov 16 · past due',
    feeLabel: 'Booking fee (2.5% · Pro at booking)',
    fee: '$6.13',
    released: 214.37,
    status: { label: 'Past release date', tone: 'danger' },
    why: 'Holdback due Nov 16 · release job failed',
    openItem: 'None',
    extendHint: 'Keep it held to a new date',
    demo: { option: 'release', until: '', reason: 'Holdback past due · no open items' },
  },
  {
    id: 'J-20702',
    job: 'Pool pump repair',
    pro: 'Sonoran Pool Care',
    metro: 'Tucson',
    kind: 'overdue',
    total: 410,
    held: 41,
    holdback: 41,
    holdbackRelease: 'Nov 17 · past due',
    feeLabel: 'Booking fee (5% · Free at booking)',
    fee: '$20.50',
    released: 348.5,
    status: { label: 'Past release date', tone: 'danger' },
    why: 'Holdback due Nov 17 · release job failed',
    openItem: 'None',
    extendHint: 'Keep it held to a new date',
    demo: { option: 'release', until: '', reason: 'Holdback past due · no open items' },
  },
];

export const payoutById = (id: string | null) => PAYOUTS.find((p) => p.id === id);

/** The payout that failed at the bank (AD08's Failed payouts card; Figma: "Vendor · $212.40") */
export const FAILED_PAYOUT = { id: 'P-7790', pro: 'Ironwood Plumbing', amount: 212.4, line: 'Bank rejected · Nov 18' };

/* ---------------- Clawbacks and freezes (AD33) ---------------- */

export type Clawback = {
  id: string;
  vendor: string;
  metro: 'Phoenix' | 'Tucson';
  owed: number;
  why: string;
  recovered: number;
  recoveredFrom: string;
  due: string;
  status: Pill;
  frozen: boolean;
  /** Extra facts for the card (Frozen since, Freeze …) */
  facts: [string, string][];
  demo: { option: 'plan' | 'writeoff'; amount: string; reason: string };
};

export const CLAWBACKS: Clawback[] = [
  {
    id: 'copperwick',
    vendor: 'Copperwick Pipe Co.',
    metro: 'Tucson',
    owed: 120,
    why: 'dispute ruling, job J-19004',
    recovered: 0,
    recoveredFrom: '',
    due: 'Nov 19',
    status: { label: 'Freeze in 2 days', tone: 'warning' },
    frozen: false,
    facts: [
      ['Due', 'Wed, Nov 19 (3 business days)'],
      ['Freeze', 'Starts automatically if unpaid'],
    ],
    demo: { option: 'plan', amount: '$40', reason: 'Vendor asked to pay over three weeks' },
  },
  {
    id: 'papago',
    vendor: 'Papago Garage Doors',
    metro: 'Phoenix',
    owed: 410,
    why: 'lost chargeback',
    recovered: 150,
    recoveredFrom: 'from payouts',
    due: 'Nov 12',
    status: { label: 'Frozen', tone: 'danger' },
    frozen: true,
    facts: [['Frozen since', 'Nov 13']],
    demo: { option: 'plan', amount: '$65', reason: 'Vendor agreed to weekly deductions' },
  },
  {
    id: 'rillito',
    vendor: 'Rillito Pest Control',
    metro: 'Tucson',
    owed: 65,
    why: 'refund on a re-treatment',
    recovered: 0,
    recoveredFrom: '',
    due: '—',
    status: { label: 'Appeal pause', tone: 'info' },
    frozen: false,
    facts: [['Paused', 'The vendor appealed · recovery waits for the ruling']],
    demo: { option: 'writeoff', amount: '$65', reason: 'Appeal upheld for the vendor' },
  },
];

/* ---------------- Vendor subscriptions (AD37) ---------------- */

export type Subscription = {
  id: string;
  vendor: string;
  metro: 'Phoenix' | 'Tucson';
  plan: string;
  minimumEnds: string;
  nextBill: string;
  status: Pill;
  failedCharge?: string;
  revert?: string;
};

export const SUBSCRIPTIONS: Subscription[] = [
  {
    id: 'ironwood',
    vendor: 'Ironwood Plumbing',
    metro: 'Phoenix',
    plan: 'Pro',
    minimumEnds: 'Feb 4, 2027',
    nextBill: 'Dec 4',
    status: { label: 'In grace', tone: 'warning' },
    failedCharge: '$25 · Nov 18 · card expired',
    revert: 'Nov 25 if no payout',
  },
  { id: 'mesquite', vendor: 'Mesquite Electric', metro: 'Phoenix', plan: 'Pro (comped)', minimumEnds: 'Promo', nextBill: '—', status: { label: 'Promo to Feb 1', tone: 'info' } },
  { id: 'copperwick', vendor: 'Copperwick Pipe Co.', metro: 'Tucson', plan: 'Free', minimumEnds: '—', nextBill: '—', status: { label: 'Active', tone: 'success' } },
];

/** Figma's tile counts (the whole platform); the rows above are a few of them */
export const SUB_COUNTS = { paying: 257, promo: 312, promoCap: 500, grace: 9, minimumEnding: 41 };
export const OVERRIDE_CODES = ['Goodwill', 'Service outage', 'Partner deal', 'Billing error'];
export const OVERRIDE_PLANS = ['Pro (comped)', 'Pro', 'Free'];

/* ---------------- What the admin did this session ---------------- */

export type PayoutDecision = { kind: 'released'; amount: number; reason: string } | { kind: 'extended'; until: string; reason: string };
export type ClawDecision = { plan?: { weekly: number; reason: string }; writtenOff?: number; reason?: string };
export type SubDecision = { charged?: boolean; extendedTo?: string; override?: { plan: string; start: string; end: string; code: string; note: string } };

type MoneyState = {
  payouts: Record<string, PayoutDecision>;
  retried: boolean;
  clawbacks: Record<string, ClawDecision>;
  subs: Record<string, SubDecision>;
  /** Ledger rows the admin's actions added, newest first */
  log: LedgerRow[];
};
const KEY = 'hc-admin-money';
const signal = createSignal();
const empty: MoneyState = { payouts: {}, retried: false, clawbacks: {}, subs: {}, log: [] };
const read = (): MoneyState => ({ ...empty, ...loadJson<Partial<MoneyState>>('session', KEY, {}) });
function update(change: (s: MoneyState) => MoneyState) {
  saveJson('session', KEY, change(read()));
  signal.emit();
}
const logRow = (s: MoneyState, row: Omit<LedgerRow, 'id' | 'time'>): LedgerRow[] => [
  { ...row, id: `a${s.log.length + 1}`, time: 'Just now' },
  ...s.log,
];

export function useMoneyState() {
  signal.useChanges();
  return read();
}

export const releasePayout = (p: Payout, reason: string) =>
  update((s) => ({
    ...s,
    payouts: { ...s.payouts, [p.id]: { kind: 'released', amount: p.held, reason } },
    log: logRow(s, {
      type: p.kind === 'overdue' ? 'Holdback released' : 'Released early',
      filter: 'Releases',
      job: p.id,
      party: p.pro,
      amount: money(p.held),
      rate: 'Admin override',
      status: { label: 'Released', tone: 'success' },
      payout: p.id,
    }),
  }));

export const extendHold = (p: Payout, until: string, reason: string) =>
  update((s) => ({
    ...s,
    payouts: { ...s.payouts, [p.id]: { kind: 'extended', until, reason } },
    log: logRow(s, {
      type: 'Hold extended',
      filter: 'Holds',
      job: p.id,
      party: p.pro,
      amount: money(p.held),
      rate: 'Admin override',
      status: { label: `Until ${dayLabel(until).replace(', 2026', '')}`, tone: 'info' },
      payout: p.id,
    }),
  }));

export const retryPayout = () =>
  update((s) => ({
    ...s,
    retried: true,
    log: logRow(s, {
      type: 'Payout retried',
      filter: 'Releases',
      job: '—',
      party: FAILED_PAYOUT.pro,
      amount: money(FAILED_PAYOUT.amount),
      rate: '—',
      status: { label: 'Sent', tone: 'success' },
    }),
  }));

export const setPaymentPlan = (c: Clawback, weekly: number, reason: string) =>
  update((s) => ({
    ...s,
    clawbacks: { ...s.clawbacks, [c.id]: { ...s.clawbacks[c.id], plan: { weekly, reason } } },
    log: logRow(s, {
      type: 'Clawback payment plan',
      filter: null,
      job: '—',
      party: c.vendor,
      amount: `${money(weekly)} a week`,
      rate: 'From payouts',
      status: { label: 'Plan set', tone: 'info' },
    }),
  }));

export const writeOff = (c: Clawback, amount: number, reason: string) =>
  update((s) => ({
    ...s,
    clawbacks: { ...s.clawbacks, [c.id]: { ...s.clawbacks[c.id], writtenOff: (s.clawbacks[c.id]?.writtenOff ?? 0) + amount, reason } },
    log: logRow(s, {
      type: 'Clawback written off',
      filter: null,
      job: '—',
      party: c.vendor,
      amount: `−${money(amount)}`,
      rate: '—',
      status: { label: 'Written off', tone: 'neutral' },
    }),
  }));

export const retrySubCharge = (sub: Subscription) =>
  update((s) => ({
    ...s,
    subs: { ...s.subs, [sub.id]: { ...s.subs[sub.id], charged: true } },
    log: logRow(s, {
      type: 'Pro subscription',
      filter: null,
      job: '—',
      party: sub.vendor,
      amount: '$25',
      rate: 'Pro · monthly',
      status: { label: 'Paid', tone: 'success' },
    }),
  }));

export const extendSubDeadline = (sub: Subscription, to: string) =>
  update((s) => ({ ...s, subs: { ...s.subs, [sub.id]: { ...s.subs[sub.id], extendedTo: to } } }));

export const overridePlan = (sub: Subscription, o: NonNullable<SubDecision['override']>) =>
  update((s) => ({ ...s, subs: { ...s.subs, [sub.id]: { ...s.subs[sub.id], override: o } } }));

/* ---------------- Views that combine the data and the decisions ---------------- */

/** SS25's decision on a payout's photo-review case (support console), if any: "consistent" | "fix" | "retake" */
export const reviewDecision = (p: Payout, marks: Record<string, string>) =>
  p.caseId ? (marks[`adjudicate:${p.caseId}`]?.split('|')[0] as 'consistent' | 'fix' | 'retake' | undefined) : undefined;

/** A held payout as it stands now: status, held amount, whether it can be released */
export function payoutNow(p: Payout, s: MoneyState, marks: Record<string, string>) {
  const d = s.payouts[p.id];
  const review = reviewDecision(p, marks);
  const paused = p.kind === 'paused' && !review;
  let status = p.status;
  let why = p.why;
  if (p.kind === 'paused' && review === 'consistent') {
    status = { label: 'Awaiting sign-off', tone: 'warning' };
    why = p.id === 'J-20931' ? 'Verification passed · auto-approves Nov 24, 8:40 AM' : 'Verification passed · clock resumed';
  } else if (review === 'fix') {
    status = { label: 'Fix requested', tone: 'danger' };
    why = 'Photos not consistent with the spec (SS25)';
  } else if (review === 'retake') {
    status = { label: 'Retake asked', tone: 'warning' };
    why = 'Vendor asked for new photos (SS25)';
  }
  if (d?.kind === 'extended') {
    status = { label: `Held to ${dayLabel(d.until)}`, tone: 'info' };
    why = d.reason;
  }
  if (d?.kind === 'released') {
    status = { label: 'Released', tone: 'success' };
    why = `By you · ${d.reason}`;
  }
  const released = d?.kind === 'released';
  // A release needs a verification pass and no open dispute
  const blocked =
    p.kind === 'dispute'
      ? 'Not while the appeal is open: AD09 rules first'
      : paused
        ? 'Needs a verification pass first (SS25)'
        : review === 'fix' || review === 'retake'
          ? 'The photos didn’t pass verification'
          : null;
  return {
    ...p,
    status,
    why,
    paused,
    openItem: review === 'consistent' ? 'Homeowner sign-off (verification passed)' : p.openItem,
    extendHint: review === 'consistent' ? 'Keep it held to a new date' : p.extendHint,
    releasedNow: released,
    heldNow: released ? 0 : p.held,
    releasedTotal: p.released + (released ? p.held : 0),
    blocked: released ? 'Already released' : blocked,
  };
}
export type PayoutNow = ReturnType<typeof payoutNow>;

/** Every held payout as it stands now */
export function usePayouts(marks: Record<string, string>) {
  const s = useMoneyState();
  return PAYOUTS.map((p) => payoutNow(p, s, marks));
}

/** The ledger as it stands now: the admin's rows on top, the seeded rows with their statuses after the decisions */
export function ledgerNow(s: MoneyState, marks: Record<string, string>): LedgerRow[] {
  const wh = PAYOUTS.find((p) => p.id === 'J-20931')!;
  const whReview = reviewDecision(wh, marks);
  const seeded = LEDGER.map((r) => {
    const d = r.payout ? s.payouts[r.payout] : undefined;
    if (r.id === 'l8' && s.retried) return { ...r, status: { label: 'Retried', tone: 'neutral' as StatusTone } };
    if (r.id === 'l4' && whReview === 'consistent') return { ...r, status: { label: 'Resumed', tone: 'success' as StatusTone } };
    if ((r.type === 'Hold' || r.type === 'Holdback' || r.type === 'Release paused') && d?.kind === 'released')
      return { ...r, status: { label: 'Released', tone: 'success' as StatusTone } };
    if (r.type === 'Hold' && d?.kind === 'extended') return { ...r, status: { label: `Held to ${dayLabel(d.until)}`, tone: 'info' as StatusTone } };
    return r;
  });
  return [...s.log, ...seeded];
}

/** A clawback as it stands now */
export function clawbackNow(c: Clawback, s: MoneyState) {
  const d = s.clawbacks[c.id] ?? {};
  const owed = Math.max(0, c.owed - (d.writtenOff ?? 0));
  let status = c.status;
  if (owed === 0) status = { label: 'Written off', tone: 'neutral' };
  else if (d.plan) status = c.frozen ? { label: `Frozen · plan ${money(d.plan.weekly)}/wk`, tone: 'danger' } : { label: `Plan · ${money(d.plan.weekly)}/wk`, tone: 'info' };
  return { ...c, owedNow: owed, writtenOff: d.writtenOff ?? 0, plan: d.plan, status };
}

/** A subscription as it stands now */
export function subscriptionNow(sub: Subscription, s: MoneyState) {
  const d = s.subs[sub.id] ?? {};
  let { plan, status, minimumEnds, nextBill } = sub;
  let revert = sub.revert;
  const inGrace = !!sub.failedCharge && !d.charged && !d.override;
  if (d.extendedTo && inGrace) revert = `${d.extendedTo} if no payout`;
  if (d.charged) status = { label: 'Active', tone: 'success' };
  if (d.override) {
    plan = d.override.plan;
    minimumEnds = d.override.plan === 'Free' ? '—' : minimumEnds;
    nextBill = d.override.plan === 'Pro' ? nextBill : '—';
    status = { label: `Override to ${dayLabel(d.override.end).replace(/, \d{4}$/, '')}`, tone: 'info' };
  }
  return { ...sub, plan, status, minimumEnds, nextBill, revert, inGrace, decision: d };
}
