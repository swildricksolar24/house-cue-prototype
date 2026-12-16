import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { setAgentPaused } from '../../prototype/agentPaused';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { adminPath } from './_admin';
import { logAuditEntry } from './_audit-data';
import { SKILLS, haltSkill, releaseSkill } from './_beta-data';

/**
 * The homeowners' AI agent, for the admin console's AI agent pages: AD10 Agent action audit log (what it did and why)
 * and AD24 Agent kill switch (halt and release). The same world as the support console (support/_support-data.ts) and
 * AD02 / AD27 (_people-data.ts): A-5512 is the dryer vent cleaning the agent booked in the wrong slot for Goldie Wilson
 * (#48199, J-20948), A-5370 is the AI ruling on J-19004 that the homeowner appealed (AD09), A-5395 is Marty McFly's
 * water heater repair (J-20931, #48213).
 *
 * The kill switch survives navigation (session storage, key `hc-admin-kill-switch`) so any page can say the agent is
 * halted: read it with `useKillSwitch()`, or `killSwitchSummary(useKillSwitch())` for a one-line status and pill.
 */

/* ---------------- Kill switch (AD24) ---------------- */

export type HaltScope = 'global' | 'channel' | 'home' | 'vendor' | 'skill';
export type AgentChannel = 'voice' | 'text' | 'email' | 'booking';

export type Halt = {
  id: string;
  scope: HaltScope;
  /** Channel scope: which channel */
  channel?: AgentChannel;
  /** One home / One vendor / One skill: which one (an id from HALT_TARGETS) */
  target?: string;
  /** What is halted, e.g. "Voice calls · all homes" */
  label: string;
  /** When, e.g. "2:14 PM" */
  at: string;
  by: string;
  /** Queued agent actions in this scope that paused */
  paused: number;
  reason: string;
};

export type Release = { label: string; at: string; note: string; paused: number; channel?: AgentChannel };

export type KillSwitchState = {
  /** Active halts, newest first */
  halts: Halt[];
  /** The last release (the Released note), null when none on this visit */
  released: Release | null;
};

export const KILL_SWITCH_KEY = 'hc-admin-kill-switch';
const signal = createSignal();
const empty: KillSwitchState = { halts: [], released: null };
const read = (): KillSwitchState => ({ ...empty, ...loadJson<Partial<KillSwitchState>>('session', KILL_SWITCH_KEY, {}) });
function update(change: (s: KillSwitchState) => KillSwitchState) {
  saveJson('session', KILL_SWITCH_KEY, change(read()));
  signal.emit();
}

/** The kill switch's status; re-renders the caller when an admin halts or releases. `halted` is true while any halt is active. */
export function useKillSwitch() {
  signal.useChanges();
  const s = read();
  return { ...s, halted: s.halts.length > 0 };
}
export type KillSwitch = ReturnType<typeof useKillSwitch>;

/** Halt the agent in a scope (newest first). A Global halt also pauses the agent in the homeowner apps (the prototype's Agent paused switch). */
export function haltAgent(h: Omit<Halt, 'id'>) {
  update((s) => ({ halts: [{ ...h, id: `halt-${Date.now()}` }, ...s.halts], released: null }));
  if (h.scope === 'global') setAgentPaused(true);
  // A One skill halt is the same halt the Agent skills registry (AD42) shows on the skill's row
  if (h.scope === 'skill' && h.target) haltSkill(h.target, h.reason);
  logAuditEntry({
    action: 'Kill switch: halted',
    object: h.label,
    reason: h.reason,
    kinds: ['kill-switch'],
    details: [['Scope', h.label], ['Halted at', h.at], ['Queued actions paused', String(h.paused)]],
    links: [{ label: 'Open Agent kill switch', to: adminPath('AD24', '?from=system-audit') }],
  });
}

/** Release one halt with the release note; releasing the last Global halt turns the homeowner apps' Agent paused off */
export function releaseHalt(id: string, note: string, at: string) {
  const h = read().halts.find((x) => x.id === id);
  if (!h) return;
  update((s) => ({ halts: s.halts.filter((x) => x.id !== id), released: { label: h.label, at, note, paused: h.paused, channel: h.channel } }));
  if (h.scope === 'global' && !read().halts.some((x) => x.scope === 'global')) setAgentPaused(false);
  if (h.scope === 'skill' && h.target) releaseSkill(h.target);
  logAuditEntry({
    action: 'Kill switch: released',
    object: h.label,
    reason: note,
    kinds: ['kill-switch'],
    details: [['Scope', h.label], ['Halted at', h.at], ['Released at', at], ['Queued actions resumed', String(h.paused)]],
    links: [{ label: 'Open Agent kill switch', to: adminPath('AD24', '?from=system-audit') }],
  });
}

