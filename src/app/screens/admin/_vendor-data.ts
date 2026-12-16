import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { createSignal, loadJson, saveJson } from '../../prototype/store';

/**
 * Placeholder data for the admin console's vetting pages: AD04 Vendor verification queue, AD05 Vendor compliance detail
 * and AD06 Background check tracker. One set of pros (invented businesses, Phoenix and Tucson) so the three agree.
 * Figma's rows, with these review changes:
 * - Figma's placeholder rows ("Vendor · Phoenix", "Vendor · Tucson") get invented business names. The queue's
 *   "Vendor · Phoenix" (score 64, background passed Oct 2) is Saguaro Sun HVAC; its "Vendor · Tucson" (claim
 *   unverified) is Old Pueblo Handyman. The tracker's adverse "Vendor · Tucson" is Copper State Rooter, the pro the
 *   "Vendor rejected (Unqualified)" frame names; its "Payment failed" row is Camelback Pool & Spa. Both also wait in
 *   the queue, so a reject there has someone to reject.
 * - Mesquite Electric is a live pro (not in the queue) whose yearly background re-check is due Dec 8, so the
 *   tracker's "Re-checks due in 30 days" tile counts a row.
 * - The decisions made on a visit (approve, reject with a reason, request documents, verify a renewal) are kept for the
 *   session, so the queue shows them after AD05 and AD06.
 */

/** The prototype's today: Figma's dates put it mid-November (GL "expires in 13 days" on Dec 1) */
export const TODAY = '2026-11-18';

export type Pill = { label: string; tone: StatusTone };
export type BgStatus = 'Pending' | 'Passed' | 'Adverse' | 'Payment failed';
export const BG_TONE: Record<BgStatus, StatusTone> = { Pending: 'warning', Passed: 'success', Adverse: 'danger', 'Payment failed': 'danger' };

export type ComplianceDoc = { doc: string; number: string; expires: string; source: string; status: Pill };

export type Vendor = {
  id: string;
  name: string;
  metro: 'Phoenix' | 'Tucson';
  trades: string;
  area: string;
  /** In the verification queue (AD04); live pros are only on AD05 and AD06 */
  queued: boolean;
  /** Queue columns */
  claimed: string;
  license: Pill;
  insurance: Pill;
  background: Pill;
  score: number | null;
  tier: 'Approved' | 'Provisional' | 'Preferred';
  waiting: string;
  /** The decision card's lines (Figma AD04 side card) */
  licenseLine: string;
  insuranceLine: string;
  backgroundLine: string;
  /** AD05: every license, policy and check */
  docs: ComplianceDoc[];
  /** AD05: an uploaded renewal waiting to be verified; `doc` is the docs row it renews */
  renewal?: { document: string; newExpiry: string; doc: string };
  history: { title: string; meta: string }[];
  /** AD06 */
  check: { status: BgStatus; started: string; startedOn?: string; nextRecheck: string; recheckOn?: string; fee: string; flag?: string };
};

