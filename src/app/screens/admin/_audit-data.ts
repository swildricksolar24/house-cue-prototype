import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { adminPath } from './_admin';
import { money, payoutById, useMoneyState } from './_money-data';
import { useModerationMarks } from './_moderation-data';
import { STATUS_PILL, usePeople } from './_people-data';

/**
 * The admin console's System audit log (AD16) and the guide suggestion decisions that write to it (AD41 Guide
 * suggestion review). Same world as the rest of the console:
 * - Staff: Dana Ortiz is the super-admin (you), Ray Molina the senior agent, Priya Shah trust and safety
 *   (_people-data.ts). Figma's admin is "Priya N." (AD16's guide credit entry), kept as drawn.
 * - Job J-19004 (Copperwick Pipe Co., drain clearing, on appeal) is Figma's "Extended hold"; ticket #48199 is Goldie
 *   Wilson's (the View as user session Figma draws); Saguaro Handyman Co. is the trust and safety case (AD26, AD02).
 * - GS-0418 is the water heater suggestion on AD41: approving it replaces Copperwick Pipe Co.'s credited text on step 4,
 *   which removes their credit (audit entry AL-77213, Figma 303:12863).
 * Rows for what the admin does this visit come first: guide decisions (AD41, kept here), fee changes (AD17's session
 * store, read only), payout releases and holds (AD08, _money-data.ts) and account changes (AD02 / AD26, _people-data.ts).
 */

/** The filter chips (Figma: All, Overrides, Kill switch, View as user, Rollbacks, Pricing, Roles) plus Care Library */
export type AuditKind = 'overrides' | 'kill-switch' | 'view-as' | 'rollbacks' | 'pricing' | 'roles' | 'care-library';
export const AUDIT_KINDS: { key: AuditKind; label: string }[] = [
  { key: 'overrides', label: 'Overrides' },
  { key: 'kill-switch', label: 'Kill switch' },
  { key: 'view-as', label: 'View as user' },
  { key: 'rollbacks', label: 'Rollbacks' },
  { key: 'pricing', label: 'Pricing' },
  { key: 'roles', label: 'Roles' },
  { key: 'care-library', label: 'Care Library' },
];

export type AuditLink = { label: string; to: string; link?: boolean };

export type AuditEntry = {
  /** Entry ID, e.g. AL-77213 */
  id: string;
  /** Table time ("Nov 18, 10:20" or "Just now") */
  time: string;
  /** Full timestamp for the detail */
  stamp: string;
  /** Staff role, as Figma's Staff column (Admin, Senior, Super-admin …) */
  staff: string;
  /** Who, under the role */
  name: string;
  action: string;
  object: string;
  reason: string;
  kinds: AuditKind[];
  /** The account a View as user session looked at (AD27 ?user=) */
  personId?: string;
  /** A pill on the detail (Figma: "Care Library") */
  tag?: { label: string; tone: StatusTone };
  /** Detail rows after Staff and Timestamp */
  details: [string, string][];
  note?: string;
  links: AuditLink[];
  /** The AD41 suggestion that wrote it (Undo there removes it) */
  source?: string;
};

const YOU = { staff: 'Super-admin', name: 'Dana Ortiz (you)' };
const from = 'from=system-audit';

/** The guide credit entry Figma draws (303:12863), by Priya N. at 02:14 */
export const GUIDE_CREDIT_ID = 'AL-77213';
export function guideCreditEntry(byYou: boolean): AuditEntry {
  const who = byYou ? YOU : { staff: 'Admin', name: 'Priya N.' };
  return {
    id: GUIDE_CREDIT_ID,
    time: byYou ? 'Just now' : 'Nov 18, 02:14',
    stamp: byYou ? 'Nov 18, 2026 · just now' : 'Nov 18, 2026 · 02:14 MST',
    ...who,
    action: 'Guide credit removed (on approval of GS-0418)',
    object: 'Flush the water heater · step 4',
    reason: 'Credited text modified by approved suggestion GS-0418',
    kinds: ['care-library'],
    tag: { label: 'Care Library', tone: 'info' },
    details: [
      ['Guide', 'Flush the water heater'],
      ['Step', '4 · drain the tank'],
      ['Removed credit', 'Copperwick Pipe Co. (vendor, business name)'],
      ['Approved by', byYou ? 'Dana Ortiz (you), Super-admin' : 'Priya N., Admin'],
      ['Timestamp', byYou ? 'Nov 18, 2026 · just now' : 'Nov 18, 2026 · 02:14 MST'],
      ['Reason', 'Credited text modified by approved suggestion GS-0418'],
    ],
    note: 'New footnote on step 4: “Thanks to Maria G.” The removed contributor sees “Credit removed” in My contributions.',
    links: [
      { label: 'Open suggestion GS-0418', to: adminPath('AD41', `?suggestion=gs-0418&${from}`) },
      { label: 'Open fraud case', to: adminPath('AD26', `?case=rc-0142&${from}`), link: true },
    ],
    source: byYou ? 'gs-0418' : undefined,
  };
}