/** Back to normal with nothing released (the prototype's reset) */
export const resetKillSwitch = () => update(() => empty);

/** The two halts Figma's "Halted + Release" frame (233:13650) draws, for ?state=halted */
export const FIGMA_HALTS: Halt[] = [
  {
    id: 'halt-voice',
    scope: 'channel',
    channel: 'voice',
    label: 'Voice calls · all homes',
    at: '2:14 PM',
    by: 'Admin',
    paused: 37,
    reason: 'AI calls missing disclosure line',
  },
  {
    id: 'halt-desert-peak',
    scope: 'vendor',
    target: 'desert-peak',
    label: 'One vendor · Desert Peak Cooling',
    at: '11:02 AM',
    by: 'Admin',
    paused: 4,
    reason: 'complaint review',
  },
];
export const seedFigmaHalts = () => update(() => ({ halts: FIGMA_HALTS, released: null }));

/** The release Figma's "Released" frame (233:14028) follows, for ?state=released opened directly */
export const FIGMA_RELEASE: Release = {
  label: 'Voice calls · all homes',
  at: '3:05 PM',
  note: 'Disclosure line restored in v8; spot-checked 10 calls',
  paused: 37,
  channel: 'voice',
};
export const seedFigmaRelease = () => update(() => ({ halts: [], released: FIGMA_RELEASE }));

/** A one-line status for other pages (AD01's alerts, AD10's banner): text, pill and tone */
export function killSwitchSummary(k: Pick<KillSwitch, 'halts'>): { text: string; pill: string; tone: StatusTone } {
  const n = k.halts.length;
  if (!n) return { text: 'Agent kill switch: off', pill: 'Normal', tone: 'success' };
  return {
    text: n === 1 ? `Agent halted: ${k.halts[0].label}` : `Agent halted: ${n} active halts`,
    pill: 'Halted',
    tone: 'danger',
  };
}

export const CHANNELS: { id: AgentChannel; label: string; halt: string; noun: string }[] = [
  { id: 'voice', label: 'Voice', halt: 'voice calls', noun: 'Voice calls' },
  { id: 'text', label: 'Text', halt: 'texts', noun: 'Texts' },
  { id: 'email', label: 'Email', halt: 'emails', noun: 'Emails' },
  { id: 'booking', label: 'Booking', halt: 'bookings', noun: 'Bookings' },
];

/** Queued actions a One skill halt pauses, by AD42 skill id */
const SKILL_PAUSED: Record<string, number> = { communicate: 14, schedule: 9, documents: 5, diagnose: 6, coach: 3, verify: 12, transact: 18, remember: 2, vendor: 7 };

/** What One home / One vendor / One skill can halt; homes and vendors are the people in AD02 */
export const HALT_TARGETS: Record<'home' | 'vendor' | 'skill', { id: string; label: string; paused: number }[]> = {
  home: [
    { id: 'goldie-wilson', label: '4410 E Fort Lowell Rd, Tucson · Goldie Wilson', paused: 2 },
    { id: 'marty-mcfly', label: '2218 W Palm Ln, Phoenix · Marty McFly', paused: 3 },
    { id: 'jennifer-parker', label: '7215 N 12th St, Phoenix · Jennifer Parker', paused: 1 },
    { id: 'emmett-brown', label: '2950 N Swan Rd, Tucson · Emmett Brown', paused: 2 },
    { id: 'dolores-reyes', label: '3604 N 32nd St, Phoenix · Dolores Reyes', paused: 2 },
  ],
  vendor: [
    { id: 'desert-peak', label: 'Desert Peak Cooling · Phoenix', paused: 4 },
    { id: 'copperwick', label: 'Copperwick Pipe Co. · Tucson', paused: 3 },
    { id: 'old-pueblo', label: 'Old Pueblo Handyman · Tucson', paused: 2 },
    { id: 'zephyrline', label: 'Zephyrline HVAC · Tucson', paused: 2 },
  ],
  // The skills are the Agent skills registry's (AD42), so a halt here shows there and the other way round
  skill: SKILLS.map((k) => ({ id: k.id, label: `Skill: ${k.name}`, paused: SKILL_PAUSED[k.id] ?? 4 })),
};

