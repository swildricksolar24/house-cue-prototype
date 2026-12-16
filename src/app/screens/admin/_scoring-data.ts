import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { adminPath } from './_admin';
import { logAuditEntry } from './_audit-data';

/**
 * Vendor scoring and coverage for the admin settings pages AD25 Scoring and tier configuration, AD36 Score input
 * correction and AD12 Metro and coverage manager. Same world as the vendor app's My score and tier (V36: the five
 * parts and weights 30 / 25 / 20 / 15 / 10, tier lines 85 / 70 / 60, Copperwick Pipe Co. at 78 · Approved) and the
 * vetting pages (_vendor-data.ts: Copperwick Pipe Co. 78 Approved, Mesquite Electric 86 Preferred).
 * - The live network is 412 pros in Phoenix and 184 in Tucson (AD12's Vendors column, Figma). Each pro's five part
 *   scores come from a fixed seed, so a weight or tier-line change can be previewed as "N vendors change tier" per
 *   metro (AD25's tiles). Admin Demo's edit (Stability 15 → 11, Operations 10 → 14) moves 14 in Phoenix and 6 in
 *   Tucson, Figma's numbers.
 * - Tucson's pros by trade add up to 184; Electrical has 3, the "needs 5 for five quotes" alert on AD01.
 * What the admin saves this visit (the scoring config, input corrections, booking per metro) is kept in session
 * storage, so it survives moving between admin pages; every save is logged to the System audit log (AD16).
 */

/* ---------------- Scoring (AD25) ---------------- */

export const PARTS = [
  { name: 'Reputation', inputs: 'Ratings, review count, Google rating' },
  { name: 'Complaints', inputs: 'Disputes, warranty claims' },
  { name: 'Compliance', inputs: 'License, insurance, background' },
  { name: 'Stability', inputs: 'Years, cancellations, pauses' },
  { name: 'Operations', inputs: 'Reply time, on-time arrival' },
] as const;

export type ScoringConfig = {
  /** Reputation, Complaints, Compliance, Stability, Operations (total 100) */
  weights: number[];
  /** Preferred, Approved, Probationary */
  lines: number[];
};
export const DEFAULT_SCORING: ScoringConfig = { weights: [30, 25, 20, 15, 10], lines: [85, 70, 60] };

export type TierIndex = 0 | 1 | 2 | 3;
/** Tier names; the last one reads "Below <Probationary line>" */
export const tierName = (t: TierIndex, lines: number[]) => (['Preferred', 'Approved', 'Probationary'][t] ?? `Below ${lines[2]}`);
export const tierOf = (score: number, lines: number[]): TierIndex => (score >= lines[0] ? 0 : score >= lines[1] ? 1 : score >= lines[2] ? 2 : 3);
export const tierTone = (t: TierIndex): StatusTone => (['success', 'info', 'warning', 'neutral'] as const)[t];

/** A small seeded generator, so the network is the same on every visit */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Each pro's five part scores (0.2–1, share of the part's weight) */
function network(seed: number, size: number): number[][] {
  const r = seeded(seed);
  const out: number[][] = [];
  for (let i = 0; i < size; i++) {
    const q = 0.58 + 0.38 * r();
    out.push([0, 1, 2, 3, 4].map(() => Math.round(Math.min(1, Math.max(0.2, q + (r() - 0.5) * 0.34)) * 100) / 100));
  }
  return out;
}

export type ScoredMetro = 'phoenix' | 'tucson';
export const NETWORK: Record<ScoredMetro, number[][]> = { phoenix: network(412013, 412), tucson: network(184013, 184) };

export const scoreWith = (parts: number[], weights: number[]) => Math.round(parts.reduce((sum, p, i) => sum + p * weights[i], 0));

/** How many pros in a metro sit in each tier under a config */
export function tierCounts(metro: ScoredMetro, c: ScoringConfig) {
  const counts = [0, 0, 0, 0];
  for (const p of NETWORK[metro]) counts[tierOf(scoreWith(p, c.weights), c.lines)]++;
  return counts;
}

