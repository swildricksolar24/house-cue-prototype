import { currentHomeNow, useCurrentHome } from './HomeContext';
import { isNewUser, useNewUser } from './newUser';
import { createSignal, loadJson, saveJson } from './store';

/**
 * Review change: a home's nickname, set on My Home's Property tab (C95). When it's set it takes the place of the address
 * that sits under a page's title (Dashboard, My Home, Room detail, Money saved) and in the phone's home header; blank, the
 * address shows as before. Kept per home for the tab; the new homeowner's is cleared with their other keys (newUser.ts).
 */
const KEY = 'hc-owner-home-nicknames';
const NEW_KEY = 'hc-new-owner-nickname';
/** Review change: the new homeowner's other properties (Add Property) keep theirs per property */
const NEW_MAP_KEY = 'hc-new-owner-home-nicknames';
const signal = createSignal();

export function getNickname(fresh: boolean, homeId: string): string {
  if (fresh && homeId !== 'new-home') return loadJson<Record<string, string>>('session', NEW_MAP_KEY, {})[homeId] ?? '';
  if (fresh) return loadJson<string>('session', NEW_KEY, '');
  return loadJson<Record<string, string>>('session', KEY, {})[homeId] ?? '';
}

export function setNickname(fresh: boolean, homeId: string, name: string) {
  const value = name.trim();
  if (fresh && homeId !== 'new-home') saveJson('session', NEW_MAP_KEY, { ...loadJson<Record<string, string>>('session', NEW_MAP_KEY, {}), [homeId]: value });
  else if (fresh) saveJson('session', NEW_KEY, value || null);
  else saveJson('session', KEY, { ...loadJson<Record<string, string>>('session', KEY, {}), [homeId]: value });
  signal.emit();
}

/** The current home's nickname ('' when none); re-renders when it changes */
export function useHomeNickname(): string {
  signal.useChanges();
  const { home } = useCurrentHome();
  const fresh = useNewUser() === 'homeowner';
  return getNickname(fresh, home.id);
}

/** Review change: a property's name: its nickname, else its street address */
export const propertyName = (fresh: boolean, home: { id: string; address: string }) => getNickname(fresh, home.id) || home.address;

/** The current property's name (re-renders when a nickname changes) */
export function usePropertyName(): string {
  signal.useChanges();
  const { home } = useCurrentHome();
  return propertyName(useNewUser() === 'homeowner', home);
}

/** The current property's name outside a component (breadcrumb builders) */
export const propertyNameNow = () => propertyName(isNewUser('homeowner'), currentHomeNow());

/** Review change: breadcrumbs name the current property by its street address (the page title shows its nickname) */
export function usePropertyAddress(): string {
  return useCurrentHome().home.address;
}
export const propertyAddressNow = () => currentHomeNow().address;
