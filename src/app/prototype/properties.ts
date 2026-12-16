import type { AccountHome } from '../data/sample';
import { createSignal, loadJson, saveJson } from './store';

/**
 * Review change: the homeowner's properties beyond the sample ones: the ones added with Add Property (Properties page,
 * C95) and what kind each is (Primary Residence, Additional Residence, Rental Property; more than one may apply). Kept
 * for the tab, the new homeowner's apart (cleared with their other keys, newUser.ts). HomeContext lists the added ones
 * after the account's homes.
 */
export const PROPERTY_TYPES = ['Primary Residence', 'Additional Residence', 'Rental Property'];

const addedKey = (fresh: boolean) => (fresh ? 'hc-new-owner-added-homes' : 'hc-owner-added-homes');
const typesKey = (fresh: boolean) => (fresh ? 'hc-new-owner-home-types' : 'hc-owner-home-types');
const signal = createSignal();
export const usePropertiesChanged = () => signal.useChanges();

/** The sample homes' kinds (the caregiver home, Mesa Vista, isn't theirs, so it has none) */
const SAMPLE_TYPES: Record<string, string[]> = {
  palm: ['Primary Residence'],
  saguaro: ['Additional Residence'],
  'pine-ridge': ['Rental Property'],
  'new-home': ['Primary Residence'],
};

export const loadAddedHomes = (fresh: boolean): AccountHome[] => loadJson<AccountHome[]>('session', addedKey(fresh), []);

export const getHomeTypes = (fresh: boolean, homeId: string): string[] =>
  loadJson<Record<string, string[]>>('session', typesKey(fresh), {})[homeId] ?? SAMPLE_TYPES[homeId] ?? [];

export function setHomeTypes(fresh: boolean, homeId: string, types: string[]) {
  saveJson('session', typesKey(fresh), { ...loadJson<Record<string, string[]>>('session', typesKey(fresh), {}), [homeId]: types });
  signal.emit();
}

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
