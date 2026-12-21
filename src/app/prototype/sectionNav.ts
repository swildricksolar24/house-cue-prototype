import { useSyncExternalStore } from 'react';
import { createSignal, loadText, saveText } from './store';

/**
 * Review change: inside a section (a property, Find a Pro, Settings, the pro's Jobs, Earnings or Account) there are two
 * side menus, and only one is open at a time: the section's (default; the main menu is folded to its icons), the main
 * one (the section's folded), or neither (both folded; the default under 1280px wide). Each menu's panel button opens it, folding the other, or folds
 * it; [ is the main menu's and ] the section's. Kept for the visit.
 */
export type SectionFocus = 'section' | 'main' | 'none';
const KEY = 'hc-section-focus';
const signal = createSignal();

/** Review change: under 1280px wide both menus start folded to their icons, so the page keeps its room */
const NARROW = '(max-width: 1279px)';
const narrow = () => typeof window !== 'undefined' && window.matchMedia(NARROW).matches;

export function getSectionFocus(): SectionFocus {
  const v = loadText('session', KEY);
  return v === 'main' || v === 'none' || v === 'section' ? v : narrow() ? 'none' : 'section';
}
const set = (f: SectionFocus) => {
  saveText('session', KEY, f);
  signal.emit();
};
export const toggleMainMenu = () => set(getSectionFocus() === 'main' ? 'none' : 'main');
export const toggleSectionMenu = () => set(getSectionFocus() === 'section' ? 'none' : 'section');

// Until a menu button is used, the default follows the window's width
const subscribe = (fn: () => void) => {
  const off = signal.subscribe(fn);
  const mq = window.matchMedia(NARROW);
  mq.addEventListener('change', fn);
  return () => {
    off();
    mq.removeEventListener('change', fn);
  };
};
export function useSectionFocus(): SectionFocus {
  return useSyncExternalStore(subscribe, getSectionFocus);
}
