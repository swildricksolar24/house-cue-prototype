import { proNetworkItems } from '../../components/TabBar/TabBar';
import { createSignal, loadText, saveText } from '../prototype/store';

/** The side menu's Your Pro Network items (components/TabBar/TabBar.tsx proNetworkItems) */
export const PRO_NETWORK_KEYS: string[] = proNetworkItems.map((i) => i.key);

/**
 * Review change: a tenant sees Your Pro Network only when their landlord lets them work with pros. The sample tenant's
 * landlord allows it; there's no landlord switch for it yet, so this is the prototype's stand-in, kept for the visit.
 */
const KEY = 'hc-tenant-pros';
const signal = createSignal();

export function setTenantPros(on: boolean) {
  saveText('session', KEY, on ? '1' : '0');
  signal.emit();
}

export function useTenantPros(): boolean {
  signal.useChanges();
  return loadText('session', KEY) !== '0';
}
