import { useSyncExternalStore } from 'react';
import type { TaskAttachment } from './_tasks';

/*
 * Review change: what the homeowner does on a quote request's page and on its project's page, kept for the visit
 * (sessionStorage) by the record's id. The two pages share one record, so a project always matches the quote it came from.
 */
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
  /** Prototype: the quotes still out have come in (the helper menu's Quotes Arrive) */
  arrived?: boolean;
  verified?: string[];
  flags?: Record<string, string>;
  signedOff?: boolean;
  problem?: string;
  rating?: number;
  review?: string;
  moreQuotes?: number;
  declinedQuotes?: string[];
  attachments?: TaskAttachment[];
  photo?: boolean;
  cancelled?: boolean;
  /** Pros you asked to quote yourself (Add a Pro You Know) */
  invited?: { name: string; phone?: string }[];
  /** Your answer to each change order, by its label */
  changes?: Record<string, 'Approved' | 'Declined'>;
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

/** Adds a confirmation to the record's log */
export const withLog = (s: ProjectState, title: string, detail?: string): ProjectState => ({ ...s, log: [...(s.log ?? []), { title, detail }] });
