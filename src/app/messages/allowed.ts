import { getActiveUser } from '../prototype/journeys';
import { getPropertyRules, useCompanyName } from '../prototype/portfolio';
import { useTenantInvite, type TenantInvite } from '../prototype/tenantInvite';
import { sideOf, type Chat } from './store';

/**
 * Tenants and pros: a tenant can message the pros coming to their home (and see Your Pro Network) only while their
 * landlord allows it, in the property's rules (Work with pros, screens/homeowner/_property-rules-panel.tsx; a unit's own
 * rules win over the property's). It's on until the landlord turns it off.
 */
export const allowsPros = (me: Pick<TenantInvite, 'propertyId' | 'unit'>) =>
  (getPropertyRules(`${me.propertyId}:${me.unit}`) ?? getPropertyRules(me.propertyId))?.tenantPros ?? true;

export function useTenantPros(): boolean {
  const { persona } = useTenantInvite();
  // Re-renders when the landlord saves the rules
  useCompanyName();
  return allowsPros(persona);
}

/** Why a chat can't be written in, for the person reading it */
export function useChatLocked(chat: Chat, viewer: string): string | undefined {
  const allowed = useTenantPros();
  const company = useCompanyName();
  if (getActiveUser() !== 'tenant' || sideOf(viewer) !== 'tenant' || chat.kind !== 'pro' || allowed) return undefined;
  return `${company} has turned off messages between tenants and pros. You can still read this chat; message ${company} about the visit instead.`;
}