/** Before this visit, newest first: Figma's four rows, then more so every chip has entries */
const SEEDED: AuditEntry[] = [
  {
    id: 'AL-77231',
    time: 'Nov 18, 10:20',
    stamp: 'Nov 18, 2026 · 10:20 MST',
    staff: 'Admin',
    name: 'Priya N.',
    action: 'Extended hold',
    object: 'Job J-19004',
    reason: 'Warranty claim W-221 open',
    kinds: ['overrides'],
    details: [
      ['Job', 'J-19004 · drain clearing · Copperwick Pipe Co.'],
      ['Held', '$650 until the appeal is decided'],
    ],
    links: [
      { label: 'Open in Payout release and overrides', to: adminPath('AD08', `?${from}`) },
      { label: 'Open the appeal', to: adminPath('AD09', `?case=J-19004&${from}`), link: true },
    ],
  },
  {
    id: 'AL-77229',
    time: 'Nov 18, 09:55',
    stamp: 'Nov 18, 2026 · 09:55 MST',
    staff: 'Senior',
    name: 'Ray Molina',
    action: 'View as user (12 min)',
    object: 'Homeowner',
    reason: 'Ticket #48199',
    kinds: ['view-as'],
    personId: 'goldie-wilson',
    details: [
      ['Account', 'Goldie Wilson · Homeowner · Tucson'],
      ['Session reason', 'Check agent booking'],
      ['Viewed', 'Home, Jobs, Agent · read-only'],
    ],
    links: [{ label: 'Open View as user', to: adminPath('AD27', `?user=goldie-wilson&${from}`) }],
  },
  {
    id: 'AL-77226',
    time: 'Nov 17, 22:10',
    stamp: 'Nov 17, 2026 · 22:10 MST',
    staff: 'Admin',
    name: 'Priya N.',
    action: 'Rolled back change',
    object: 'Care Library · dryer vent',
    reason: 'Unplug step must stay',
    kinds: ['rollbacks', 'care-library'],
    tag: { label: 'Care Library', tone: 'info' },
    details: [
      ['Guide', 'Clean the dryer vent'],
      ['Change rolled back', 'Step 1 edit that dropped “unplug the dryer first”'],
    ],
    links: [{ label: 'Open the Service catalog', to: adminPath('AD13', `?${from}`) }],
  },
  {
    id: 'AL-77224',
    time: 'Nov 17, 16:30',
    stamp: 'Nov 17, 2026 · 16:30 MST',
    staff: 'Admin',
    name: 'Priya N.',
    action: 'Released early',
    object: 'Job J-20544',
    reason: 'Homeowner signed off by phone (ticket #48177)',
    kinds: ['overrides'],
    details: [
      ['Job', 'J-20544 · leak repair · Ironwood Plumbing'],
      ['Released', '$310'],
    ],
    links: [{ label: 'Open in Payout release and overrides', to: adminPath('AD08', `?${from}`) }],
  },
  {
    id: 'AL-77220',
    time: 'Nov 17, 15:40',
    stamp: 'Nov 17, 2026 · 15:40 MST',
    staff: 'Trust and safety',
    name: 'Priya Shah',
    action: 'View as user (8 min)',
    object: 'Vendor',
    reason: 'Fraud case · off-platform jobs',
    kinds: ['view-as'],
    personId: 'saguaro-handyman',
    details: [
      ['Account', 'Saguaro Handyman Co. · Vendor · Phoenix'],
      ['Session reason', 'Fraud review'],
      ['Viewed', 'Home, Jobs · read-only'],
    ],
    links: [{ label: 'Open View as user', to: adminPath('AD27', `?user=saguaro-handyman&${from}`) }],
  },
  {
    id: 'AL-77208',
    time: 'Nov 16, 15:20',
    stamp: 'Nov 16, 2026 · 15:20 MST',
    staff: 'Super-admin',
    name: 'Dana Ortiz (you)',
    action: 'Released the agent',
    object: 'AI agent · Tucson',
    reason: 'Booking fix verified',
    kinds: ['kill-switch'],
    details: [
      ['Halted for', '1 h 15 min'],
      ['Scope', 'Agent bookings in Tucson'],
    ],
    links: [{ label: 'Open the Agent kill switch', to: adminPath('AD24', `?${from}`) }],
  },
  {
    id: 'AL-77205',
    time: 'Nov 16, 14:05',
    stamp: 'Nov 16, 2026 · 14:05 MST',
    staff: 'Super-admin',
    name: 'Dana Ortiz (you)',
    action: 'Halted the agent',
    object: 'AI agent · Tucson',
    reason: 'Wrong-slot bookings (ticket #48199)',
    kinds: ['kill-switch'],
    details: [
      ['Scope', 'Agent bookings in Tucson'],
      ['Open bookings', 'Handed to the support queue'],
    ],
    links: [{ label: 'Open the Agent kill switch', to: adminPath('AD24', `?${from}`) }],
  },
  {
    id: 'AL-77198',
    time: 'Nov 15, 06:00',
    stamp: 'Nov 15, 2026 · 06:00 MST',
    staff: 'System',
    name: 'Insurance re-check',
    action: 'Suspended (auto: insurance)',
    object: 'Rillito Roofing',
    reason: 'General liability lapsed Nov 15',
    kinds: [],
    details: [['Account', 'Rillito Roofing · Vendor · Tucson']],
    links: [{ label: 'Open in User management', to: adminPath('AD02', `?${from}`) }],
  },
  {
    id: 'AL-77186',
    time: 'Nov 14, 11:05',
    stamp: 'Nov 14, 2026 · 11:05 MST',
    staff: 'Senior',
    name: 'Ray Molina',
    action: 'View as user (6 min)',
    object: 'Homeowner',
    reason: 'Ticket #48190',
    kinds: ['view-as'],
    personId: 'jennifer-parker',
    details: [
      ['Account', 'Jennifer Parker · Homeowner · Phoenix'],
      ['Session reason', 'Account recovery'],
      ['Viewed', 'Sign-in page (account locked)'],
    ],
    links: [{ label: 'Open View as user', to: adminPath('AD27', `?user=jennifer-parker&${from}`) }],
  },
  {
    id: 'AL-77170',
    time: 'Nov 10, 09:15',
    stamp: 'Nov 10, 2026 · 09:15 MST',
    staff: 'Super-admin',
    name: 'Dana Ortiz (you)',
    action: 'Changed role',
    object: 'Priya Shah',
    reason: 'Took over the Phoenix and Tucson queues',
    kinds: ['roles'],
    details: [
      ['Before', 'Trust and safety · Phoenix'],
      ['After', 'Trust and safety · all metros'],
    ],
    links: [{ label: 'Open in User management', to: adminPath('AD02', `?${from}`) }],
  },
  {
    id: 'AL-77152',
    time: 'Nov 6, 16:02',
    stamp: 'Nov 6, 2026 · 16:02 MST',
    staff: 'Super-admin',
    name: 'Dana Ortiz (you)',
    action: 'Changed price',
    object: 'Booking fee Pro 2.5% · Free 5%',
    reason: 'Two-tier pricing decision',
    kinds: ['pricing'],
    details: [
      ['Before', '5% of job value'],
      ['After', 'Pro 2.5% · Free 5% of job value, locked at booking'],
      ['Effective', 'Mar 15, 2027'],
    ],
    links: [{ label: 'Open Fees, pricing, surge rules', to: adminPath('AD17', `?${from}`) }],
  },
  {
    id: 'AL-77151',
    time: 'Nov 6, 16:00',
    stamp: 'Nov 6, 2026 · 16:00 MST',
    staff: 'Super-admin',
    name: 'Dana Ortiz (you)',
    action: 'Changed price',
    object: 'Pro plan $25/month',
    reason: 'Two-tier pricing decision',
    kinds: ['pricing'],
    details: [
      ['Before', 'No paid plan'],
      ['After', '$25/month · 3-month minimum · early cancel bills to month 3'],
      ['Effective', 'Mar 15, 2027'],
    ],
    links: [{ label: 'Open Fees, pricing, surge rules', to: adminPath('AD17', `?${from}`) }],
  },
  {
    id: 'AL-77140',
    time: 'Nov 1, 09:00',
    stamp: 'Nov 1, 2026 · 09:00 MST',
    staff: 'Super-admin',
    name: 'Dana Ortiz (you)',
    action: 'Deactivated staff',
    object: 'Kim Lee',
    reason: 'Contract ended Oct 31',
    kinds: ['roles'],
    details: [['Role', 'Support agent · Tucson']],
    links: [{ label: 'Open in User management', to: adminPath('AD02', `?${from}`) }],
  },
  {
    id: 'AL-77102',
    time: 'Oct 12, 14:30',
    stamp: 'Oct 12, 2026 · 14:30 MST',
    staff: 'Admin',
    name: 'Priya N.',
    action: 'Written warning',
    object: 'Saguaro Handyman Co.',
    reason: 'Off-platform job (Oct)',
    kinds: [],
    details: [
      ['Account', 'Saguaro Handyman Co. · Vendor · Phoenix'],
      ['Proposed by', 'Priya Shah, trust and safety'],
    ],
    links: [{ label: 'Open in User management', to: adminPath('AD02', `?${from}`) }],
  },
];

