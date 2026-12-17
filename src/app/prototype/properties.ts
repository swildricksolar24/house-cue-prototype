import type { AccountHome } from '../data/sample';
import { createSignal, loadJson, saveJson } from './store';

/**
 * Review change: the homeowner's properties beyond the sample ones: the ones added with Add Property (Properties page,
 * C95) and what kind each is (Primary Residence, Additional Residence, Short-Term Rental, Long-Term Rental; more than one
 * may apply, but not both rental kinds). Review change: Rental Property is split into Short-Term Rental (like Airbnb:
 * guests, turnovers) and Long-Term Rental (tenants); a type saved as Rental Property reads as Long-Term Rental. Kept
 * for the tab, the new homeowner's apart (cleared with their other keys, newUser.ts). HomeContext lists the added ones
 * after the account's homes.
 */
export const SHORT_TERM_RENTAL = 'Short-Term Rental';
export const LONG_TERM_RENTAL = 'Long-Term Rental';
export const PROPERTY_TYPES = ['Primary Residence', 'Additional Residence', SHORT_TERM_RENTAL, LONG_TERM_RENTAL];
/** Picking one rental kind takes off the other */
export const RENTAL_TYPES = [SHORT_TERM_RENTAL, LONG_TERM_RENTAL];

const addedKey = (fresh: boolean) => (fresh ? 'hc-new-owner-added-homes' : 'hc-owner-added-homes');
const typesKey = (fresh: boolean) => (fresh ? 'hc-new-owner-home-types' : 'hc-owner-home-types');
const signal = createSignal();
export const usePropertiesChanged = () => signal.useChanges();

/** The sample homes' kinds (the caregiver home, Mesa Vista, isn't theirs, so it has none) */
const SAMPLE_TYPES: Record<string, string[]> = {
  palm: ['Primary Residence'],
  // Review change: Saguaro is a second home rented short-term when the family isn't there
  saguaro: ['Additional Residence', 'Short-Term Rental'],
  'pine-ridge': ['Long-Term Rental'],
  'new-home': ['Primary Residence'],
};

export const loadAddedHomes = (fresh: boolean): AccountHome[] => loadJson<AccountHome[]>('session', addedKey(fresh), []);

export const getHomeTypes = (fresh: boolean, homeId: string): string[] =>
  (loadJson<Record<string, string[]>>('session', typesKey(fresh), {})[homeId] ?? SAMPLE_TYPES[homeId] ?? []).map((t) =>
    t === 'Rental Property' ? LONG_TERM_RENTAL : t,
  );

export function setHomeTypes(fresh: boolean, homeId: string, types: string[]) {
  saveJson('session', typesKey(fresh), { ...loadJson<Record<string, string[]>>('session', typesKey(fresh), {}), [homeId]: types });
  signal.emit();
}

/**
 * Review change: Remove Property (a property's Details tab). An added property comes off the added list; one of the
 * sample homes (or the new homeowner's first one) is remembered as removed, so HomeContext leaves it out. Kept for the
 * tab, the new homeowner's apart. There's no undo: to have it back, it's added again as a new property.
 */
const removedKey = (fresh: boolean) => (fresh ? 'hc-new-owner-removed-homes' : 'hc-owner-removed-homes');
export const loadRemovedHomes = (fresh: boolean): string[] => loadJson<string[]>('session', removedKey(fresh), []);
export function removeHome(fresh: boolean, id: string) {
  const added = loadAddedHomes(fresh);
  if (added.some((h) => h.id === id)) saveJson('session', addedKey(fresh), added.filter((h) => h.id !== id));
  else saveJson('session', removedKey(fresh), [...new Set([...loadRemovedHomes(fresh), id])]);
  // An inactive property that's removed is no longer listed as inactive either
  setHomeInactive(fresh, id, null);
}

/**
 * Review change: Mark as Inactive (a property's Details tab): for a home you no longer own or manage but whose records
 * you want to keep. Its records stay (documents can still be added); the agent, reminders and upkeep stop for it, it no
 * longer counts toward your plan, and it's left out of the home pickers and the all-properties pages. Properties lists
 * it under Inactive Properties, where it can be opened and reactivated. Kept for the tab, the new homeowner's apart.
 */
export const INACTIVE_REASONS = ['Sold', 'No longer managing', 'Other'] as const;
export type InactiveReason = (typeof INACTIVE_REASONS)[number];
/**
 * Review change: selling. Sell This Property (Details tab) asks who's buying; the property is then inactive with a
 * pending sale (read-only, documents can still be added, Cancel Sale makes it active again) until the buyer accepts
 * the transfer invite. Then it's transferred: read-only with nothing to add, kept in your records (your invoices and
 * messages for it stay with you), and everyone it was shared with loses access. The buyer gets its records: every job,
 * who did it and when, photos, warranties that transfer, rooms and appliances; not invoices, prices, messages or the
 * seller's personal documents.
 */
export type SaleInfo = { buyer: string; email: string; closing?: string; sent: string; status: 'pending' | 'transferred'; transferredOn?: string; /** the Health Report was shared with the buyer */ healthReport?: boolean };
export type InactiveInfo = { reason: InactiveReason; note?: string; since: string; sale?: SaleInfo };
const inactiveKey = (fresh: boolean) => (fresh ? 'hc-new-owner-inactive-homes' : 'hc-owner-inactive-homes');
export const loadInactiveHomes = (fresh: boolean): Record<string, InactiveInfo> => loadJson<Record<string, InactiveInfo>>('session', inactiveKey(fresh), {});
export function setHomeInactive(fresh: boolean, id: string, info: InactiveInfo | null) {
  const all = { ...loadInactiveHomes(fresh) };
  if (info) all[id] = info;
  else delete all[id];
  saveJson('session', inactiveKey(fresh), all);
  signal.emit();
}

/**
 * Review change: your role at a property: Owner for your own, else the role you were invited with (Co-owner, Caregiver,
 * Property manager, Tenant), from the account's record (the first part of the home's meta). Review change: you no
 * longer pick it yourself (Change Role is gone): the owner sets it on the People tab, and you can leave.
 */
export const getHomeRole = (_fresh: boolean, home: AccountHome): string => home.meta.split(' · ')[0] || 'Owner';

/** Adds a property to the account; its nickname is saved by the caller (homeNickname.ts) */
export function addProperty(fresh: boolean, p: { address: string; address2?: string; city: string; zip: string; types: string[] }): AccountHome {
  const home: AccountHome = {
    id: `home-${Date.now().toString(36)}`,
    address: p.address.trim(),
    ...(p.address2?.trim() ? { address2: p.address2.trim() } : {}),
    city: p.city.trim(),
    zip: p.zip.trim(),
    meta: 'Owner · Free plan · 0 items',
    label: 'Free plan',
  };
  saveJson('session', addedKey(fresh), [...loadAddedHomes(fresh), home]);
  saveJson('session', typesKey(fresh), { ...loadJson<Record<string, string[]>>('session', typesKey(fresh), {}), [home.id]: p.types });
  signal.emit();
  return home;
}
