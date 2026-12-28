import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { addDays, dayLabel, TODAY } from './_tasks';

/**
 * Review change (Snooze and Ignore): anything that says it needs you can be put off or let go. Snoozed: gone until that
 * day. Ignored (no `until`): gone until something about it changes, as the change gives it a new id. Nothing is answered,
 * approved or paid by it; the record just stops asking. Kept on the record itself (ProjectState.quiet, by the ask's id);
 * what an appliance's flyout works out for itself (its age, its warranty) is kept here. The buttons are in _quiet-ui.tsx.
 */
export type Quiet = { until?: string };

export const isQuiet = (q?: Quiet) => !!q && (!q.until || q.until > TODAY);
export const quietText = (q: Quiet) => (q.until ? `Snoozed until ${dayLabel(q.until)}` : 'Ignored');
/** One word for a record whose asks are all quiet, or none when something still needs you */
export const quietWord = (list: (Quiet | undefined)[]): 'Snoozed' | 'Ignored' | undefined => (!list.length || list.some((q) => !isQuiet(q)) ? undefined : list.some((q) => q!.until) ? 'Snoozed' : 'Ignored');
export const snoozeFor = (days: number): Quiet => ({ until: addDays(TODAY, days) });

/** One quieted, or brought back (null) */
export const withQuiet = (all: Record<string, Quiet> | undefined, id: string, q: Quiet | null): Record<string, Quiet> => {
  const next = { ...all };
  if (q) next[id] = q;
  else delete next[id];
  return next;
};

/* ---------------- An appliance's own ---------------- */

const KEY = 'hc-item-quiet';
const { emit, useChanges } = createSignal();
const read = () => loadJson<Record<string, Quiet>>('session', KEY, {});
export function useItemQuiet(): Record<string, Quiet> {
  useChanges();
  return read();
}
export const setItemQuiet = (id: string, q: Quiet | null) => (saveJson('session', KEY, withQuiet(read(), id, q)), emit());