/* ---------------- AD41 guide suggestion decisions and what they logged (session only) ---------------- */

export type GuideDecision = { kind: 'published' | 'rejected'; reason?: string };
type AuditState = {
  guides: Record<string, GuideDecision>;
  /** Wording an admin changed with Edit wording, per suggestion */
  wording: Record<string, string>;
  /** Entries AD41 wrote, newest first */
  entries: AuditEntry[];
};
const KEY = 'hc-admin-audit';
const signal = createSignal();
const empty: AuditState = { guides: {}, wording: {}, entries: [] };
const read = (): AuditState => ({ ...empty, ...loadJson<Partial<AuditState>>('session', KEY, {}) });
function update(change: (s: AuditState) => AuditState) {
  saveJson('session', KEY, change(read()));
  signal.emit();
}

export function useGuideState() {
  signal.useChanges();
  return read();
}

/** Record a guide decision with the entries it logs (replaces any earlier entries from the same suggestion) */
export const decideGuide = (id: string, d: GuideDecision, entries: AuditEntry[]) =>
  update((s) => ({
    ...s,
    guides: { ...s.guides, [id]: d },
    entries: [...entries.map((e) => ({ ...e, source: id })), ...s.entries.filter((e) => e.source !== id)],
  }));

/** Undo a guide decision and its entries */
export const undoGuide = (id: string) =>
  update((s) => {
    const guides = { ...s.guides };
    delete guides[id];
    return { ...s, guides, entries: s.entries.filter((e) => e.source !== id) };
  });