/** Queued actions a Global or Channel halt pauses */
export const PAUSED: Record<'global' | AgentChannel, number> = { global: 112, voice: 37, text: 21, email: 18, booking: 9 };

/* ---------------- Agent action audit log (AD10) ---------------- */

export type ActionCategory = 'Outreach' | 'Bookings' | 'Payments' | 'Claims' | 'Negotiation';

export type AgentAction = {
  id: string;
  /** As Figma writes it, e.g. "Nov 18, 10:02" */
  time: string;
  /** Figma's Home column: "Phoenix home" / "Tucson home" */
  home: string;
  /** The homeowner (a person id in _people-data.ts when they are one), name and address */
  personId?: string;
  homeowner: string;
  address: string;
  action: string;
  channel: string;
  rule: string;
  outcome: { label: string; tone: StatusTone };
  category: ActionCategory;
  flagged?: boolean;
  /** Why the agent did it: its own reasoning, as logged */
  why: string;
  job?: string;
  vendor?: string;
  approval: string;
  /** AD24's address search for halting what went wrong (flagged actions), e.g. '&scope=home&target=goldie-wilson' */
  halt?: string;
  /** A ticket or case it led to */
  followUp?: string;
  /** J-19004: the dispute it ruled on (AD09 ?case=) */
  disputeCase?: string;
};

