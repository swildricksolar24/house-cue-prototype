import { getActiveUser } from '../prototype/journeys';
import { isNewUser } from '../prototype/newUser';
import { getAddedProperties, withoutRemoved, tenantsOf } from '../prototype/portfolio';
import { getTenantPersona, type TenantInvite } from '../prototype/tenantInvite';
import { portfolioProperties } from '../data/sample';
import type { LinkTarget } from '../screens/homeowner/_linked-docs';
import { isLandlordId, jobPlaceLabel, LANDLORD, NEW_LANDLORD, unitPlace } from './rentalSample';
import { openConvoDock } from './dockStore';
import { chatsFor, ensureConvo, OWNER, PARTIES, PRO, registerParty } from './store';

/**
 * Who Messages is for right now (by the user in the address), and the ways a landlord or tenant opens a chat from another
 * page: the landlord's chat with a tenant, the tenant's with their landlord, and either's with a pro on a project. Each
 * opens docked on the page (ConvoDock.tsx). Not a screen.
 */
export function currentViewer(): string {
  switch (getActiveUser()) {
    case 'pro':
      return PRO;
    case 'landlord':
      return isNewUser('landlord') ? NEW_LANDLORD : LANDLORD;
    case 'tenant':
      return getTenantPersona().tenantId;
    default:
      return OWNER;
  }
}

/** The landlord of the tenant being played: the one they already have a chat with, else the sample landlord */
export const landlordOf = (tenantId: string) =>
  chatsFor(tenantId)
    .find((c) => c.kind === 'rental')
    ?.members.map((m) => m.id)
    .find((id) => id !== tenantId && isLandlordId(id)) ?? LANDLORD;

export type Renter = { id: string; name: string; place: string };
/** Everyone renting from the landlord, by property (invited ones too) */
export function rentersOf(landlord: string): Renter[] {
  const properties = withoutRemoved([...(landlord === NEW_LANDLORD ? [] : portfolioProperties), ...getAddedProperties()]);
  return properties.flatMap((p) => tenantsOf(p).filter((t) => t.name !== 'No tenant').map((t) => ({ id: t.id, name: t.name, place: unitPlace(p.short, t.unit) })));
}
/** The tenants at a project's place ("1418 E Roosevelt · A"; no unit: everyone in the building) */
export function rentersAt(landlord: string, jobProperty: string): Renter[] {
  const place = jobPlaceLabel(jobProperty);
  return rentersOf(landlord).filter((r) => r.place === place || r.place.startsWith(`${place}, Unit `));
}

const project = (id: string, label: string): LinkTarget => ({ kind: 'job', id, label });
type About = { job?: { id: string; title: string }; title?: string; opening?: { from: string; text: string }; /** A conversation of its own */ fresh?: boolean };

/** The landlord's conversation with a tenant, about a project or whatever they last wrote about */
export function landlordTenantConvo(landlord: string, renter: Renter, { job, title, opening, fresh }: About = {}) {
  registerParty(renter.id, { name: renter.name, role: 'tenant', sub: `Tenant · ${renter.place}` });
  return ensureConvo({ kind: 'rental', people: [landlord, renter.id], title: job?.title ?? title ?? 'General', property: renter.place, job: job && project(job.id, job.title), opening, fresh });
}
export function messageTenant(landlord: string, renter: Renter, about?: About) {
  const { chatId, convoId } = landlordTenantConvo(landlord, renter, about);
  openConvoDock(chatId, convoId);
}

const renterOf = (me: TenantInvite): Renter => ({ id: me.tenantId, name: me.name, place: unitPlace(me.short, me.unit) });
/** The tenant's conversation with their landlord */
export const tenantLandlordConvo = (me: TenantInvite, about?: About) => landlordTenantConvo(landlordOf(me.tenantId), renterOf(me), about);
export function messageLandlord(me: TenantInvite, about?: About) {
  const { chatId, convoId } = tenantLandlordConvo(me, about);
  openConvoDock(chatId, convoId);
}

/** A pro by the name on a project ("Bluequail Air" is Bluequail Air Service); one not met yet is added for the visit */
function proId(name: string): string {
  const known = Object.entries(PARTIES).find(([, p]) => p.role === 'pro' && (p.name.startsWith(name) || name.startsWith(p.name)));
  if (known) return known[0];
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  registerParty(id, { name, role: 'pro', sub: 'Pro' });
  return id;
}
/** The landlord's or the tenant's conversation with the pro on a project. A tenant's is about the visit: no price in it */
export function messagePro(viewer: string, pro: string, job: { id: string; title: string }, property: string) {
  const { chatId, convoId } = ensureConvo({ kind: 'pro', people: [viewer, proId(pro)], title: job.title, property, job: project(job.id, job.title), status: isLandlordId(viewer) ? 'hired' : 'open' });
  openConvoDock(chatId, convoId);
}