export const setGuideWording = (id: string, text: string | null) =>
  update((s) => {
    const wording = { ...s.wording };
    if (text === null) delete wording[id];
    else wording[id] = text;
    return { ...s, wording };
  });

/** Any other screen can log an entry this visit (e.g. a View as user session) */
export const addAuditEntry = (e: AuditEntry) => update((s) => ({ ...s, entries: [e, ...s.entries] }));

/** Log something an admin just did on another page: by you, just now, with a fresh entry ID */
export const logAuditEntry = (e: Omit<AuditEntry, 'id' | 'time' | 'stamp' | 'staff' | 'name'>) =>
  addAuditEntry({ ...e, ...youDidIt(), id: `AL-${77400 + read().entries.length}` });

/** A new entry ID for something done this visit */
export const nextAuditId = (n: number) => `AL-${77300 + n}`;
export const youDidIt = (): Pick<AuditEntry, 'time' | 'stamp' | 'staff' | 'name'> => ({ time: 'Just now', stamp: 'Nov 18, 2026 · just now', ...YOU });

/* ---------------- What other admin pages did this visit ---------------- */

/** AD17's fee names (its session store keeps fee IDs) */
const FEE_NAMES: Record<string, string> = {
  membership: 'Membership',
  packs: 'AI credit packs',
  included: 'Included credits',
  usage: 'AI usage rates',
  booking: 'Booking fee',
  'pro-plan': 'Pro plan',
  conversion: 'Off-platform conversion fee',
  instant: 'Instant payout',
  appeal: 'Dispute appeal',
};
type FeeChange = { fee: string; before: string; after: string; effective: string; reason: string };

