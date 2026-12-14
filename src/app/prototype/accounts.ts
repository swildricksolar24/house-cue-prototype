import { sampleInvites, type InviteRole } from '../data/sample';
import { clearNewUser, useNewUser } from './newUser';
import { createSignal, loadJson, loadText, saveText } from './store';

/**
 * Review change: the accounts you can open (Choose an account, /accounts). Your own homeowner account is always there;
 * accepting an invite and signing in adds the invite's account (household member, co-manager or tenant).
 * - pending invite: accepted but not signed in yet (sessionStorage, so it survives the trip to Sign in)
 * - joined accounts: added once you sign in (localStorage, like the joined homes)
 * - new account: the one you just joined, tagged "New" until you pick an account
 * Prototype only.
 */
type JoinedAccount = { id: string; role: InviteRole; title: string; meta: string; homeId?: string };

const PENDING_KEY = 'hc-pending-invite';
const NEW_KEY = 'hc-new-account';
const JOINED_KEY = 'hc-joined-accounts';
const DECLINED_KEY = 'hc-declined-invites';
const SIGNED_IN_KEY = 'hc-signed-in-as';
const INVITEE_KEY = 'hc-pending-invitee';

/**
 * Review change: who is signed in, so Choose an account can show it at the top and list that person's accounts.
 * homeowner = Marty McFly (the demo account), landlord = Biff Tannen (the landlord demo). Set by signing in (C02) and
 * the shortcuts panel's Homeowner / Landlord Demo; cleared by Sign out. sessionStorage, prototype only.
 */
export type SignedInAs = 'homeowner' | 'landlord' | 'pro';

/** pro = Jordan Diaz of Copperwick Pipe Co. (Pro Demo, or a pro who just joined at V01) */
function getSignedInAs(): SignedInAs {
  const v = loadText('session', SIGNED_IN_KEY);
  return v === 'landlord' || v === 'pro' ? v : 'homeowner';
}

export function setSignedInAs(who: SignedInAs | null) {
  saveText('session', SIGNED_IN_KEY, who);
  // Review change: a sign-in or sign-out ends the new user (prototype/newUser.ts), a new pro's setup included; the
  // sign-ups start it again
  clearNewUser();
  notify();
}

const signal = createSignal();
const notify = signal.emit;

/** The invite accepted on this visit that still needs a sign-in */
function getPendingInvite(): InviteRole | null {
  const v = loadText('session', PENDING_KEY);
  return v === 'homeowner' || v === 'landlord' || v === 'tenant' ? v : null;
}

export function setPendingInvite(role: InviteRole, invitee = false) {
  saveText('session', PENDING_KEY, role);
  saveText('session', INVITEE_KEY, invitee ? '1' : null);
  notify();
}

/**
 * Review change: the pending invite was opened as the person the landlord invited (Open <name>’s invite on a unit
 * page), not as Marty: signing in makes them a new tenant (prototype/tenantInvite.ts) instead of adding an account to
 * Marty's Choose an account.
 */
export function isPendingInvitee(): boolean {
  return loadText('session', INVITEE_KEY) === '1';
}

/** The invitee signed in: their invite is used up */
export function clearPendingInvite() {
  saveText('session', PENDING_KEY, null);
  saveText('session', INVITEE_KEY, null);
  notify();
}

function getJoinedAccounts(): JoinedAccount[] {
  return loadJson<JoinedAccount[]>('local', JOINED_KEY, []);
}

/**
 * Signed in with an invite waiting: add its account (once), mark it New and clear the invite. Returns the invite, so the
 * caller can also add a homeowner invite's home to the home switcher.
 */
export function completePendingInvite() {
  const role = getPendingInvite();
  if (!role) return null;
  saveText('session', PENDING_KEY, null);
  return acceptInvite(role);
}

/**
 * Accept an invite while signed in (the invites on Choose an account): add its account (once) and mark it New.
 * Returns the invite, so a homeowner invite's home can also go into the home switcher.
 */
export function acceptInvite(role: InviteRole) {
  const invite = sampleInvites[role];
  const list = getJoinedAccounts();
  if (!list.some((a) => a.id === invite.account.id)) {
    list.push({ ...invite.account, role, homeId: invite.home?.id });
    saveText('local', JOINED_KEY, JSON.stringify(list));
  }
  saveText('session', NEW_KEY, invite.account.id);
  notify();
  return invite;
}

/** Decline an invite on Choose an account: it's gone for this visit */
export function declineInvite(role: InviteRole) {
  saveText('session', DECLINED_KEY, JSON.stringify([...getDeclined(), role]));
  notify();
}

function getDeclined(): InviteRole[] {
  return loadJson<InviteRole[]>('session', DECLINED_KEY, []);
}

/** Picked an account: it isn't new any more */
export function clearNewAccount() {
  saveText('session', NEW_KEY, null);
  notify();
}

/** Accounts joined by invite, the pending invite and the New one; re-renders when they change */
export function useAccounts() {
  signal.useChanges();
  // Review change: a new user (prototype/newUser.ts) has only their own account: no joined accounts and none of the demo
  // homeowner's waiting invites, so no Switch account and no Choose an account. A new tenant's home switcher used to open
  // Choose an account as "Marty McFly" with his four homes, a caregiver home and a landlord's rental.
  const fresh = useNewUser() !== null;
  const joined = fresh ? [] : getJoinedAccounts();
  const declined = getDeclined();
  // Review change: landlord and tenant invites waiting on Choose an account, until you accept or decline them
  const invites = fresh ? [] : (['landlord', 'tenant'] as InviteRole[]).filter(
    (r) => !declined.includes(r) && !joined.some((a) => a.id === sampleInvites[r].account.id),
  );
  // Switch account shows when there's another account to open or an invite waiting on Choose an account (review
  // change: the shortcuts panel's invite buttons are gone, so this is the way in)
  const hasOthers = joined.length > 0 || invites.length > 0;
  return { joined, invites, pending: getPendingInvite(), invitee: isPendingInvitee(), newId: loadText('session', NEW_KEY), hasOthers, signedInAs: getSignedInAs() };
}
