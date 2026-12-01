import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { portfolioProperties, type PropertyTenant } from '../../data/sample';
import { getAddedProperties, saveTenant, tenantsOf } from '../../prototype/portfolio';
import type { TenantInvite } from '../../prototype/tenantInvite';
import { jobPlace, portfolioJobs, type Stage } from './_jobs';

/**
 * Review change: what a tenant sees of the landlord's jobs on their unit (tenant Home, C84). The same jobs as the
 * landlord's Jobs page and property pages, filtered to the tenant's rental (their unit, plus building-wide upkeep),
 * with a tenant's wording for each status. Status only: no costs, quotes or invoices (#189).
 */
export type TenantJob = { id: string; title: string; status: string; tone: StatusTone; next: string; kind: 'open' | 'visit' | 'closed' };

const TENANT_STATUS: Record<Stage, { label: string; tone: StatusTone; kind: TenantJob['kind'] }> = {
  approval: { label: 'With your landlord', tone: 'warning', kind: 'open' },
  'quotes-ready': { label: 'Getting quotes', tone: 'info', kind: 'open' },
  quoting: { label: 'Getting quotes', tone: 'info', kind: 'open' },
  'waiting-tenant': { label: 'Waiting on you', tone: 'warning', kind: 'open' },
  'needs-access': { label: 'Pro needs access', tone: 'warning', kind: 'visit' },
  scheduled: { label: 'Visit booked', tone: 'info', kind: 'visit' },
  'in-progress': { label: 'Pro on site', tone: 'info', kind: 'visit' },
  'sign-off': { label: 'Confirm it’s fixed', tone: 'warning', kind: 'open' },
  planned: { label: 'Upkeep visit', tone: 'neutral', kind: 'visit' },
  overdue: { label: 'Upkeep visit', tone: 'neutral', kind: 'visit' },
  done: { label: 'Done', tone: 'success', kind: 'closed' },
  disputed: { label: 'Being sorted out', tone: 'neutral', kind: 'closed' },
  declined: { label: 'Not covered', tone: 'neutral', kind: 'closed' },
};

/** The next-step line: a request waiting on the landlord shows how long ago it was reported ("26 h" → "Reported 26 h ago") */
const nextLine = (stage: Stage, when: string) =>
  // Tenants never see payments: "Paid Nov 12" reads "Fixed Nov 12"
  stage === 'approval' && /^\d+ ?(h|d|m)/.test(when) ? `Reported ${when} ago` : when.replace(/^Paid /, 'Fixed ');

export function tenantJobs(persona: TenantInvite): TenantJob[] {
  const order: TenantJob['kind'][] = ['open', 'visit', 'closed'];
  // Within a group, what needs the tenant first (a pro who couldn't get in, a request waiting on them)
  const urgent = (s: string) => (/needs access|Waiting on you|Confirm/.test(s) ? 0 : 1);
  return portfolioJobs()
    .filter((j) => {
      const { street, unit } = jobPlace(j.property);
      const sameBuilding = persona.short === street || persona.short.startsWith(`${street} `);
      // A unit's own jobs, plus building-wide upkeep (no unit); a one-unit home's jobs have no unit
      return sameBuilding && (!unit || unit === persona.unit);
    })
    .map((j) => {
      const s = TENANT_STATUS[j.stage];
      return { id: j.id, title: j.title, status: s.label, tone: s.tone, next: nextLine(j.stage, j.when), kind: s.kind };
    })
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || urgent(a.status) - urgent(b.status));
}

const personaProperty = (persona: TenantInvite) => [...portfolioProperties, ...getAddedProperties()].find((x) => x.id === persona.propertyId);

/** The tenant's own record on the landlord's side (access windows, move-in), with this visit's changes */
export function personaTenant(persona: TenantInvite): PropertyTenant | undefined {
  const p = personaProperty(persona);
  return p ? tenantsOf(p).find((t) => t.id === persona.tenantId) : undefined;
}

/** Review change: the tenant saved Access windows (C85): their Home, Account and the landlord's unit page show it */
export function savePersonaTenant(persona: TenantInvite, changes: Partial<PropertyTenant>) {
  const p = personaProperty(persona);
  const t = personaTenant(persona);
  if (p && t) saveTenant(p, { ...t, ...changes }, false);
}
