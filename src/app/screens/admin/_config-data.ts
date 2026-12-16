import { createSignal, loadJson, saveJson } from '../../prototype/store';

/**
 * Admin config shared by AD22 Feature flags and app config and AD38 Customer score parameters (and the Customer score
 * card on AD11): the per-metro feature flags, including customer_score_visible, and the customer score formula.
 * Session storage, so changes survive moving between admin pages but start fresh in a new tab.
 */

export type Metro = 'phoenix' | 'tucson' | 'dallas';
export const METROS: { id: Metro; name: string }[] = [
  { id: 'phoenix', name: 'Phoenix' },
  { id: 'tucson', name: 'Tucson' },
  { id: 'dallas', name: 'Dallas' },
];
export const metroName = (m: Metro) => METROS.find((x) => x.id === m)!.name;

export type FlagId = 'service-plans' | 'rebate-finder' | 'permit-tracking' | 'neighborhood-deals' | 'customer-score';

export type Flag = {
  id: FlagId;
  name: string;
  /** The flag's key in code, shown under the name when the screen names it */
  key?: string;
  /** Value at launch, per metro */
  launch: Record<Metro, boolean>;
  /** What the homeowner or vendor sees when it's on */
  where: string;
};

export const FLAGS: Flag[] = [
  { id: 'service-plans', name: 'Service plans', launch: { phoenix: true, tucson: true, dallas: false }, where: 'Homeowners see Service plans on the Plan tab' },
  { id: 'rebate-finder', name: 'Rebate finder', launch: { phoenix: true, tucson: true, dallas: false }, where: 'Homeowners see rebates on system and quote pages' },
  { id: 'permit-tracking', name: 'Permit tracking', launch: { phoenix: true, tucson: false, dallas: false }, where: 'Homeowners see C77 from the Home tab' },
  { id: 'neighborhood-deals', name: 'Neighborhood deals (Wave 3)', launch: { phoenix: false, tucson: false, dallas: false }, where: 'Homeowners see neighborhood deals on the Home tab' },
  {
    id: 'customer-score',
    name: 'Customer score visible to vendors',
    key: 'customer_score_visible',
    launch: { phoenix: false, tucson: false, dallas: false },
    where: 'Vendors see one overall rating for the homeowner on requests',
  },
];
export const flagById = (id: FlagId) => FLAGS.find((f) => f.id === id)!;

export type FlagChange = { flag: FlagId; metro: Metro; on: boolean; reason: string; when: string };

/* ---------------- Customer score formula (AD38) ---------------- */

export type ScoreParamId = 'weights' | 'lookback' | 'penalties' | 'window';
export type ScoreParams = Record<ScoreParamId, string> & { coldStart: number };

export const SCORE_V1: ScoreParams = {
  weights: 'Rated average 70% · reliability 30% · access, communication, payment equal',
  lookback: 'Ratings 24 months · events 12 months',
  penalties: 'Late cancel −10 · no-show −20 · late payment −10 (failed charge unfixed 3 days, or owed unpaid 7 days)',
  window: '14 days after sign-off',
  coldStart: 3,
};

export type ScoreHistoryRow = { when: string; change: string; by: string; reason: string };

/** Figma's audit rows (oldest first) */
export const SCORE_HISTORY: ScoreHistoryRow[] = [
  { when: 'Mar 15', change: 'Formula v1 live (70/30, threshold 3)', by: 'R. Admin', reason: 'Launch [P]' },
  { when: 'Mar 22', change: 'Input voided: no-show on job J-4418 (vendor cancelled)', by: 'M. Ortiz', reason: 'SW25 escalation #T-2291' },
  { when: 'Mar 22', change: 'Recompute: homeowner H-1093, 61 → 74', by: 'System', reason: 'After correction' },
  { when: 'Mar 28', change: 'Rating removed on AD14 → recompute', by: 'System', reason: 'Retaliation case SW24' },
];

/** A saved formula version: waiting for the second super-admin, then scheduled for its effective date */
export type ScoreVersion = {
  version: number;
  params: ScoreParams;
  reason: string;
  stage: 'pending' | 'scheduled';
  effective: string;
  /** The version it replaces, restored if this one is withdrawn */
  prev?: ScoreVersion | null;
};

/* ---------------- The store ---------------- */

export type ConfigState = {
  /** Flag values changed on AD22, per flag and metro */
  flags: Partial<Record<FlagId, Partial<Record<Metro, boolean>>>>;
  flagChanges: FlagChange[];
  /** The newest saved formula version (v2 …), if any */
  score: ScoreVersion | null;
  /** Rows added to the score history on AD38 (corrections, saves, approvals), oldest first */
  scoreHistory: ScoreHistoryRow[];
};

const KEY = 'hc-admin-config';
const signal = createSignal();
const read = (): ConfigState => ({ flags: {}, flagChanges: [], score: null, scoreHistory: [], ...loadJson<Partial<ConfigState>>('session', KEY, {}) });

export function updateConfig(change: (s: ConfigState) => ConfigState) {
  saveJson('session', KEY, change(read()));
  signal.emit();
}

/** The admin config, re-rendering when it changes */
export function useConfigState() {
  signal.useChanges();
  return read();
}

/** A flag's current value in a metro */
export const flagOn = (s: ConfigState, id: FlagId, m: Metro) => s.flags[id]?.[m] ?? flagById(id).launch[m];

/** Save a flag change with its reason */
export function setFlag(id: FlagId, m: Metro, on: boolean, reason: string, when: string) {
  updateConfig((s) => ({
    ...s,
    flags: { ...s.flags, [id]: { ...s.flags[id], [m]: on } },
    flagChanges: [...s.flagChanges, { flag: id, metro: m, on, reason, when }],
  }));
}

/** The metros where vendors see the customer score */
export const scoreVisibleIn = (s: ConfigState) => METROS.filter((m) => flagOn(s, 'customer-score', m.id));

/** "Off in every metro" / "On in Phoenix" / "On in Phoenix and Tucson" */
export function scoreVisibilityLabel(s: ConfigState) {
  const on = scoreVisibleIn(s).map((m) => m.name);
  if (!on.length) return 'Off in every metro';
  if (on.length === METROS.length) return 'On in every metro';
  return `On in ${on.join(' and ')}`;
}