export type TierMove = { from: TierIndex; to: TierIndex; count: number };
/** The pros whose tier changes between two configs, grouped by move (most first) */
export function tierMoves(metro: ScoredMetro, from: ScoringConfig, to: ScoringConfig): { total: number; moves: TierMove[] } {
  const map = new Map<string, TierMove>();
  let total = 0;
  for (const p of NETWORK[metro]) {
    const a = tierOf(scoreWith(p, from.weights), from.lines);
    const b = tierOf(scoreWith(p, to.weights), to.lines);
    if (a === b) continue;
    total++;
    const k = `${a}-${b}`;
    const m = map.get(k) ?? { from: a, to: b, count: 0 };
    m.count++;
    map.set(k, m);
  }
  return { total, moves: [...map.values()].sort((x, y) => y.count - x.count) };
}

export const sameConfig = (a: ScoringConfig, b: ScoringConfig) =>
  a.weights.every((w, i) => w === b.weights[i]) && a.lines.every((l, i) => l === b.lines[i]);

/** "Stability 15 → 11, Operations 10 → 14" */
export function describeChange(from: ScoringConfig, to: ScoringConfig) {
  const parts = PARTS.flatMap((p, i) => (from.weights[i] !== to.weights[i] ? [`${p.name} ${from.weights[i]} → ${to.weights[i]}`] : []));
  const lines = ['Preferred', 'Approved', 'Probationary'].flatMap((n, i) => (from.lines[i] !== to.lines[i] ? [`${n} line ${from.lines[i]} → ${to.lines[i]}`] : []));
  return [...parts, ...lines].join(', ');
}

/* ---------------- Disputed score inputs (AD36) ---------------- */

export type DisputedInput = {
  /** The pro (_vendor-data.ts id where they're there) */
  id: string;
  vendor: string;
  metro: 'Phoenix' | 'Tucson';
  score: number;
  input: string;
  source: string;
  /** Index into PARTS */
  part: number;
  /** Points the input takes off at the part's default weight */
  effect: number;
  evidence: string;
  files: number;
  filed: string;
  /** What Admin Demo fills in */
  demoReason: string;
};

export const DISPUTES: DisputedInput[] = [
  {
    id: 'copperwick',
    vendor: 'Copperwick Pipe Co.',
    metro: 'Tucson',
    score: 78,
    input: 'Complaint record #NW-5521',
    source: 'Vendor Network refresh, Oct 30',
    part: 1,
    effect: 6,
    evidence: 'Vendor’s evidence: the complaint belongs to a different business with a similar name.',
    files: 2,
    filed: 'Nov 16',
    demoReason: 'Different EIN on the complaint record',
  },
  {
    id: 'valley-drain',
    vendor: 'Valley Drain Pros',
    metro: 'Phoenix',
    score: 68,
    input: 'Cancellation on job J-18872',
    source: 'HouseCue jobs, Nov 3',
    part: 3,
    effect: 3,
    evidence: 'Vendor’s evidence: the homeowner cancelled the visit, not the pro (message thread attached).',
    files: 1,
    filed: 'Nov 17',
    demoReason: 'Homeowner cancelled in messages on Nov 2; the job was logged against the pro by mistake',
  },
  {
    id: 'mesquite-electric',
    vendor: 'Mesquite Electric',
    metro: 'Phoenix',
    score: 86,
    input: 'Google rating 3.1 · listing G-88412',
    source: 'Google Places refresh, Nov 12',
    part: 0,
    effect: 5,
    evidence: 'Vendor’s evidence: the Google listing is Mesquite Electrical Supply, a parts store at another address.',
    files: 3,
    filed: 'Nov 18',
    demoReason: 'Listing G-88412 is a different business at a different address',
  },
];
export const disputeById = (id: string | null) => DISPUTES.find((d) => d.id === id);

/** The input's effect at today's weight for its part (the default weight gives Figma's points) */
export const effectNow = (d: DisputedInput, c: ScoringConfig) => Math.round((d.effect * c.weights[d.part]) / DEFAULT_SCORING.weights[d.part]);
/** The pro's score after a decision: a corrected input gives its points back */
export const scoreAfter = (d: DisputedInput, c: ScoringConfig, decision: 'correct' | 'reject') =>
  decision === 'correct' ? Math.min(100, d.score + effectNow(d, c)) : d.score;