export const VENDORS: Vendor[] = [
  {
    id: 'copperwick',
    name: 'Copperwick Pipe Co.',
    metro: 'Tucson',
    trades: 'Plumbing, water heaters',
    area: 'Tucson, Oro Valley, Marana',
    queued: true,
    claimed: 'HCV match',
    license: { label: 'Manual', tone: 'warning' },
    insurance: { label: 'Expiring', tone: 'warning' },
    background: { label: 'Pending', tone: 'warning' },
    score: 78,
    tier: 'Approved',
    waiting: '6 h',
    licenseLine: 'ROC 312845 · CR-37 · AZ registry can’t be fetched',
    insuranceLine: 'GL $1M/$2M · expires Dec 1',
    backgroundLine: 'Pending (quote-only if approved)',
    docs: [
      { doc: 'Plumbing license (CR-37)', number: 'ROC 312845', expires: 'Aug 31, 2027', source: 'Upload · manual check', status: { label: 'Verified', tone: 'success' } },
      { doc: 'General liability', number: 'GL-00-4471', expires: 'Dec 1, 2026', source: 'Upload', status: { label: 'Expires in 13 days', tone: 'warning' } },
      { doc: 'Workers’ compensation', number: '—', expires: '—', source: 'Owner-operator', status: { label: 'Not required', tone: 'neutral' } },
      { doc: 'Background check', number: 'Provider', expires: 'Re-check Nov 2027', source: 'Provider', status: { label: 'Pending', tone: 'warning' } },
    ],
    renewal: { document: 'General liability renewal (PDF)', newExpiry: 'Dec 1, 2027', doc: 'General liability' },
    history: [
      { title: 'Nov 15 · reminder sent', meta: '30 days before expiry' },
      { title: 'Jun 2 · license verified by hand', meta: 'AZ ROC can’t be fetched' },
    ],
    check: { status: 'Pending', started: 'Nov 14', startedOn: '2026-11-14', nextRecheck: '—', fee: 'Paid · provider cost' },
  },
  {
    id: 'saguaro-sun',
    name: 'Saguaro Sun HVAC',
    metro: 'Phoenix',
    trades: 'HVAC',
    area: 'Phoenix, Glendale, Peoria',
    queued: true,
    claimed: 'New',
    license: { label: 'Verified', tone: 'success' },
    insurance: { label: 'OK', tone: 'success' },
    background: { label: 'Passed', tone: 'success' },
    score: 64,
    tier: 'Provisional',
    waiting: '1 d',
    licenseLine: 'ROC 329104 · CR-39 · AZ registry match',
    insuranceLine: 'GL $1M/$2M · expires Jul 9, 2027',
    backgroundLine: 'Passed Oct 2',
    docs: [
      { doc: 'HVAC license (CR-39)', number: 'ROC 329104', expires: 'Mar 31, 2028', source: 'AZ ROC registry', status: { label: 'Verified', tone: 'success' } },
      { doc: 'General liability', number: 'GL-21-8830', expires: 'Jul 9, 2027', source: 'Upload', status: { label: 'Verified', tone: 'success' } },
      { doc: 'Workers’ compensation', number: 'WC-55-1029', expires: 'Jul 9, 2027', source: 'Upload', status: { label: 'Verified', tone: 'success' } },
      { doc: 'Background check', number: 'Provider', expires: 'Re-check Oct 2027', source: 'Provider', status: { label: 'Passed', tone: 'success' } },
    ],
    history: [
      { title: 'Nov 17 · sign-up finished', meta: 'Route B: Provisional in HVAC' },
      { title: 'Oct 2 · background check passed', meta: 'Provider result, no flags' },
    ],
    check: { status: 'Passed', started: 'Oct 2', startedOn: '2026-10-02', nextRecheck: 'Oct 2027', recheckOn: '2027-10-02', fee: 'Paid' },
  },
  {
    id: 'old-pueblo',
    name: 'Old Pueblo Handyman',
    metro: 'Tucson',
    trades: 'Handyman',
    area: 'Tucson, South Tucson',
    queued: true,
    claimed: 'Claim unverified',
    license: { label: 'Verified', tone: 'success' },
    insurance: { label: 'OK', tone: 'success' },
    background: { label: 'Passed', tone: 'success' },
    score: null,
    tier: 'Provisional',
    waiting: '2 d',
    licenseLine: 'ROC 340772 · CR-65 · AZ registry match',
    insuranceLine: 'GL $1M/$2M · expires Apr 30, 2027',
    backgroundLine: 'Passed Nov 6',
    docs: [
      { doc: 'Handyman license (CR-65)', number: 'ROC 340772', expires: 'May 31, 2028', source: 'AZ ROC registry', status: { label: 'Verified', tone: 'success' } },
      { doc: 'General liability', number: 'GL-08-2216', expires: 'Apr 30, 2027', source: 'Upload', status: { label: 'Verified', tone: 'success' } },
      { doc: 'Workers’ compensation', number: '—', expires: '—', source: 'Owner-operator', status: { label: 'Not required', tone: 'neutral' } },
      { doc: 'Background check', number: 'Provider', expires: 'Re-check Nov 2027', source: 'Provider', status: { label: 'Passed', tone: 'success' } },
    ],
    history: [
      { title: 'Nov 16 · claimed an existing listing', meta: 'Claim not verified yet' },
      { title: 'Nov 6 · background check passed', meta: 'Provider result, no flags' },
    ],
    check: { status: 'Passed', started: 'Nov 6', startedOn: '2026-11-06', nextRecheck: 'Nov 2027', recheckOn: '2027-11-06', fee: 'Paid' },
  },
  {
    id: 'copper-state',
    name: 'Copper State Rooter',
    metro: 'Tucson',
    trades: 'Drain cleaning',
    area: 'Tucson, Marana',
    queued: true,
    claimed: 'New',
    license: { label: 'Verified', tone: 'success' },
    insurance: { label: 'OK', tone: 'success' },
    background: { label: 'Adverse', tone: 'danger' },
    score: null,
    tier: 'Approved',
    waiting: '3 d',
    licenseLine: 'ROC 318650 · CR-37 · AZ registry match',
    insuranceLine: 'GL $1M/$2M · expires Feb 28, 2027',
    backgroundLine: 'Adverse · FCRA steps complete',
    docs: [
      { doc: 'Plumbing license (CR-37)', number: 'ROC 318650', expires: 'Jan 31, 2028', source: 'AZ ROC registry', status: { label: 'Verified', tone: 'success' } },
      { doc: 'General liability', number: 'GL-14-5092', expires: 'Feb 28, 2027', source: 'Upload', status: { label: 'Verified', tone: 'success' } },
      { doc: 'Workers’ compensation', number: 'WC-31-7741', expires: 'Feb 28, 2027', source: 'Upload', status: { label: 'Verified', tone: 'success' } },
      { doc: 'Background check', number: 'Provider', expires: '—', source: 'Provider', status: { label: 'Adverse', tone: 'danger' } },
    ],
    history: [
      { title: 'Nov 12 · FCRA steps complete', meta: 'Pre-adverse notice sent, waiting period over' },
      { title: 'Oct 28 · background check adverse', meta: 'Sent to trust and safety and admin' },
    ],
    check: { status: 'Adverse', started: 'Oct 28', startedOn: '2026-10-28', nextRecheck: '—', fee: 'Paid', flag: 'FCRA steps' },
  },
  {
    id: 'camelback-pool',
    name: 'Camelback Pool & Spa',
    metro: 'Phoenix',
    trades: 'Pool and spa repair',
    area: 'Phoenix, Scottsdale, Paradise Valley',
    queued: true,
    claimed: 'New',
    license: { label: 'Verified', tone: 'success' },
    insurance: { label: 'OK', tone: 'success' },
    background: { label: 'Not started', tone: 'neutral' },
    score: null,
    tier: 'Provisional',
    waiting: '4 d',
    licenseLine: 'ROC 335218 · CR-6 · AZ registry match',
    insuranceLine: 'GL $1M/$2M · expires Sep 15, 2027',
    backgroundLine: 'Not started · check fee payment failed',
    docs: [
      { doc: 'Pool license (CR-6)', number: 'ROC 335218', expires: 'Jun 30, 2028', source: 'AZ ROC registry', status: { label: 'Verified', tone: 'success' } },
      { doc: 'General liability', number: 'GL-30-6614', expires: 'Sep 15, 2027', source: 'Upload', status: { label: 'Verified', tone: 'success' } },
      { doc: 'Workers’ compensation', number: '—', expires: '—', source: 'Owner-operator', status: { label: 'Not required', tone: 'neutral' } },
      { doc: 'Background check', number: 'Provider', expires: '—', source: 'Provider', status: { label: 'Payment failed', tone: 'danger' } },
    ],
    history: [
      { title: 'Nov 14 · check fee payment failed', meta: 'Card declined; the vendor was asked to update it' },
      { title: 'Nov 14 · sign-up finished', meta: 'Route B: Provisional in pool (Approved vendor declined)' },
    ],
    check: { status: 'Payment failed', started: '—', nextRecheck: '—', fee: 'Not started' },
  },
  {
    id: 'mesquite-electric',
    name: 'Mesquite Electric',
    metro: 'Phoenix',
    trades: 'Electrical',
    area: 'Phoenix, Tempe, Mesa',
    queued: false,
    claimed: 'HCV match',
    license: { label: 'Verified', tone: 'success' },
    insurance: { label: 'OK', tone: 'success' },
    background: { label: 'Passed', tone: 'success' },
    score: 86,
    tier: 'Preferred',
    waiting: '—',
    licenseLine: 'ROC 301447 · CR-11 · AZ registry match',
    insuranceLine: 'GL $1M/$2M · expires Aug 1, 2027',
    backgroundLine: 'Passed Dec 8, 2025 · re-check due Dec 8',
    docs: [
      { doc: 'Electrical license (CR-11)', number: 'ROC 301447', expires: 'Oct 31, 2027', source: 'AZ ROC registry', status: { label: 'Verified', tone: 'success' } },
      { doc: 'General liability', number: 'GL-02-3358', expires: 'Aug 1, 2027', source: 'Upload', status: { label: 'Verified', tone: 'success' } },
      { doc: 'Workers’ compensation', number: 'WC-12-0947', expires: 'Aug 1, 2027', source: 'Upload', status: { label: 'Verified', tone: 'success' } },
      { doc: 'Background check', number: 'Provider', expires: 'Re-check Dec 8, 2026', source: 'Provider', status: { label: 'Re-check due', tone: 'warning' } },
    ],
    history: [
      { title: 'Nov 8 · re-check reminder sent', meta: '30 days before the yearly re-check' },
      { title: 'Dec 8, 2025 · background check passed', meta: 'Provider result, no flags' },
    ],
    check: { status: 'Passed', started: 'Dec 8, 2025', startedOn: '2025-12-08', nextRecheck: 'Dec 8, 2026', recheckOn: '2026-12-08', fee: 'Paid' },
  },
];

