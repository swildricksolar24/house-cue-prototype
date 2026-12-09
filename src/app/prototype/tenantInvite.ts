import { clearNewUser, NEW_PEOPLE, startNewUser } from './newUser';
import { createSignal, loadJson, saveJson } from './store';
import { setTenantEmergency } from './tenantEmergency';
import { clearTenantRequests } from './tenantRequests';
import { portfolioProperties, type PortfolioProperty, type PropertyTenant, type SampleInvite } from '../data/sample';
import { getAddedProperties, getCompanyName, saveTenant, tenantsOf } from './portfolio';

/**
 * Review change: the landlord → tenant hand-off. When a landlord sends (or resends) a tenant invite on a unit page,
 * that invite becomes "the" tenant invite of the prototype: "Open <name>’s invite" on the unit page shows what the
 * tenant gets (You’re invited → Sign in → Welcome → consents → their Home), and accepting it marks the tenant Active on
 * the landlord's property and unit pages. Until the landlord sends one, it's Marvin Berry's pending invite at
 * 812 S 4th Ave, Tucson (sample data).
 *
 * The tenant you're playing (the persona on the tenant screens) is whoever accepted that invite this visit, or the
 * sample tenant Clara Clayton (1418 E Roosevelt St, Unit A) when no one has. sessionStorage, prototype only.
 */
export type TenantInvite = {
  propertyId: string;
  tenantId: string;
  /** Full name, e.g. Marvin Berry */
  name: string;
  email: string;
  /** Unit name ('A') or '—' for a one-unit home */
  unit: string;
  /** Street address without the city, e.g. 812 S 4th Ave */
  short: string;
  city: string;
  /** ZIP code (review change: full mailing address); missing on invites saved before it was added */
  zip?: string;
  /** Move-in date when the landlord set one (an invite's "Sent …" isn't one) */
  moveIn?: string;
};

const INVITE_KEY = 'hc-tenant-invite';
/**
 * Review change: the new tenant (New tenant on the shortcuts panel) isn't on the landlord's tenant list, so what they save
 * on Access times (C85) is kept here for the visit; cleared when New tenant starts again
 */
const NEW_TENANT_KEY = 'hc-new-tenant-record';
export const getNewTenantRecord = () => loadJson<PropertyTenant | null>('session', NEW_TENANT_KEY, null);
export const saveNewTenantRecord = (t: PropertyTenant | null) => saveJson('session', NEW_TENANT_KEY, t);
const PERSONA_KEY = 'hc-tenant-persona';

const signal = createSignal();
const read = (key: string) => loadJson<TenantInvite | null>('session', key, null);
const write = (key: string, value: TenantInvite | null) => {
  saveJson('session', key, value);
  signal.emit();
};

const allProperties = (): PortfolioProperty[] => [...portfolioProperties, ...getAddedProperties()];

const fromTenant = (p: PortfolioProperty, t: PropertyTenant): TenantInvite => ({
  propertyId: p.id,
  tenantId: t.id,
  name: t.name,
  email: t.email ?? '',
  unit: t.unit,
  short: p.short,
  city: p.city,
  zip: p.zip,
  moveIn: /^[A-Z][a-z]{2} \d/.test(t.since) ? t.since : undefined,
});

/** Marvin Berry's pending invite (812 S 4th Ave) until the landlord sends another one */
function defaultInvite(): TenantInvite {
  const p = portfolioProperties.find((x) => x.id === 'fourth')!;
  return fromTenant(p, p.tenants.find((t) => t.id === 'marvin')!);
}

/** The sample tenant the tenant journey plays when no invite has been accepted */
function defaultPersona(): TenantInvite {
  const p = portfolioProperties.find((x) => x.id === 'roosevelt')!;
  return fromTenant(p, p.tenants.find((t) => t.id === 'clara')!);
}

export function getTenantInvite(): TenantInvite {
  return read(INVITE_KEY) ?? defaultInvite();
}

/** The landlord sent or resent an invite: it's the one "Open <name>’s invite" opens */
export function setTenantInvite(p: PortfolioProperty, t: PropertyTenant) {
  write(INVITE_KEY, fromTenant(p, t));
}

export function getTenantPersona(): TenantInvite {
  return read(PERSONA_KEY) ?? defaultPersona();
}