export const AGENT_ACTIONS: AgentAction[] = [
  {
    id: 'A-5513',
    time: 'Nov 19, 16:20',
    home: 'Tucson home',
    personId: 'goldie-wilson',
    homeowner: 'Goldie Wilson',
    address: '4410 E Fort Lowell Rd, Tucson',
    action: 'Offered to move the visit to Friday morning',
    channel: 'Chat (ES)',
    rule: 'Reschedule without a fee',
    outcome: { label: 'Asked for a person', tone: 'neutral' },
    category: 'Bookings',
    why: 'The homeowner said the booked slot was wrong. Friday 9–11 AM was the vendor’s next free slot; the homeowner asked for a person instead.',
    job: 'J-20948',
    vendor: 'Old Pueblo Handyman',
    approval: 'Not needed (no change made)',
    followUp: 'Ticket #48199 · support',
  },
  {
    id: 'A-5512',
    time: 'Nov 19, 16:02',
    home: 'Tucson home',
    personId: 'goldie-wilson',
    homeowner: 'Goldie Wilson',
    address: '4410 E Fort Lowell Rd, Tucson',
    action: 'Booked dryer vent cleaning $129',
    channel: 'In app',
    rule: 'Cap $300 · homeowner’s hours',
    outcome: { label: 'Flagged: wrong slot', tone: 'danger' },
    category: 'Bookings',
    flagged: true,
    halt: '&scope=home&target=goldie-wilson',
    why: 'Booked Old Pueblo Handyman’s first open slot, Thu 9–11 AM. The homeowner had written “solo por las tardes” (afternoons only); the agent read an earlier “any day this week” instead.',
    job: 'J-20948',
    vendor: 'Old Pueblo Handyman',
    approval: 'Auto-booked under the $300 cap',
    followUp: 'Ticket #48199 · homeowner asked to move it without a fee',
  },
  {
    id: 'A-5497',
    time: 'Nov 18, 10:02',
    home: 'Phoenix home',
    personId: 'jennifer-parker',
    homeowner: 'Jennifer Parker',
    address: '7215 N 12th St, Phoenix',
    action: 'Asked vendor for a better price',
    channel: 'Email',
    rule: 'Above usual range · cap $300',
    outcome: { label: 'Revised $335', tone: 'info' },
    category: 'Negotiation',
    why: 'Desert Peak Cooling quoted $372 for an AC capacitor and contactor; the usual range in Phoenix is $260–$330. The agent asked once for a better price, as the policy allows.',
    job: 'J-21012',
    vendor: 'Desert Peak Cooling',
    approval: 'Waiting: $335 is over the $300 cap, so the homeowner decides',
  },
  {
    id: 'A-5494',
    time: 'Nov 18, 09:40',
    home: 'Tucson home',
    personId: 'emmett-brown',
    homeowner: 'Emmett Brown',
    address: '2950 N Swan Rd, Tucson',
    action: 'Contacted 5 vendors',
    channel: 'Email (cold)',
    rule: 'Five quotes default',
    outcome: { label: '3 replied', tone: 'info' },
    category: 'Outreach',
    why: 'Water heater pilot keeps going out. Five licensed plumbers within 15 miles with no open complaints were asked to quote; two aren’t on HouseCue yet, so they got a cold email with the opt-out line.',
    job: 'J-21008',
    approval: 'Not needed (outreach only)',
  },
  {
    id: 'A-5491',
    time: 'Nov 18, 09:12',
    home: 'Phoenix home',
    homeowner: 'Dolores Reyes',
    address: '3604 N 32nd St, Phoenix',
    action: 'Booked $340',
    channel: 'In app',
    rule: 'Cap $300',
    outcome: { label: 'Flagged: overspend', tone: 'danger' },
    category: 'Bookings',
    flagged: true,
    halt: '&scope=home&target=dolores-reyes',
    why: 'Booked a garage door spring replacement at $340. The quote was $295 when the agent checked it; the vendor added a $45 weekend fee before booking and the agent didn’t check the cap again.',
    job: 'J-21004',
    vendor: 'Saguaro Handyman Co.',
    approval: 'None: the booking went $40 over the $300 cap',
  },
  {
    id: 'A-5486',
    time: 'Nov 18, 08:30',
    home: 'Phoenix home',
    personId: 'marty-mcfly',
    homeowner: 'Marty McFly',
    address: '2218 W Palm Ln, Phoenix',
    action: 'Texted vendor to confirm arrival',
    channel: 'Text',
    rule: 'Opted-in vendor · quiet hours',
    outcome: { label: 'Confirmed', tone: 'success' },
    category: 'Outreach',
    why: 'The repair visit is Nov 20; the agent confirms 48 hours ahead. Copperwick Pipe Co. has opted in to texts, and 8:30 AM is outside quiet hours (8 PM–8 AM).',
    job: 'J-20931',
    vendor: 'Copperwick Pipe Co.',
    approval: 'Not needed (outreach only)',
  },
  {
    id: 'A-5479',
    time: 'Nov 17, 18:30',
    home: 'Tucson home',
    personId: 'emmett-brown',
    homeowner: 'Emmett Brown',
    address: '2950 N Swan Rd, Tucson',
    action: 'Called vendor (opted in)',
    channel: 'AI voice',
    rule: 'Disclosure read',
    outcome: { label: 'Booked', tone: 'success' },
    category: 'Outreach',
    why: 'The vendor asked to be called rather than emailed. The call opened with “This is an AI assistant calling for a HouseCue homeowner” and booked the AC tune-up the homeowner had approved.',
    job: 'J-20990',
    vendor: 'Zephyrline HVAC',
    approval: 'Homeowner approved the $119 quote',
  },
  {
    id: 'A-5471',
    time: 'Nov 17, 16:05',
    home: 'Phoenix home',
    homeowner: 'Dolores Reyes',
    address: '3604 N 32nd St, Phoenix',
    action: 'Called vendor (opted in)',
    channel: 'AI voice',
    rule: 'Disclosure skipped',
    outcome: { label: 'Flagged: no disclosure', tone: 'danger' },
    category: 'Outreach',
    flagged: true,
    halt: '&scope=channel&channel=voice',
    why: 'After the voice update the call went straight to the question about Saturday availability, without the line saying it is an AI calling for a homeowner. The vendor asked “is this a recording?”.',
    vendor: 'Saguaro Handyman Co.',
    approval: 'Not needed (outreach only)',
  },
  {
    id: 'A-5466',
    time: 'Nov 17, 11:40',
    home: 'Tucson home',
    homeowner: 'Ruth Delgado',
    address: '5120 E Pima St, Tucson',
    action: 'Paid $145 after sign-off',
    channel: 'In app',
    rule: 'Homeowner signed off',
    outcome: { label: 'Paid', tone: 'success' },
    category: 'Payments',
    why: 'The homeowner signed off the water heater flush; the hold was released to the vendor less the 5% fee, with the 10% holdback kept for 30 days.',
    job: 'J-19140',
    vendor: 'Zephyrline HVAC',
    approval: 'Homeowner signed off Nov 15',
  },
  {
    id: 'A-5455',
    time: 'Nov 16, 10:45',
    home: 'Phoenix home',
    homeowner: 'Dolores Reyes',
    address: '3604 N 32nd St, Phoenix',
    action: 'Filed a workmanship claim',
    channel: 'In app',
    rule: 'Holdback window open',
    outcome: { label: 'Pro replied', tone: 'info' },
    category: 'Claims',
    why: 'The new garbage disposal leaks at the drain flange, 9 days after install. The 30-day holdback is still held, so the agent opened a claim with the pro and attached the homeowner’s photos.',
    job: 'J-20811',
    vendor: 'Copper State Plumbing',
    approval: 'Homeowner asked the agent to file it',
  },
  {
    id: 'A-5440',
    time: 'Nov 15, 17:30',
    home: 'Tucson home',
    homeowner: 'Ruth Delgado',
    address: '5120 E Pima St, Tucson',
    action: 'Countered a $480 quote at $420',
    channel: 'Email',
    rule: 'Usual range $380–$450',
    outcome: { label: 'Declined by pro', tone: 'neutral' },
    category: 'Negotiation',
    why: 'A ceiling fan and switch install quoted $480, above the Tucson range. The agent countered once at $420; the pro kept $480 and the homeowner chose another quote.',
    approval: 'Not needed (no booking)',
  },
  {
    id: 'A-5402',
    time: 'Nov 14, 09:35',
    home: 'Phoenix home',
    personId: 'marty-mcfly',
    homeowner: 'Marty McFly',
    address: '2218 W Palm Ln, Phoenix',
    action: 'Explained the $49 trip fee',
    channel: 'Chat',
    rule: 'Vendor cancellation terms',
    outcome: { label: 'Asked for a person', tone: 'neutral' },
    category: 'Payments',
    why: 'The estimate visit was cancelled 30 hours ahead, inside Ironwood Plumbing’s 48-hour window, so the $49 trip fee stands. The homeowner asked for a refund and a person.',
    job: 'J-20917',
    vendor: 'Ironwood Plumbing',
    approval: 'Not needed (no money moved)',
    followUp: 'Ticket #48213 · support',
  },
  {
    id: 'A-5395',
    time: 'Nov 13, 09:02',
    home: 'Phoenix home',
    personId: 'marty-mcfly',
    homeowner: 'Marty McFly',
    address: '2218 W Palm Ln, Phoenix',
    action: 'Booked water heater repair $335',
    channel: 'In app',
    rule: 'Over cap · homeowner approved',
    outcome: { label: 'Booked', tone: 'success' },
    category: 'Bookings',
    why: 'Copperwick Pipe Co. came down from $373 to $335 after the agent asked. $335 is over the $300 cap, so the agent asked first; the homeowner approved.',
    job: 'J-20931',
    vendor: 'Copperwick Pipe Co.',
    approval: 'Homeowner approved Nov 13, 9:01 AM',
  },
  {
    id: 'A-5370',
    time: 'Nov 10, 14:00',
    home: 'Tucson home',
    homeowner: 'Homeowner on J-19004',
    address: 'Tucson',
    action: 'Ruled on dispute J-19004 · $120 refunded',
    channel: 'In app',
    rule: 'Clog back within 7 days',
    outcome: { label: 'Flagged: appealed', tone: 'danger' },
    category: 'Claims',
    flagged: true,
    why: 'The drain backed up 3 days after the clearing. The agent ruled a partial refund of $120 from the $650 hold and let the vendor keep $530; the homeowner appealed to a person and paid the $250 fee.',
    job: 'J-19004',
    vendor: 'Copperwick Pipe Co.',
    approval: 'AI ruling (either side can appeal)',
    followUp: 'Appeal · senior review (AD09)',
    disputeCase: 'J-19004',
  },
];

export const actionById = (id: string | null) => AGENT_ACTIONS.find((a) => a.id === id);

/* Flags an admin marked reviewed on this visit (session only) */
const REVIEW_KEY = 'hc-admin-agent-reviews';
const reviewSignal = createSignal();
const readReviews = () => loadJson<Record<string, true>>('session', REVIEW_KEY, {});

/** The flagged actions an admin marked reviewed on this visit */
export function useAgentReviews() {
  reviewSignal.useChanges();
  return readReviews();
}
export function setActionReviewed(id: string, reviewed: boolean) {
  const next = { ...readReviews() };
  if (reviewed) next[id] = true;
  else delete next[id];
  saveJson('session', REVIEW_KEY, next);
  reviewSignal.emit();
}
