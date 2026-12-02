import { useSyncExternalStore } from 'react';

/**
 * Review change: the tenant's answer when a job reaches "Confirm it's fixed" (job details page, tenant C18). Only the
 * tenant who reported it answers; landlord-scheduled upkeep doesn't ask. fixed = the job is done ("Confirmed by you
 * today"), problem = it stays open as "Still a problem" and goes back to the landlord with the tenant's note. The
 * landlord's Jobs rows show "Tenant confirmed" / "Tenant says not fixed". sessionStorage, prototype only.
 */
export type RepairAnswer = { result: 'fixed' | 'problem'; note: string };

const KEY = 'hc-tenant-confirmations';
const listeners = new Set<() => void>();
let version = 0;

const read = (): Record<string, RepairAnswer> => {
  try {
    const v = sessionStorage.getItem(KEY);
    return v ? (JSON.parse(v) as Record<string, RepairAnswer>) : {};
  } catch {
    return {};
  }
};
const write = (all: Record<string, RepairAnswer>) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
  version++;
  listeners.forEach((fn) => fn());
};

export const getRepairAnswer = (jobId: string): RepairAnswer | undefined => read()[jobId];
export const setRepairAnswer = (jobId: string, answer: RepairAnswer) => write({ ...read(), [jobId]: answer });
/** Undo: the job waits for the tenant's answer again */
export const clearRepairAnswer = (jobId: string) => {
  const all = read();
  delete all[jobId];
  write(all);
};

/** Re-render when an answer changes */
export function useRepairAnswers() {
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => version,
  );
  return read();
}
