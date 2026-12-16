import { useSyncExternalStore } from 'react';
import { createSignal, loadText, saveText } from './store';

/**
 * Review change: how the web side menu shows, remembered on this browser (Settings → Appearance → Side menu):
 * - open: full width with labels (default)
 * - collapsed: icons only
 * - hover: icons only, and it slides open over the page while the pointer is on it (or keyboard focus is in it)
 * The menu's panel button and the [ key switch between open and collapsed (from hover, they keep it open).
 */
export type SideNavMode = 'open' | 'collapsed' | 'hover';

export const SIDE_NAV_MODES: { value: SideNavMode; label: string }[] = [
  { value: 'open', label: 'Always open' },
  { value: 'collapsed', label: 'Collapsed' },
  { value: 'hover', label: 'Expand on hover' },
];

const KEY = 'hc-side-nav-mode';
/** The earlier on/off key (the menu's first collapse button), read once so a folded menu stays folded */
const OLD_KEY = 'hc-side-nav-collapsed';
const signal = createSignal();

export function getSideNavMode(): SideNavMode {
  const v = loadText('local', KEY);
  if (v === 'open' || v === 'collapsed' || v === 'hover') return v;
  return loadText('local', OLD_KEY) === '1' ? 'collapsed' : 'open';
}

export function setSideNavMode(mode: SideNavMode) {
  saveText('local', KEY, mode);
  saveText('local', OLD_KEY, null);
  signal.emit();
}

/** The panel button and the [ key: open ↔ collapsed; from hover, open */
export const toggleSideNav = () => setSideNavMode(getSideNavMode() === 'open' ? 'collapsed' : 'open');

export function useSideNavMode(): SideNavMode {
  return useSyncExternalStore(signal.subscribe, getSideNavMode);
}
