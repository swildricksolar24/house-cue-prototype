import { useSyncExternalStore } from 'react';
import type { InviteRole } from '../data/sample';
import { createSignal } from './store';

/**
 * Review change: "Receive an invite" in the prototype shortcuts panel shows what someone sees when they're invited to
 * HouseCue: as a household member of someone's home (C35 Invite someone from the other side), a co-manager of a
 * landlord's portfolio, or a tenant. The shells render the dialog (ReceivedInvite) when this is set, so it opens over
 * whatever screen is showing, inside the phone frame on mobile. Prototype only.
 */
/** invitee: opened from the landlord's unit page (Open <name>’s invite): you are the person the landlord invited, so the dialog shows that invite and accepting it signs them in as a new tenant (prototype/tenantInvite.ts) */
type InviteDemo = { kind: 'none' } | { kind: 'invite'; role: InviteRole; invitee?: boolean } | { kind: 'expired' };

const NONE: InviteDemo = { kind: 'none' };
let current: InviteDemo = NONE;
const signal = createSignal();

function update(next: InviteDemo) {
  current = next;
  signal.emit();
}

export function showReceivedInvite(role: InviteRole, invitee = false) {
  update({ kind: 'invite', role, invitee });
}

export function closeReceivedInvite() {
  update(NONE);
}

export function useReceivedInvite(): InviteDemo {
  return useSyncExternalStore(signal.subscribe, () => current, () => NONE);
}
