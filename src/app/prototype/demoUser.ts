import { useSyncExternalStore } from 'react';
import { screenPath, stepPath } from './journeys';

/**
 * Review change: the "New user / Current user" choice on the Prototype shortcuts card, above the demo accounts.
 * Current user (the default) signs in as that demo account, as before; New user starts that role's sign-up instead.
 * Remembered in this browser.
 */
export type DemoUserKind = 'new' | 'current';
export type DemoRole = 'homeowner' | 'landlord' | 'tenant' | 'pro';

const KEY = 'hc-proto-demo-user';
const listeners = new Set<() => void>();
const read = (): DemoUserKind => {
  try {
    return localStorage.getItem(KEY) === 'new' ? 'new' : 'current';
  } catch {
    return 'current';
  }
};
let kind = read();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function setDemoUserKind(next: DemoUserKind) {
  kind = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((fn) => fn());
}

export const getDemoUserKind = () => kind;
export const useDemoUserKind = () => useSyncExternalStore(subscribe, () => kind, () => kind);

/**
 * Where a demo account's button goes from a signed-out page.
 * - Current user: that account's sign in with its email filled in (?state=signin&demo=1); you go on with Send code,
 *   the code and Verify.
 * - New user: that role's sign-up. Homeowner and landlord: Sign up (C02) with a new email and the demo phone filled in
 *   (?demo=new). Pro: V01 Join HouseCue as a pro (a new pro signs up there, not on C02); Pro Demo fills it in. Tenant:
 *   C83 Tenant invite accept and welcome (a new tenant joins through the landlord's invite; there's no tenant sign-up).
 */
export function demoStartPath(role: DemoRole, as: DemoUserKind = kind) {
  if (as === 'current') return `${screenPath('C02', role)}?state=signin&demo=1`;
  if (role === 'pro') return stepPath('pro-sign-up', 2, 'pro');
  if (role === 'tenant') return stepPath('tenant', 1, 'tenant');
  return `${screenPath('C02', role)}?demo=new`;
}
