import { useSyncExternalStore } from 'react';
import type { VendorFeedback } from '../../standing/feedback';
import type { AgentFeedback } from './_agent-feedback';
import type { Quiet } from './_quiet';
import type { TaskAttachment } from './_tasks';

/*
 * Review change: what the homeowner does on a quote request's page and on its project's page, kept for the visit
 * (sessionStorage) by the record's id. The two pages share one record, so a project always matches the quote it came from.
 */
export type RecommendedPro = { name: string; trade: string; contact: string; why?: string; joined?: boolean };
/** Something said or done on a project, for its Activity. `words`: the message itself, exactly as sent */
export type ProjectUpdate = { by: 'you' | 'agent' | 'pro'; title: string; detail?: string; words?: string };
/** The pro's own steps on the plan, what they want ready before they come, and work they added to the checklist at no charge */
export type PlanStep = { id: string; text: string; when: 'before' | 'after'; done?: boolean };
export type PrepItem = { id: string; text: string; why: string };
/** One part of the job: its checklist items, by id, and its share of the price, in percent (_sections.ts) */
export type WorkSection = { id: string; name: string; items: string[]; share: number };
export type ProPlan = { /** How the job is split for review and payment, as agreed; none is one payment at the end */ sections?: WorkSection[]; /** The pro's split, waiting for your OK */ proposed?: WorkSection[]; /** You asked them to split it */ wantsSections?: boolean; steps?: PlanStep[]; /** Unset: HouseCue's list for this kind of work */ prep?: PrepItem[]; items?: { id: string; text: string }[]; /** The template offer was closed, or one was used */ offered?: boolean };
/** A payment you made yourself, outside HouseCue */
export type LoggedPayment = { id: string; amount: number; /** YYYY-MM-DD */ date: string; how: string; what?: string; files?: TaskAttachment[] };
/** How it's going, for the pro: private, and not part of their score */
export type ProFeedback = { id: string; how: 'Great' | 'Okay' | 'Not Great'; picks: string[]; note?: string; files?: TaskAttachment[]; reply?: string };
/** Extra work you asked for: waiting for a price, priced (it's a change order now), or they can't do it */
export type ExtraAsk = { id: string; text: string; note?: string; files?: TaskAttachment[]; state: 'asked' | 'priced' | 'passed'; why?: string };
/** A time one side asked for, until the other answers */
export type VisitAsk = { when: string; why?: string; by: 'you' | 'pro' };
/** A visit after the first (_visits.ts). `asked`: not booked until the other side says yes. `ask`: a new time for one that's booked */
export type ProjectVisit = { id: string; when: string; what: string; /** The section of the work it's for, by id */ section?: string; /** They come back to put something right */ fix?: boolean; was?: string; state: 'asked' | 'set'; by?: VisitAsk['by']; why?: string; ask?: VisitAsk };
export type ProjectState = {
  approved?: boolean;
  declined?: boolean;
  reopened?: boolean;
  chosen?: string;
  booked?: { when: string; method: string };
  /** The chosen vendor fell through and the quote was reopened: it's a quote again, whatever it started as */
  requote?: boolean;
  /** Estimate visits asked for before choosing, by the pro's name: they stay with the quote */
  estimates?: Record<string, string>;
  /** Everything you confirmed this visit, oldest first (the quote's Confirmations) */
  log?: { title: string; detail?: string }[];
  /** Prototype: vendors whose quote has come in since (the helper menu's Quotes Arrive) */
  came?: string[];
  verified?: string[];
  flags?: Record<string, string>;
  signedOff?: boolean;
  problem?: string;
  rating?: number;
  review?: string;
  declinedQuotes?: string[];
  /** Vendors who said they can't take it (the pro's Decline, V09) */
  passed?: string[];
  /** What you told a vendor about their quote and why, by name: it's behind, or you declined it (standing/feedback.ts) */
  feedback?: Record<string, VendorFeedback>;
  /** What you told your agent about its advice, by what it's on: 'job', 'raise' or 'take:<pro>' */
  agentFeedback?: Record<string, AgentFeedback>;
  attachments?: TaskAttachment[];
  photo?: boolean;
  cancelled?: boolean;
  /** Convert to Task: the task it's now (by id). The pro's visit is cancelled, so `cancelled` is set too */
  toTask?: string;
  /** Vendors asked after it was sent (Get More Quotes, Edit Request), and who picked each */
  invited?: { name: string; by?: 'you' | 'agent' }[];
  /** Pros you recommended to HouseCue from this request: it's their first one. `joined`: they're in, and can quote */
  recommended?: RecommendedPro[];
  /** Reminded this visit, by name */
  nudged?: string[];
  /** Quotes you've opened in full, by the pro's name */
  reviewed?: string[];
  /** The step whose banner you closed, by its title: the next one shows again */
  nextClosed?: string;
  /** What it asked you for that you snoozed or ignored (_quiet.ts), by the ask's id: `Need.id` on a project, `QuoteAsk.id` on a quote */
  quiet?: Record<string, Quiet>;
  /** Your answer to each change order, by its label */
  changes?: Record<string, 'Approved' | 'Declined'>;

  /* ---- Review change (projects your agent watches): the work itself, from both sides ---- */
  /** What the pro says from their job page (V12), or the helper menu for them */
  work?: { way?: boolean; started?: boolean; /** By the item's id */ done?: Record<string, { photo: boolean }>; finished?: boolean };
  /** The plan, visit prep and checklist as the pro keeps them (vendor/_pro-plan.ts); both sides see one list */
  plan?: ProPlan;
  /** They asked to come later; it's open until you answer */
  late?: { why: string; when: string };
  /** You asked to move the first visit; it's open until they answer */
  asked?: VisitAsk;
  /** Visits after the first */
  visits?: ProjectVisit[];
  /** Visits that are over, by id ('first' is the first), while there are more to come */
  visitsDone?: string[];
  /** The one they're here for now, when it isn't the first */
  visitHere?: string;
  /** Extra work the pro asked for */
  extra?: { label: string; amount: number; why: string; /** You asked for it */ yours?: boolean }[];
  /** Extra work you asked for */
  asks?: ExtraAsk[];
  /* ---- Review change (payments and feedback, _project-pay.tsx and _project-feedback.tsx) ---- */
  /** Sections you approved and paid before the end, by id */
  paid?: string[];
  /** With no sections: what you paid early, for work you'd verified */
  early?: number[];
  /** The card it's held on, when you changed it */
  card?: string;
  tip?: number;
  /** Payments you made yourself (a vendor who isn't on HouseCue) */
  payments?: LoggedPayment[];
  /** What you told the pro along the way, newest last */
  proFeedback?: ProFeedback[];
  /** Change orders your agent questioned: asked, then what they said and the price now */
  pushed?: Record<string, { amount?: number; reply?: string }>;
  /** What you're aiming for (the finish date is the deadline). Only you see the limit; the pro sees the checks */
  goals?: { limit?: number; checks?: string[] };
  /** Ticked in Get Ready, and How You'll Know It Was Done Right */
  ready?: string[];
  right?: string[];
  /** How the pro gets in; they see it once they're on the way */
  access?: { how: string; note?: string };
  /** Photos your agent asked for, by the item's id */
  proof?: Record<string, 'asked' | 'sent'>;
  /** Your agent asked how it's going */
  checkin?: 'asked' | 'answered';
  /** The visit time before it moved */
  movedFrom?: string;
  /** What would put a problem right; `fixed`: the pro came back, so it's yours to check again */
  wants?: string;
  fixed?: boolean;
  /** The pro says they've been back and fixed it: yours to check */
  saysFixed?: boolean;
  support?: boolean;
  /** After it's done: still fine, or what came back */
  stillGood?: boolean;
  cameBack?: string;
  /** Your agent shows you each message first (unset), or sends it and tells you */
  voice?: 'ask' | 'tell';
  /* ---- Review change (Tracking Only): a vendor who isn't on HouseCue (_project-outside.tsx) ---- */
  /** Where they are with joining: asked, signed up and being checked, or in (checked, and they accepted this job) */
  network?: 'invited' | 'checking' | 'in';
  /** They joined, and you put the price on hold: payment protection covers it from here */
  protect?: boolean;
  /** Photos you added yourself, how many by the item's id; your agent looks at them */
  myPhotos?: Record<string, number>;
  /** You marked it done yourself and paid them directly: nothing signed off or paid through HouseCue */
  doneDirect?: boolean;
  /** Everything said and done this visit, oldest first */
  updates?: ProjectUpdate[];
};

const KEY = 'hc-project-state';
let cache: Record<string, ProjectState> | null = null;
const listeners = new Set<() => void>();
const readAll = (): Record<string, ProjectState> => {
  if (cache) return cache;
  try {
    cache = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<string, ProjectState>;
  } catch {
    cache = {};
  }
  return cache;
};
export const getProjectState = (id: string): ProjectState => readAll()[id] ?? {};
export function setProjectState(id: string, change: (s: ProjectState) => ProjectState) {
  const all = readAll();
  cache = { ...all, [id]: change(all[id] ?? {}) };
  sessionStorage.setItem(KEY, JSON.stringify(cache));
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l));
export const useProjectStates = () => useSyncExternalStore(subscribe, readAll, readAll);

/** Adds a line to the project's Activity */
export const withUpdate = (s: ProjectState, u: ProjectUpdate): ProjectState => ({ ...s, updates: [...(s.updates ?? []), u] });
/** Adds a confirmation to the record's log */
export const withLog = (s: ProjectState, title: string, detail?: string): ProjectState => ({ ...s, log: [...(s.log ?? []), { title, detail }] });
