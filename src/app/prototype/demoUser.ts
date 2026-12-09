import { useSyncExternalStore } from 'react';
import { screenPath, stepPath } from './journeys';
import { setPendingInvite } from './accounts';
import { resetNewUser } from './newUser';
import { createSignal, loadText, saveText } from './store';
import { startNewTenant } from './tenantInvite';

/**
 * Review change: which group of the shortcuts panel's users was used last: New users (New homeowner … New pro) start
 * that role's sign-up, Current users (Homeowner Demo … Pro Demo) sign in as the demo account. It decides which of a
 * role's two buttons fills in a page's demo values (the new user's on a sign-up). Remembered in this browser. (Review
 * change: was a New user / Current user switch above four buttons.)
 */
export type DemoUserKind = 'new' | 'current';
export type DemoRole = 'homeowner' | 'landlord' | 'tenant' | 'pro';

const KEY = 'hc-proto-demo-user';
const signal = createSignal();
let kind: DemoUserKind = loadText('local', KEY) === 'new' ? 'new' : 'current';

export function setDemoUserKind(next: DemoUserKind) {
  kind = next;
  saveText('local', KEY, next);
  signal.emit();
}

export const getDemoUserKind = () => kind;
export const useDemoUserKind = () => useSyncExternalStore(signal.subscribe, () => kind, () => kind);

/**
 * Where a demo account's button goes from a signed-out page.
 * - Current user: that account's sign in with its email filled in (?state=signin&demo=1); you go on with Send code,
 *   the code and Verify.
 * - New user: that role's sign-up. Homeowner and landlord: Sign up (C02) with a new email and the demo phone filled in
 *   (?demo=new). Pro: V01 Join HouseCue as a pro (a new pro signs up there, not on C02); Pro Demo fills it in. Tenant:
 *   the landlord's invite: Sign in (C02) with the invite's email filled in, the code, then C83 Tenant invite accept and
 *   welcome (a new tenant joins through the invite; there's no tenant sign-up).
 */
/** A panel user button was used: remember the group, set up a new tenant (no sign-up), and return where to go */
export function openDemoUser(role: DemoRole, as: DemoUserKind): string {
  setDemoUserKind(as);
  // Review change: a New user button always starts that user fresh (nothing from an earlier new user)
  if (as === 'new') {
    if (role === 'tenant') {
      startNewTenant();
      // Review change: the new tenant signs in first, as from the landlord's invite email: Sign in with the invite's
      // email filled in, the 6-digit code, then the welcome (C83). Was straight to the welcome, no sign-in.
      setPendingInvite('tenant', true);
      return `${screenPath('C02', 'tenant')}?state=signin`;
    } else resetNewUser(role);
  }
  return demoStartPath(role, as);
}

export function demoStartPath(role: DemoRole, as: DemoUserKind = kind) {
  if (as === 'current') return `${screenPath('C02', role)}?state=signin&demo=1`;
  if (role === 'pro') return stepPath('pro-sign-up', 2, 'pro');
  if (role === 'tenant') return stepPath('tenant', 1, 'tenant');
  return `${screenPath('C02', role)}?demo=new`;
}
