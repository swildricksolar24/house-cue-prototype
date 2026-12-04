import { useSyncExternalStore } from 'react';

/**
 * Review change: the homeowner's own jobs, saved for the visit (sessionStorage, prototype only, like tenantRequests.ts).
 * A job is saved by the New job page (C13): Save draft keeps it as a draft, Continue with the agent starts it (finding
 * pros); booking an estimate visit (C49) marks it booked with the pro and the time. Saved jobs are listed first on My
 * jobs and Home, and on Plan (a task's job on its row, a job from Plan's New job in the month it's needed by). The job's
 * id rides along its pages as ?job=<id>. Also here: the Plan tasks marked done (C12 Mark done), so they stay off Plan.
 */
export type OwnerJobStage = 'draft' | 'finding' | 'booked';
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
  /** Needed by, YYYY-MM-DD ('' when none was asked for) */
  needBy: string;
  /** When you're usually home, lower case: "mornings", "weekends" … */
  home: string[];
  urgency: number;
  quoteWindow: number;
  stage: OwnerJobStage;
  /** Once a visit is booked */
  proId?: string;
  proName?: string;
  visit?: string;
  updated: number;
};

const KEY = 'hc-owner-jobs';
const DONE_KEY = 'hc-owner-done-tasks';
const listeners = new Set<() => void>();
let version = 0;

function readJson<T>(key: string, fallback: T): T {
  try {
    const v = sessionStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
  version++;
  listeners.forEach((fn) => fn());
}

/** Newest first */
export const getOwnerJobs = () => readJson<OwnerJob[]>(KEY, []).sort((a, b) => b.updated - a.updated);
export const getOwnerJob = (id: string | null) => (id ? getOwnerJobs().find((j) => j.id === id) : undefined);

/** Adds the job, or updates it when its id is already saved; returns the saved job */
export function saveOwnerJob(job: Omit<OwnerJob, 'id' | 'updated'> & { id?: string }): OwnerJob {
  const saved: OwnerJob = { ...job, id: job.id ?? `job-${Date.now()}`, updated: Date.now() };
  writeJson(KEY, [saved, ...getOwnerJobs().filter((j) => j.id !== saved.id)]);
  return saved;
}

export function updateOwnerJob(id: string, changes: Partial<OwnerJob>) {
  writeJson(
    KEY,
    getOwnerJobs().map((j) => (j.id === id ? { ...j, ...changes, updated: Date.now() } : j)),
  );
}

export const removeOwnerJob = (id: string) => writeJson(KEY, getOwnerJobs().filter((j) => j.id !== id));

/** The latest job started from a Plan task */
export const jobForTask = (taskId: string) => getOwnerJobs().find((j) => j.task === taskId);

export const getDoneTasks = () => readJson<string[]>(DONE_KEY, []);
export function markTaskDone(taskId: string) {
  if (!getDoneTasks().includes(taskId)) writeJson(DONE_KEY, [...getDoneTasks(), taskId]);
}

/** Re-render when saved jobs or done tasks change */
export function useOwnerJobs() {
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => version,
  );
  return { jobs: getOwnerJobs(), done: getDoneTasks() };
}