/**
 * The whole log as it stands now, newest first: this visit's entries (AD41's, AD17's fee changes, AD08's payout
 * decisions, AD02 / AD26 account changes), then the seeded ones. `guideCredit` adds Figma's AL-77213 when the admin
 * hasn't approved GS-0418 themselves (?state=guide-credit).
 */
export function useAuditLog(guideCredit: boolean): AuditEntry[] {
  const state = useGuideState();
  const moneyState = useMoneyState();
  const people = usePeople();
  const marks = useModerationMarks();
  // AD17 keeps its changes in session storage; read them so a saved fee change shows here (?from=fees)
  const fees = loadJson<{ changes?: FeeChange[] }>('session', 'hc-admin-fees', {}).changes ?? [];
  let n = state.entries.length;
  const live: AuditEntry[] = [];

  [...fees].reverse().forEach((c) =>
    live.push({
      id: nextAuditId(++n),
      ...youDidIt(),
      action: 'Changed price',
      object: FEE_NAMES[c.fee] ?? c.fee,
      reason: c.reason,
      kinds: ['pricing'],
      details: [
        ['Before', c.before],
        ['After', c.after],
        ['Effective', c.effective],
      ],
      links: [{ label: 'Open Fees, pricing, surge rules', to: adminPath('AD17', `?${from}`) }],
    }),
  );

  Object.entries(moneyState.payouts).forEach(([id, d]) => {
    const p = payoutById(id);
    if (!p) return;
    live.push({
      id: nextAuditId(++n),
      ...youDidIt(),
      action: d.kind === 'released' ? (p.kind === 'overdue' ? 'Released holdback' : 'Released early') : 'Extended hold',
      object: `Job ${p.id}`,
      reason: d.reason,
      kinds: ['overrides'],
      details: [
        ['Job', `${p.id} · ${p.job.toLowerCase()} · ${p.pro}`],
        d.kind === 'released' ? ['Released', money(d.amount)] : ['Held until', d.until],
      ],
      links: [{ label: 'Open in Payout release and overrides', to: adminPath('AD08', `?${from}`) }],
    });
  });

  people
    .filter((p) => p.changed)
    .forEach((p) =>
      live.push({
        id: nextAuditId(++n),
        ...youDidIt(),
        action: p.status === 'active' ? 'Reinstated or proposal declined' : STATUS_PILL[p.status].label,
        object: p.name,
        reason: p.proposal ? 'Trust and safety proposal' : 'Admin decision in User management',
        kinds: p.type === 'Staff' ? ['roles'] : [],
        details: [['Account', `${p.name} · ${p.type} · ${p.metro}`]],
        links: [{ label: 'Open in User management', to: adminPath('AD02', `?${from}`) }],
      }),
    );

  const cluster = marks['fraud:rc-0142'];
  if (cluster === 'discounted' || cluster === 'counted')
    live.push({
      id: nextAuditId(++n),
      ...youDidIt(),
      action: cluster === 'discounted' ? 'Discounted recommendation cluster' : 'Counted recommendations (not fraud)',
      object: 'RC-0142 · Saguaro Spark Electric',
      reason: cluster === 'discounted' ? '6 recommendations in 48 h, 5 from new accounts' : 'Reviewed: not fraud',
      kinds: [],
      details: [['Hold', cluster === 'discounted' ? 'Discounted: never counted toward Reputation' : 'Counted toward Reputation']],
      links: [{ label: 'Open fraud case', to: adminPath('AD26', `?case=rc-0142&${from}`) }],
    });

  const approvedHere = state.entries.some((e) => e.id === GUIDE_CREDIT_ID);
  const figmaCredit = guideCredit && !approvedHere ? [guideCreditEntry(false)] : [];
  return [...state.entries, ...live, ...figmaCredit, ...SEEDED];
}