export type Correction = { decision: 'correct' | 'reject'; reason: string; before: number; after: number; tierBefore: string; tierAfter: string };

/* ---------------- Metros and coverage (AD12) ---------------- */

export type MetroId = 'tucson' | 'phoenix' | 'dallas' | 'houston' | 'atlanta' | 'tampa';
export type Booking = 'on' | 'gated' | 'target';
export type TradeCount = { trade: string; vendors: number };

export type MetroRow = {
  id: MetroId;
  name: string;
  /** Booking at launch: on (Phoenix), gated until beta exit (Tucson), off (expansion targets) */
  booking: Booking;
  /** Homeowners on the waitlist (expansion targets) */
  waitlist: number;
  /** Live pros by main trade (they add up to the Vendors column) */
  trades: TradeCount[];
};

/** Five pros per trade give a homeowner five quotes; fewer falls back to out-of-network pros */
export const QUOTES_NEEDED = 5;

export const METRO_ROWS: MetroRow[] = [
  {
    id: 'tucson',
    name: 'Tucson',
    booking: 'gated',
    waitlist: 0,
    trades: [
      { trade: 'Plumbing', vendors: 22 },
      { trade: 'HVAC', vendors: 31 },
      { trade: 'Electrical', vendors: 3 },
      { trade: 'Roofing', vendors: 4 },
      { trade: 'Handyman', vendors: 41 },
      { trade: 'Landscaping', vendors: 26 },
      { trade: 'Pest control', vendors: 14 },
      { trade: 'Painting', vendors: 12 },
      { trade: 'Drain cleaning', vendors: 11 },
      { trade: 'Appliance repair', vendors: 9 },
      { trade: 'Garage doors', vendors: 7 },
      { trade: 'Pool and spa', vendors: 4 },
    ],
  },
  {
    id: 'phoenix',
    name: 'Phoenix',
    booking: 'on',
    waitlist: 0,
    trades: [
      { trade: 'Plumbing', vendors: 58 },
      { trade: 'HVAC', vendors: 74 },
      { trade: 'Electrical', vendors: 41 },
      { trade: 'Roofing', vendors: 23 },
      { trade: 'Handyman', vendors: 86 },
      { trade: 'Landscaping', vendors: 39 },
      { trade: 'Pool and spa', vendors: 37 },
      { trade: 'Pest control', vendors: 18 },
      { trade: 'Appliance repair', vendors: 16 },
      { trade: 'Drain cleaning', vendors: 12 },
      { trade: 'Painting', vendors: 5 },
      { trade: 'Garage doors', vendors: 3 },
    ],
  },
  { id: 'dallas', name: 'Dallas', booking: 'target', waitlist: 1240, trades: [] },
  { id: 'houston', name: 'Houston', booking: 'target', waitlist: 860, trades: [] },
  { id: 'atlanta', name: 'Atlanta', booking: 'target', waitlist: 610, trades: [] },
  { id: 'tampa', name: 'Tampa', booking: 'target', waitlist: 420, trades: [] },
];
export const metroRow = (id: string | null) => METRO_ROWS.find((m) => m.id === id);
export const vendorCount = (m: MetroRow) => m.trades.reduce((n, t) => n + t.vendors, 0);
export const thinTrades = (m: MetroRow) => m.trades.filter((t) => t.vendors < QUOTES_NEEDED);

export type BookingChange = { metro: MetroId; on: boolean; reason: string; when: string };

/* ---------------- The store ---------------- */

type ScoringState = {
  /** The saved scoring config (null: the launch config) */
  config: ScoringConfig | null;
  configChanges: { when: string; change: string; reason: string; phoenix: number; tucson: number }[];
  corrections: Record<string, Correction>;
  /** Booking switched on AD12, per metro */
  booking: Partial<Record<MetroId, boolean>>;
  bookingChanges: BookingChange[];
};
const KEY = 'hc-admin-scoring';
const signal = createSignal();
const empty: ScoringState = { config: null, configChanges: [], corrections: {}, booking: {}, bookingChanges: [] };
const read = (): ScoringState => ({ ...empty, ...loadJson<Partial<ScoringState>>('session', KEY, {}) });
function update(change: (s: ScoringState) => ScoringState) {
  saveJson('session', KEY, change(read()));
  signal.emit();
}

