import { useSyncExternalStore } from 'react';
import { useNewUser } from './newUser';
import { createSignal, loadText, saveText } from './store';

/**
 * Review change: Explainer mode (docs/screens.md). When it's on, short snippets across the app say what a page, card or
 * field is for (not how to use it): `explainers.ts` holds the words, `shells/Explainer.tsx` shows them. Turned on and off
 * only with Explainer Mode in the account drop-down (shells/AccountSwitcher.tsx). Remembered for the visit (a test profile starts afresh); until it's set, it's on for the new users
 * (prototype/newUser.ts) and off for the others. In the product it would be an account setting.
 */
const KEY = 'hc-explainer-mode';
const signal = createSignal();
let saved = loadText('session', KEY);

export function setExplainerMode(on: boolean) {
  saved = on ? '1' : '0';
  saveText('session', KEY, saved);
  signal.emit();
}

export function useExplainerMode(): boolean {
  const newUser = useNewUser();
  const value = useSyncExternalStore(signal.subscribe, () => saved, () => null);
  return value === null ? !!newUser : value === '1';
}
