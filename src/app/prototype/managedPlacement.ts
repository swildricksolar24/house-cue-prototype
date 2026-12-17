import { createSignal, loadText, saveText } from './store';

/**
 * Review change: where a property manager keeps the properties they were invited to manage. Accepting a property
 * manager invite (Choose an account, /accounts) asks: under your own account (they're listed under Shared in the
 * account switcher) or under one of your Pro businesses, if it's a property management business on HouseCue (listed
 * under that business, in Pro). Prototype: one invite has this choice, Biff Tannen's rentals (the 'landlord' sample
 * invite, Mesa Verde Holdings). Kept for the tab.
 * Value: 'personal', or the Pro business's id ('pro' for the person's own Pro business, else an added account's id).
 */
const KEY = 'hc-managed-placement';
const signal = createSignal();
export const useManagedPlacement = () => {
  signal.useChanges();
  return loadText('session', KEY);
};
export const getManagedPlacement = () => loadText('session', KEY);
export function setManagedPlacement(where: string | null) {
  saveText('session', KEY, where);
  signal.emit();
}