/** The scoring and coverage settings, re-rendering when they change */
export function useScoringState() {
  signal.useChanges();
  const s = read();
  return { ...s, config: s.config ?? DEFAULT_SCORING };
}

const toScoring = (from: string) => ({ label: 'Open Scoring and tier configuration', to: adminPath('AD25', `?from=${from}`) });

/** Save a new scoring config (AD25) and log it */
export function saveScoring(from: ScoringConfig, to: ScoringConfig, reason: string) {
  const change = describeChange(from, to);
  const phoenix = tierMoves('phoenix', from, to).total;
  const tucson = tierMoves('tucson', from, to).total;
  update((s) => ({ ...s, config: to, configChanges: [...s.configChanges, { when: 'Nov 18', change, reason, phoenix, tucson }] }));
  logAuditEntry({
    action: 'Scoring config changed',
    object: 'Vendor scoring and tiers',
    reason,
    kinds: [],
    details: [
      ['Change', change],
      ['Weights', PARTS.map((p, i) => `${p.name} ${to.weights[i]}`).join(' · ')],
      ['Tier lines', `Preferred ${to.lines[0]} · Approved ${to.lines[1]} · Probationary ${to.lines[2]}`],
      ['Tier changes', `Phoenix ${phoenix} · Tucson ${tucson}`],
    ],
    links: [toScoring('system-audit')],
  });
}

/** Save a decision on a disputed input (AD36) and log it */
export function saveCorrection(d: DisputedInput, c: Correction) {
  update((s) => ({ ...s, corrections: { ...s.corrections, [d.id]: c } }));
  logAuditEntry({
    action: c.decision === 'correct' ? 'Score input corrected' : 'Score input dispute rejected',
    object: `${d.vendor} · ${d.input}`,
    reason: c.reason,
    kinds: ['overrides'],
    details: [
      ['Vendor', `${d.vendor} · ${d.metro}`],
      ['Input', `${d.input} (${PARTS[d.part].name})`],
      ['Score', c.before === c.after ? `${c.before} (no change)` : `${c.before} → ${c.after}`],
      ['Tier', c.tierBefore === c.tierAfter ? `${c.tierAfter} (no change)` : `${c.tierBefore} → ${c.tierAfter}`],
    ],
    links: [{ label: 'Open Score input correction', to: adminPath('AD36', `?vendor=${d.id}&from=system-audit`) }],
  });
}

/** Open a decided dispute again (the audit entry stays) */
export const reopenCorrection = (id: string) =>
  update((s) => {
    const corrections = { ...s.corrections };
    delete corrections[id];
    return { ...s, corrections };
  });

/** Booking in a metro now */
export const bookingOn = (s: Pick<ScoringState, 'booking'>, m: MetroRow) => s.booking[m.id] ?? m.booking === 'on';

/** Turn booking on or off in a metro (AD12) and log it */
export function setBooking(m: MetroRow, on: boolean, reason: string) {
  update((s) => ({ ...s, booking: { ...s.booking, [m.id]: on }, bookingChanges: [...s.bookingChanges, { metro: m.id, on, reason, when: 'Nov 18' }] }));
  logAuditEntry({
    action: on ? 'Booking turned on' : 'Booking turned off',
    object: `${m.name} metro`,
    reason,
    kinds: [],
    details: [
      ['Metro', m.name],
      ['Vendors', String(vendorCount(m))],
      ['Trades under 5', String(thinTrades(m).length)],
      ...(on && m.waitlist ? ([['Waitlist told', m.waitlist.toLocaleString('en-US')]] as [string, string][]) : []),
    ],
    links: [{ label: 'Open Metro and coverage manager', to: adminPath('AD12', `?metro=${m.id}&from=system-audit`) }],
  });
}
