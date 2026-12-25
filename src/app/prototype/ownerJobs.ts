import type { Fact } from '../questions/homeowner';
import type { HomeTimes } from './availability';
import { createSignal, loadJson, saveJson } from './store';

/**
 * Review change: the homeowner's own jobs, saved for the visit (sessionStorage, prototype only, like tenantRequests.ts).
 * A job is saved by the New job page (C13): Save draft keeps it as a draft, Continue with the agent starts it (finding
 * pros); booking an estimate visit (C49) marks it booked with the pro and the time. Saved jobs are listed first on My
 * jobs and Home, and on Plan (a task's job on its row, a job from Plan's New job in the month it's needed by). The job's
 * id rides along its pages as ?job=<id>. Also here: the Plan tasks marked done (C12 Mark done), so they stay off Plan.
 */
export type OwnerJobStage = 'draft' | 'finding' | 'booked';
export type QuoteUnit = 'hours' | 'days' | 'weeks';
export type OwnerJob = {
  id: string;
  title: string;
  /** The item the job is about (Plan's System column), e.g. "Water heater" */
  item: string;
  /** The item's icon (a TaskIconKind, _task-icon.tsx), when known */
  icon?: string;
  description: string;
  /** Review change: what was added with Add photo / Add video / Record sound. `file` = the file itself is kept
   *  (prototype/jobMedia.ts, IndexedDB); the phone's sample photo and video have none */
  photos?: { name: string; file: boolean }[];
  video?: { name: string; seconds?: number; size: string; file: boolean };
  sound?: { seconds: number };
  room: string;
  roomItem: string;
  /** The Plan task it was started from, if any */
  task?: string;
  /** The search the job's pages share, without the job id or home times: "task=flush-wh" or "from=plan" / "from=jobs" */
  base: string;
  /** The day you want it completed by, YYYY-MM-DD ('' when none was asked for) */
  needBy: string;
  /** When you're usually home, lower case: "mornings", "weekends" … (Estimate visits, C49, still reads these) */
  home: string[];
  /** Review change: When You're Home: days and hours, dates, or your calendar */
  homeTimes?: HomeTimes;
  urgency: number;
  quoteWindow: number;
  /** Review change: Other under Get Quotes Within: a number and a unit; it wins over quoteWindow */
  quoteWithin?: { n: number; unit: QuoteUnit };
  stage: OwnerJobStage;
  /** Once a visit is booked */
  proId?: string;
  proName?: string;
  visit?: string;
  /** Review change: booked and paid for at checkout (Review & book, C17): the repair itself, so it opens the job tracker (C18) */
  tracker?: boolean;
  /** Review change: a pro you booked again, without asking for quotes: a project with no quote behind it */
  direct?: boolean;
  /** Review change: made with Add Project (a vendor you'd already picked); its visit and price may not be set yet */
  added?: boolean;
  /** Its vendor isn't on HouseCue: you typed their name (and how to reach them), and pay them directly */
  outside?: boolean;
  /** How to reach them: a phone number or an email at least (`contact`: either one, as saved before they were separate) */
  contact?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  /** Review change (simpler Request Quotes): the kind of work, what matters most (at least 3 of QUOTE_FACTORS, in order;
   *  vendors see them), what it's linked to, a budget, what to know before a visit, and notes and files (readExtras) */
  category?: string;
  /** Review change: how soon it matters; vendors see it */
  priority?: 'High' | 'Normal' | 'Low';
  /** Set when a sent request is changed: what it said when it went out, which is who was asked (the vendors stay the same) */
  sentAs?: { title: string; item: string; kinds: string[] };
  /** Review change: every kind of work it needs (`category` is the first), and which of them HouseCue suggested from the words */
  kinds?: string[];
  suggestedKinds?: string[];
  priorities?: string[];
  links?: { kind: string; id: string; ref?: string; title: string; detail?: string; to: string; type?: string }[];
  budget?: string;
  /** Your Questions (questions/store.ts): what every vendor is asked, answered with their quote */
  questions?: string[];
  visitNotes?: string;
  /** Your answers to your agent's questions about the job (questions/homeowner.ts); vendors see them */
  facts?: Fact[];
  extras?: string;
  /** Who looks after the request: your agent (unless false: you do, and the agent stays out of it) */
  agent?: boolean;
  /** How many quotes you want: the vendors ticked (askPros), then new ones your agent finds for the rest */
  howMany?: number;
  askPros?: string[];
  /** The price agreed, when it's booked directly */
  price?: number;
  updated: number;
};

/** What Request Quotes asks you to put in order (pick at least three) */
export const QUOTE_FACTORS = ['Price', 'Quality of Work', 'Warranty', 'Timeline', 'Responsiveness', 'Reviews and Experience', 'Licensed and Insured'];

const KEY = 'hc-owner-jobs';
const DONE_KEY = 'hc-owner-done-tasks';
const signal = createSignal();
const readJson = <T>(key: string, fallback: T) => loadJson<T>('session', key, fallback);
function writeJson(key: string, value: unknown) {
  saveJson('session', key, value);
  signal.emit();
}

/** Newest first */
export const getOwnerJobs = () => readJson<OwnerJob[]>(KEY, []).sort((a, b) => b.updated - a.updated);
/** One job by id */
export const getOwnerJob = (id: string | null) => (id ? readJson<OwnerJob[]>(KEY, []).find((j) => j.id === id) : undefined);

/** Adds the job, or updates it when its id is already saved; returns the saved job */
export function saveOwnerJob(job: Omit<OwnerJob, 'id' | 'updated'> & { id?: string }): OwnerJob {
  const saved: OwnerJob = { ...job, id: job.id ?? `job-${Date.now()}`, updated: Date.now() };
  writeJson(KEY, [saved, ...getOwnerJobs().filter((j) => j.id !== saved.id)]);
  return saved;
}

/**
 * Review change: a job booked with no saved job behind it (Book visit on Estimate visits in Request quotes, Authorize on
 * Review & book's checkout) is saved as booked, so it's listed on My jobs, Home and Plan like the others
 */
/** The time picked on Book and schedule (C16), for the checkout (C17) that saves the booked job */
export const BOOK_VISIT_KEY = 'hc-owner-book-visit';
export const saveBookedJob = (b: { title: string; item: string; proId: string; proName: string; visit: string; tracker?: boolean; direct?: boolean; price?: number }) =>
  saveOwnerJob({ ...b, description: '', room: '', roomItem: '', base: 'from=jobs', needBy: '', home: [], urgency: 0, quoteWindow: 0, stage: 'booked' });

export function updateOwnerJob(id: string, changes: Partial<OwnerJob>) {
  writeJson(
    KEY,
    getOwnerJobs().map((j) => (j.id === id ? { ...j, ...changes, updated: Date.now() } : j)),
  );
}

const getDoneTasks = () => readJson<string[]>(DONE_KEY, []);
export function markTaskDone(taskId: string) {
  if (!getDoneTasks().includes(taskId)) writeJson(DONE_KEY, [...getDoneTasks(), taskId]);
}

/** Re-render when saved jobs or done tasks change */
export function useOwnerJobs() {
  signal.useChanges();
  return { jobs: getOwnerJobs(), done: getDoneTasks() };
}
