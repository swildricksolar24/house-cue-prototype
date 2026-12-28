import { proNetworkItems } from '../../components/TabBar/TabBar';

/** The side menu's Your Pro Network items (components/TabBar/TabBar.tsx proNetworkItems) */
export const PRO_NETWORK_KEYS: string[] = proNetworkItems.map((i) => i.key);

/** Review change: a tenant sees Your Pro Network only when their landlord lets them work with pros (the property's rules) */
export { useTenantPros } from '../messages/allowed';
