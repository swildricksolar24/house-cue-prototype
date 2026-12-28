import { useSyncExternalStore } from 'react';
import { screenPath, stepPath } from './journeys';
import { setPendingInvite } from './accounts';
import { resetNewUser } from './newUser';
import { createSignal, loadText, saveText } from './store';
import { startNewTenant } from './tenantInvite';
import { NEW_LANDLORD } from '../messages/rentalSample';
import { forgetParty } from '../messages/store';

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
 * Review change: the user picked in the Who uses HouseCue pop-up (its role; the kind above says New or Current). The
 * helper menu then offers only that user's fill-in. Null until someone is picked (the menu offers every user then).
 * Remembered in this browser.
 */
const ROLE_KEY = 'hc-proto-demo-role';
const ROLES: DemoRole[] = ['homeowner', 'landlord', 'tenant', 'pro'];
const storedRole = loadText('local', ROLE_KEY) as DemoRole | null;
let role: DemoRole | null = storedRole && ROLES.includes(storedRole) ? storedRole : null;
export const useDemoRole = () => useSyncExternalStore(signal.subscribe, () => role, () => role);

/**
 * Where a user button of the Who uses HouseCue pop-up goes (review change: forms start blank; you fill them in from the
 * helper menu, which offers only the picked user's fill-in).
 * - Current user: that account's sign in (?state=signin&demo=1); Send code, the code and Verify.
 * - New user: that role's sign-up. Homeowner and landlord: Sign up (C02, ?demo=new). Pro: V01 Join HouseCue as a pro (a
 *   new pro signs up there, not on C02). Tenant: the landlord's invite: Sign in (C02), the code, then C83 Tenant invite
 *   accept and welcome (a new tenant joins through the invite; there's no tenant sign-up).
 */
/** A pop-up user button was used: remember the user picked, set up a new tenant (no sign-up), and return where to go */
export function openDemoUser(who: DemoRole, as: DemoUserKind): string {
  role = who;
  saveText('local', ROLE_KEY, who);
  setDemoUserKind(as);
  return startPath(who, as);
}

function startPath(role: DemoRole, as: DemoUserKind): string {
  // Review change: a New user button always starts that user fresh (nothing from an earlier new user)
  if (as === 'new') {
    if (role === 'tenant') {
      startNewTenant();
      forgetParty('new-tenant');
      // Review change: the new tenant signs in first, as from the landlord's invite email: Sign in with the invite's
      // email filled in, the 6-digit code, then the welcome (C83). Was straight to the welcome, no sign-in.
      setPendingInvite('tenant', true);
      return `${screenPath('C02', 'tenant')}?state=signin`;
    } else {
      resetNewUser(role);
      if (role === 'landlord') forgetParty(NEW_LANDLORD);
    }
  }
  return demoStartPath(role, as);
}

export function demoStartPath(role: DemoRole, as: DemoUserKind = kind) {
  if (as === 'current') return `${screenPath('C02', role)}?state=signin&demo=1`;
  if (role === 'pro') return stepPath('pro-sign-up', 2, 'pro');
  if (role === 'tenant') return stepPath('tenant', 1, 'tenant');
  return `${screenPath('C02', role)}?demo=new`;
}