export const vendorById = (id: string | null) => VENDORS.find((v) => v.id === id);
/** The pro AD05 shows: ?vendor=, else the first one in the queue */
export const vendorOrFirst = (id: string | null) => vendorById(id) ?? VENDORS.find((v) => v.queued) ?? VENDORS[0];

/** Days from the prototype's today to an ISO date (negative = in the past) */
export function daysFromToday(iso: string) {
  return Math.round((Date.parse(iso) - Date.parse(TODAY)) / 86_400_000);
}

/* ---------------- What the admin decided on this visit (session only) ---------------- */

export type RejectReason = 'unqualified' | 'documents' | 'scope';
export const REJECT_REASONS: Record<RejectReason, { label: string; hint: string }> = {
  unqualified: { label: 'Unqualified', hint: 'Failed qualification: an adverse background check or license history' },
  documents: { label: 'Documents don’t check out', hint: 'License or insurance doesn’t match the registry or the policy' },
  scope: { label: 'Outside the beta', hint: 'Trade or service area not in the beta admission filter' },
};
/** When a rejected pro may ask to be checked again */
export const RECHECK_AFTER = 'May 9, 2027';

export type Decision =
  | { kind: 'approved' }
  | { kind: 'rejected'; reason: RejectReason }
  | { kind: 'documents' };

