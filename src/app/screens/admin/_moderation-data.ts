import { createSignal, loadJson, saveJson } from '../../prototype/store';

/**
 * The admin moderation queues' decisions this visit (AD26 Fraud queue, AD14 Review moderation): one mark per row,
 * key '<queue>:<row id>' → the outcome. Kept in session storage so a decision survives a trip to another page (View as
 * user, User management …) and back.
 */
const KEY = 'hc-admin-moderation';
const signal = createSignal();
const read = (): Record<string, string> => loadJson<Record<string, string>>('session', KEY, {});

/** Every decision made this visit; re-renders when one changes */
export function useModerationMarks() {
  signal.useChanges();
  return read();
}

/** Record a decision (null clears it, e.g. Undo) */
export function setModerationMark(key: string, value: string | null) {
  const next = { ...read() };
  if (value === null) delete next[key];
  else next[key] = value;
  saveJson('session', KEY, next);
  signal.emit();
}
