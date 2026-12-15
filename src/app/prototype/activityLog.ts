import { createSignal, loadJson, saveJson } from './store';

/**
 * Review change: what's been done in the portal during this visit, for the Account page's Activity Log
 * (screens/homeowner/_activity-log.tsx), which lists it above the sample history. Screens add to it as things are saved
 * (My Home's Property and Settings tabs, an older-records request). Any sign-in or sign-out clears it (newUser.ts).
 */
export type ActivityCategory = 'account' | 'home' | 'jobs' | 'payments' | 'agent' | 'documents';
export type SessionActivity = { at: string; category: ActivityCategory; title: string; detail?: string };

export const ACTIVITY_KEY = 'hc-activity-log';
const signal = createSignal();

export function logActivity(entry: Omit<SessionActivity, 'at'>) {
  const list = loadJson<SessionActivity[]>('session', ACTIVITY_KEY, []);
  saveJson('session', ACTIVITY_KEY, [{ ...entry, at: new Date().toISOString() }, ...list].slice(0, 200));
  signal.emit();
}

/** This visit's actions, newest first; re-renders when one is added */
export function useSessionActivity(): SessionActivity[] {
  signal.useChanges();
  return loadJson<SessionActivity[]>('session', ACTIVITY_KEY, []);
}
