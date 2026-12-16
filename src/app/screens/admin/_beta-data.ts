import { createSignal, loadJson, saveJson } from '../../prototype/store';

/**
 * Placeholder data for the admin console's "Agent skills and beta oversight (Nov 17)" pages (Figma section 486:74849,
 * AW37 and AW38): AD42 Agent skills registry (the agent's skills, their per-plan switches and the per-skill halt) and
 * AD43 Beta and rater oversight (the Phoenix beta goals, verification mode, raters and enrolled households). Figma's
 * rows; what the admin changes is kept for the session (session storage), so it survives moving between pages.
 */

// ---------------------------------------------------------------------------------------------------------------
// AD42 Agent skills registry
// ---------------------------------------------------------------------------------------------------------------

/** The homeowner-app plans (columns of the skills table) */
export const HOME_PLANS = ['Free', 'Member', 'Landlord'] as const;
/** The vendor-app plans (columns of the vendor skill table) */
export const VENDOR_PLANS = ['Free', 'Pro'] as const;

export type Skill = {
  id: string;
  name: string;
  line: string;
  /** Which app the skill works in: the homeowner app (Free, Member, Landlord) or the vendor app (Free, Pro) */
  app: 'home' | 'vendor';
  /** Status while it runs, as drawn: Live, or Shadow mode (recorded, a person checks) */
  shadow?: boolean;
  /** Halted when the page first opens (Figma: the vendor skills are "Halted · vendor app") */
  halted?: { reason: string; at: string };
};

/** One HouseCue agent, nine skills (Figma's eight rows in the homeowner table and the vendor app row) */
export const SKILLS: Skill[] = [
  { id: 'communicate', name: 'Communicate', line: 'Messages vendors, homeowners, tenants · send routine', app: 'home' },
  { id: 'schedule', name: 'Schedule', line: 'Finds times, books with a tap · free/busy only', app: 'home' },
  { id: 'documents', name: 'Documents', line: 'Auto-files confident matches · queue the rest', app: 'home' },
  { id: 'diagnose', name: 'Diagnose', line: 'Confidence + ranked causes · draft only', app: 'home' },
  { id: 'coach', name: 'Coach', line: 'Text/photo free · live video 3 credits/min', app: 'home' },
  { id: 'verify', name: 'Verify', line: 'Proof photos vs spec · never releases payment', app: 'home', shadow: true },
  { id: 'transact', name: 'Transact', line: 'Books, pays, cancels with a tap', app: 'home' },
  { id: 'remember', name: 'Remember', line: 'Memory page · inferences wait for confirmation', app: 'home' },
  {
    id: 'vendor',
    name: 'Vendor skills',
    line: 'Draft quote · photos needed · home summary',
    app: 'vendor',
    halted: { reason: 'Draft quotes quoting the wrong trade minimum after the Nov 16 update', at: 'Nov 17, 16:40' },
  },
];

type SkillsState = {
  /** Plan switches turned off: "<skill>:<plan>" */
  off: string[];
  /** Halts now in force (the vendor skills start halted), by skill id */
  halts: Record<string, { reason: string; at: string }>;
};

const SKILLS_KEY = 'hc-admin-skills';
const skillsSignal = createSignal();
const skillsStart: SkillsState = {
  off: [],
  halts: Object.fromEntries(SKILLS.filter((s) => s.halted).map((s) => [s.id, s.halted!])),
};
const readSkills = (): SkillsState => ({ ...skillsStart, ...loadJson<Partial<SkillsState>>('session', SKILLS_KEY, {}) });
function updateSkills(change: (s: SkillsState) => SkillsState) {
  saveJson('session', SKILLS_KEY, change(readSkills()));
  skillsSignal.emit();
}

