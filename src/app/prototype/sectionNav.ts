import { useSyncExternalStore } from 'react';
import { createSignal, loadText, saveText } from './store';

/**
 * Review change: inside a section (a property, Find a Pro, Settings, the pro's Jobs, Earnings or Account) there are two
 * side menus, and only one is open at a time: the section's (default; the main menu is folded to its icons), the main
 * one (the section's folded), or neither (both folded). Each menu's panel button opens it, folding the other, or folds
 * it; [ is the main menu's and ] the section's. Kept for the visit.
 */
export type SectionFocus = 'section' | 'main' | 'none';
const KEY = 'hc-section-focus';
const signal = createSignal();

export function getSectionFocus(): SectionFocus {
  const v = loadText('session', KEY);
  return v === 'main' || v === 'none' ? v : 'section';
}
const set = (f: SectionFocus) => {
  saveText('session', KEY, f);
  signal.emit();
};
export const toggleMainMenu = () => set(getSectionFocus() === 'main' ? 'none' : 'main');
export const toggleSectionMenu = () => set(getSectionFocus() === 'section' ? 'none' : 'section');

export function useSectionFocus(): SectionFocus {
  return useSyncExternalStore(signal.subscribe, getSectionFocus);
}
