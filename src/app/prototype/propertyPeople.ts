import { createSignal, loadJson, saveJson } from './store';

/**
 * Review change: the people a property is shared with, per property (People tab of the property page, C95; also C35
 * Household and caregivers for the current property). The owner invites them; they join only by accepting the invite
 * and can leave. The owner can change their role and permissions, remove one, or turn sharing off (everyone goes).
 * Tenants aren't kept here: they're the units' tenants of a Long-Term Rental (prototype/rentals.ts), shown in the same
 * list. Kept for the tab (sessionStorage), the new homeowner's apart.
 *
 * Roles and what they start with (the owner can change the switches and the spend limit):
 * - Co-owner: everything but the account's billing
 * - Caregiver: books and approves work up to a spend limit; can't remove the property or share it
 * - Property manager (or co-host): books and approves work, sees documents; up to a spend limit. The person invited
 *   chooses whether the property goes under their own account (Shared) or their property management Pro business
 * Review change: Household member is gone (a household member is a co-owner or caregiver).
 * - Tenant (Long-Term Rental only): reports issues, sets access times, follows repairs; no documents, costs or invoices
 */
export type ShareRole = 'Co-owner' | 'Caregiver' | 'Property manager' | 'Tenant';
export const SHARE_ROLES: Exclude<ShareRole, 'Tenant'>[] = ['Co-owner', 'Caregiver', 'Property manager'];

export type Perms = { book: boolean; pay: boolean; approve: boolean; documents: boolean; contact: boolean; spend: string };
export const SPEND_LIMITS = ['$0 · everything needs your OK', 'Up to $100 per project', 'Up to $250 per project', 'Up to $500 per project'];

export const ROLE_PERMS: Record<Exclude<ShareRole, 'Tenant'>, Perms> = {
  'Co-owner': { book: true, pay: true, approve: true, documents: true, contact: true, spend: SPEND_LIMITS[3] },
  Caregiver: { book: true, pay: false, approve: true, documents: false, contact: true, spend: SPEND_LIMITS[2] },
  'Property manager': { book: true, pay: false, approve: true, documents: true, contact: true, spend: SPEND_LIMITS[3] },
};

export type Person = {
  id: string;
  name: string;
  lastName: string;
  email: string;
  role: Exclude<ShareRole, 'Tenant'>;
  perms: Perms;
  /** Invite not accepted yet, and when it went out ("Nov 4", "today") */
  invited?: boolean;
  invitedOn?: string;
};

const key = (fresh: boolean) => (fresh ? 'hc-new-owner-people' : 'hc-owner-people');
const signal = createSignal();
export const usePeopleChanged = () => signal.useChanges();

/** The sample people: Palm Ln's household (C35 as drawn), a co-host at the short-term rental Saguaro */
const SAMPLE: Record<string, Person[]> = {
  palm: [
    { id: 'jennifer', name: 'Jennifer', lastName: 'Parker', email: 'jennifer@example.com', role: 'Co-owner', perms: ROLE_PERMS['Co-owner'] },
    {
      id: 'lorraine',
      name: 'Lorraine',
      lastName: 'McFly',
      email: 'lorraine@example.com',
      role: 'Caregiver',
      perms: { ...ROLE_PERMS.Caregiver, book: false, approve: false, spend: SPEND_LIMITS[0] },
      invited: true,
      invitedOn: 'Nov 4',
    },
  ],
  saguaro: [{ id: 'dave', name: 'Dave', lastName: 'McFly', email: 'dave@example.com', role: 'Property manager', perms: ROLE_PERMS['Property manager'] }],
};

export function getPeople(fresh: boolean, homeId: string): Person[] {
  return loadJson<Record<string, Person[]>>('session', key(fresh), {})[homeId] ?? (fresh ? [] : (SAMPLE[homeId] ?? []));
}

export function savePeople(fresh: boolean, homeId: string, people: Person[]) {
  saveJson('session', key(fresh), { ...loadJson<Record<string, Person[]>>('session', key(fresh), {}), [homeId]: people });
  signal.emit();
}

/** Turn off sharing, or the property is sold, made inactive or removed: everyone it's shared with loses access */
export const removeAllPeople = (fresh: boolean, homeId: string) => {
  if (getPeople(fresh, homeId).length) savePeople(fresh, homeId, []);
};