/** "Today 9:41" */
const nowLabel = () => {
  const d = new Date();
  return `Today ${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** The skills as they stand now: which plans each is on for, whether it's halted, and its status pill */
export function useSkills() {
  skillsSignal.useChanges();
  const s = readSkills();
  return SKILLS.map((k) => {
    const plans = (k.app === 'home' ? HOME_PLANS : VENDOR_PLANS) as readonly string[];
    const on = Object.fromEntries(plans.map((p) => [p, !s.off.includes(`${k.id}:${p}`)])) as Record<string, boolean>;
    const halt = s.halts[k.id] ?? null;
    const anyOn = plans.some((p) => on[p]);
    const status = halt
      ? { label: k.app === 'vendor' ? 'Halted · vendor app' : 'Halted · everywhere', tone: 'danger' as const }
      : !anyOn
        ? { label: 'Off · every plan', tone: 'neutral' as const }
        : k.shadow
          ? { label: 'Shadow mode', tone: 'warning' as const }
          : { label: 'Live', tone: 'success' as const };
    return { ...k, plans, on, halt, status };
  });
}
export type SkillNow = ReturnType<typeof useSkills>[number];

/** Turn a skill on or off for one plan (not while it's halted) */
export const setPlanSwitch = (skill: string, plan: string, on: boolean) =>
  updateSkills((s) => {
    const key = `${skill}:${plan}`;
    return { ...s, off: on ? s.off.filter((k) => k !== key) : [...new Set([...s.off, key])] };
  });
/** Halt one skill everywhere (the kill switch's "One skill" scope) */
export const haltSkill = (skill: string, reason: string) =>
  updateSkills((s) => ({ ...s, halts: { ...s.halts, [skill]: { reason, at: nowLabel() } } }));
/** Release a halted skill: its plan switches work again */
export const releaseSkill = (skill: string) =>
  updateSkills((s) => {
    const halts = { ...s.halts };
    delete halts[skill];
    return { ...s, halts };
  });

// ---------------------------------------------------------------------------------------------------------------
// AD43 Beta and rater oversight
// ---------------------------------------------------------------------------------------------------------------

/**
 * The Phoenix beta's three exit goals and the enrolment tile, as drawn. AD01's "Phoenix beta goals" tile reads
 * "2 of 3 met · photos 92% · rater agreement 87% · disputes inconclusive (30-day lag)": the same numbers.
 */
export const BETA_GOALS: { label: string; value: string; meta: string; met: boolean | null }[] = [
  { label: 'Proof photos on jobs', value: '92%', meta: 'goal ≥ 90% · 312 jobs (min 300)', met: true },
  { label: 'Rater agreement with agent', value: '87%', meta: 'goal ≥ 85% · 164 cases (min 150)', met: true },
  { label: 'Released payments disputed', value: 'Inconclusive', meta: 'goal < 5% · 96 of 150 releases · 30-day lag', met: null },
];
/** Households enrolled before the ones listed (Figma's tile: 186 of ~200) */
export const ENROLLED_BASE = 186;

export type Rater = {
  id: string;
  name: string;
  /** Metro · trade, as drawn in brackets after the name */
  where: string;
  cases: number;
  /** Agreement with the check cases ("—" for staff) */
  agreement: string;
  paused?: boolean;
  /** Staff adjudicators can't be paused here */
  staff?: boolean;
};

/** Figma's raters; their cases add up to the 164 on the agreement tile */
export const RATERS: Rater[] = [
  { id: 'ironwood-air', name: 'Ironwood Air', where: 'Tucson · HVAC', cases: 41, agreement: '91%' },
  { id: 'basin', name: 'Basin Plumbing Co.', where: 'Tucson · plumbing', cases: 36, agreement: '88%' },
  { id: 'ridgeback', name: 'Ridgeback Handyman', where: 'Tucson · handyman', cases: 22, agreement: '78%', paused: true },
  { id: 'staff', name: 'Staff adjudicators (2)', where: 'HouseCue support', cases: 65, agreement: '—', staff: true },
];

/** The two households Figma lists as flagged */
export const HOUSEHOLDS: { address: string; line: string }[] = [
  { address: '2218 W Palm Ln, Phoenix', line: 'Enrolled Feb 8 · 3 jobs in beta' },
  { address: '915 E Example Rd, Phoenix', line: 'Enrolled Feb 9 · 1 job' },
];

export type VerificationMode = 'shadow' | 'manual';

type BetaState = {
  mode: VerificationMode;
  /** Raters whose pause the admin changed: id → paused */
  paused: Record<string, boolean>;
  /** Households the admin flagged this session (addresses) */
  flagged: string[];
};

const BETA_KEY = 'hc-admin-beta';
const betaSignal = createSignal();
const betaStart: BetaState = { mode: 'shadow', paused: {}, flagged: [] };
const readBeta = (): BetaState => ({ ...betaStart, ...loadJson<Partial<BetaState>>('session', BETA_KEY, {}) });
function updateBeta(change: (s: BetaState) => BetaState) {
  saveJson('session', BETA_KEY, change(readBeta()));
  betaSignal.emit();
}

/** The beta as it stands now: verification mode, raters (with their paused state) and the flagged households */
export function useBeta() {
  betaSignal.useChanges();
  const s = readBeta();
  const raters = RATERS.map((r) => ({ ...r, paused: s.paused[r.id] ?? !!r.paused }));
  const households = [...HOUSEHOLDS, ...s.flagged.map((address) => ({ address, line: 'Enrolled today · 0 jobs in beta' }))];
  return { mode: s.mode, raters, households, enrolled: ENROLLED_BASE + s.flagged.length, flaggedCount: s.flagged.length };
}
export type RaterNow = ReturnType<typeof useBeta>['raters'][number];

export const setVerificationMode = (mode: VerificationMode) => updateBeta((s) => ({ ...s, mode }));
export const setRaterPaused = (id: string, paused: boolean) => updateBeta((s) => ({ ...s, paused: { ...s.paused, [id]: paused } }));
export const flagHousehold = (address: string) => updateBeta((s) => ({ ...s, flagged: [...s.flagged, address] }));