/**
 * The invited tenant signed in: they're now a tenant of that unit. Marks them Active (joined today) on the landlord's
 * property and unit pages and makes them the tenant the tenant screens show.
 */
export function acceptTenantInvite() {
  const invite = getTenantInvite();
  const p = allProperties().find((x) => x.id === invite.propertyId);
  const t = p && tenantsOf(p).find((x) => x.id === invite.tenantId);
  if (p && t) {
    saveTenant(
      p,
      { ...t, status: 'Active', tone: 'success', since: 'Joined today', mobileMeta: 'Active · joined HouseCue today' },
      false,
    );
  }
  write(PERSONA_KEY, invite);
}

/**
 * Review change: New tenant on the shortcuts panel: Jennifer Parker (prototype/newUser.ts), invited to the vacant
 * Unit 4 at the Pima property. She becomes the tenant the tenant screens show, with nothing reported yet (reset on every
 * click).
 */
export function startNewTenant() {
  // Review change: every click on New tenant starts over: no issues reported, no emergency, no other new user's data
  clearNewUser();
  clearTenantRequests('new-tenant');
  setTenantEmergency(null);
  saveNewTenantRecord(null);
  const p = portfolioProperties.find((x) => x.id === 'pima')!;
  const person = NEW_PEOPLE.tenant;
  const invite: TenantInvite = {
    propertyId: p.id,
    tenantId: 'new-tenant',
    name: `${person.firstName} ${person.lastName}`,
    email: person.email,
    unit: '4',
    short: p.short,
    city: p.city,
    zip: p.zip,
  };
  write(INVITE_KEY, invite);
  write(PERSONA_KEY, invite);
  startNewUser('tenant');
}

/** Tenant Demo: Marvin Berry, who joined from Mesa Verde Holdings' invite to 812 S 4th Ave (Active on the landlord side) */
export function signInTenantDemo() {
  // Review change: signing in as the Tenant Demo ends a new tenant
  clearNewUser();
  write(INVITE_KEY, defaultInvite());
  acceptTenantInvite();
}

/** Play the tenant screens as someone else (Marty opening the rental he joined from Choose an account) */
export function playTenantAs(p: TenantInvite) {
  write(PERSONA_KEY, p);
}

/** Review change: the second line of a US mailing address, e.g. "Phoenix, AZ 85006" (all sample rentals are in Arizona) */
export const cityLine = (i: TenantInvite) => `${i.city}, AZ${i.zip ? ` ${i.zip}` : ''}`;

/** "Marvin Berry" → "Marvin" */
export const firstName = (name: string) => name.split(' ')[0];

/** "812 S 4th Ave" or "1418 E Roosevelt St, Unit A" */
export const rentalLabel = (i: TenantInvite) => (i.unit && i.unit !== '—' ? `${i.short}, Unit ${i.unit}` : i.short);

/** The invite as the You’re invited dialog and Sign in show it (same shape as the sample invites) */
export function tenantInviteDetails(i: TenantInvite = getTenantInvite()): SampleInvite {
  const company = getCompanyName();
  const place = `${rentalLabel(i)}, ${i.city}`;
  return {
    role: 'tenant',
    from: company,
    description: `${company} (your landlord) invited you to HouseCue for your rental.`,
    place,
    placeMeta: 'Your role: Tenant · invite sent today · never expires',
    roleLabel: 'Tenant',
    can: ['Report an issue with photos, video or voice', 'Set when pros can visit', 'Follow your repairs'],
    needsLabel: 'Your landlord handles',
    needsOk: ['Booking and paying pros', 'Approving quotes'],
    spend: '$0 · your landlord pays for repairs',
    signInTitle: `Sign in to join your rental at ${rentalLabel(i)}`,
    account: { id: `tenant-${i.propertyId}-${i.tenantId}`, title: rentalLabel(i), meta: `Tenant · ${i.city} · managed by ${company}` },
    properties: [{ address: rentalLabel(i), city: i.city, meta: `Tenant · managed by ${company}`, screen: 'C84' }],
  };
}

/** The tenant invite and the tenant you're playing; re-render when either changes */
export function useTenantInvite() {
  signal.useChanges();
  return { invite: getTenantInvite(), persona: getTenantPersona() };
}
