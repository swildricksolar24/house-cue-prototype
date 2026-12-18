import { createSignal, loadJson, saveJson } from './store';

/**
 * Review change: what the Help menu (shells/HelpMenu.tsx) keeps while the prototype is open (sessionStorage):
 * - problem reports (Report a Problem), each one also a ticket in the support console's inbox (_support-data.ts);
 * - feedback (Send Feedback);
 * - which Getting Started steps you've opened, the tours you've finished, and the What's New entries you've seen;
 * - which Help pop-up or tour is open (the Help menu opens them; HelpHost draws them).
 */

export type HelpSide = 'homeowner' | 'landlord' | 'tenant' | 'pro';

export type ProblemKind = 'Something’s broken' | 'Wrong information' | 'Billing or payment' | 'Other';
export const PROBLEM_KINDS: ProblemKind[] = ['Something’s broken', 'Wrong information', 'Billing or payment', 'Other'];

export type HelpReport = {
  /** Report and ticket number, e.g. 48231 */
  id: string;
  kind: ProblemKind;
  text: string;
  /** The page it was sent from, when "Include this page" was left on */
  page?: { name: string; path: string; device: string };
  files: string[];
  side: HelpSide;
  name: string;
  email: string;
  /** ISO time it was sent */
  at: string;
};

export type FeedbackKind = 'An idea' | 'Something I like' | 'Something confusing';
export const FEEDBACK_KINDS: FeedbackKind[] = ['An idea', 'Something I like', 'Something confusing'];
export type HelpFeedback = { kind: FeedbackKind; text: string; contact: boolean; page: string; at: string };

type HelpState = {
  reports: HelpReport[];
  feedback: HelpFeedback[];
  /** Getting Started steps opened, by step id */
  visited: string[];
  /** Tours finished, by tour id */
  toursDone: string[];
  /** What's New entries seen, by id */
  seen: string[];
};

const KEY = 'hc-help';
const signal = createSignal();
const empty: HelpState = { reports: [], feedback: [], visited: [], toursDone: [], seen: [] };
const read = (): HelpState => ({ ...empty, ...loadJson<Partial<HelpState>>('session', KEY, {}) });
function update(change: (s: HelpState) => HelpState) {
  saveJson('session', KEY, change(read()));
  signal.emit();
}

export function useHelpState() {
  signal.useChanges();
  return read();
}
/** Problem reports sent this visit, newest first (read outside React by the support console's ticket lookup) */
export const readHelpReports = () => read().reports;

/** First report number; each one after counts up (the support inbox's sample tickets stop at 48221) */
const FIRST_REPORT = 48231;
export function sendReport(r: Omit<HelpReport, 'id' | 'at'>): HelpReport {
  const report = { ...r, id: String(FIRST_REPORT + read().reports.length), at: new Date().toISOString() };
  update((s) => ({ ...s, reports: [report, ...s.reports] }));
  return report;
}
export const sendFeedback = (f: Omit<HelpFeedback, 'at'>) =>
  update((s) => ({ ...s, feedback: [{ ...f, at: new Date().toISOString() }, ...s.feedback] }));
export const markVisited = (id: string) => {
  if (!read().visited.includes(id)) update((s) => ({ ...s, visited: [...s.visited, id] }));
};
export const markTourDone = (id: string) => {
  if (!read().toursDone.includes(id)) update((s) => ({ ...s, toursDone: [...s.toursDone, id] }));
};
export const markSeen = (ids: string[]) => update((s) => ({ ...s, seen: [...new Set([...s.seen, ...ids])] }));
export const resetGuide = () => update((s) => ({ ...s, visited: [], toursDone: [] }));

/* ---------- Which Help pop-up or tour is open ---------- */

export type HelpDialog = 'report' | 'feedback' | 'whats-new' | 'guide' | 'tours' | 'shortcuts' | 'chat' | 'emergency';
export type HelpUi = {
  dialog: HelpDialog | null;
  /** The tour running, and its step (0-based) */
  tour: { id: string; step: number } | null;
  /** The last report sent, for the thank-you */
  sent?: { kind: 'report'; id: string } | { kind: 'feedback' };
};

const uiSignal = createSignal();
let ui: HelpUi = { dialog: null, tour: null };
const setUi = (next: Partial<HelpUi>) => {
  ui = { ...ui, ...next };
  uiSignal.emit();
};
export function useHelpUi() {
  uiSignal.useChanges();
  return ui;
}
export const openHelpDialog = (dialog: HelpDialog | null) => setUi({ dialog, sent: undefined });
export const showSent = (sent: HelpUi['sent']) => setUi({ dialog: null, sent });
export const startTour = (id: string) => setUi({ dialog: null, sent: undefined, tour: { id, step: 0 } });
export const setTourStep = (step: number) => ui.tour && setUi({ tour: { ...ui.tour, step } });
export const endTour = () => setUi({ tour: null });