type VendorState = {
  decisions: Record<string, Decision>;
  /** Uploaded renewals verified or rejected on AD05 */
  renewals: Record<string, 'verified' | 'rejected'>;
};
const KEY = 'hc-admin-vendors';
const signal = createSignal();
const empty: VendorState = { decisions: {}, renewals: {} };
const read = (): VendorState => ({ ...empty, ...loadJson<Partial<VendorState>>('session', KEY, {}) });
function update(change: (s: VendorState) => VendorState) {
  saveJson('session', KEY, change(read()));
  signal.emit();
}

export function useVendorState() {
  signal.useChanges();
  return read();
}
export const decideVendor = (id: string, d: Decision) => update((s) => ({ ...s, decisions: { ...s.decisions, [id]: d } }));
export const decideRenewal = (id: string, r: 'verified' | 'rejected') => update((s) => ({ ...s, renewals: { ...s.renewals, [id]: r } }));

/** A pro's queue status after this visit's decisions */
export function decisionPill(d: Decision | undefined, v: Vendor): Pill | null {
  if (!d) return null;
  if (d.kind === 'approved') return { label: `Live · ${v.tier}`, tone: 'success' };
  if (d.kind === 'rejected') return { label: `Rejected · ${REJECT_REASONS[d.reason].label}`, tone: 'danger' };
  return { label: 'Documents requested', tone: 'info' };
}

/** A pro's documents after this visit: a verified renewal moves the policy's expiry and status */
export function docsAfter(v: Vendor, renewal: 'verified' | 'rejected' | undefined): ComplianceDoc[] {
  if (!v.renewal || renewal !== 'verified') return v.docs;
  const r = v.renewal;
  return v.docs.map((d) => (d.doc === r.doc ? { ...d, expires: r.newExpiry, status: { label: 'Verified', tone: 'success' } } : d));
}
