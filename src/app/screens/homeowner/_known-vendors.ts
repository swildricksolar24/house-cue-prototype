import { HIRED, PROS, favorites } from './_find-pro-views';
import { OWNER_PAST_JOBS } from './_tenant-jobs';
import { proDetails } from './_project-data';

/**
 * Review change (Add Project): the vendors to choose from by name: the ones you've worked with or starred first, then the
 * rest on HouseCue. Used by Add Project (the vendor you're working with) and Request Quotes (Vendors I Choose). A new
 * homeowner has worked with none, so only the ones on HouseCue.
 */
export type KnownVendor = { name: string; trade: string; note: string; yours: boolean };

export function knownVendors(fresh: boolean): KnownVendor[] {
  const out = new Map<string, KnownVendor>();
  const add = (name: string, trade: string, note: string, yours: boolean) => {
    if (!out.has(name)) out.set(name, { name, trade, note, yours });
  };
  if (!fresh) {
    for (const h of HIRED) add(PROS[h.pro].name, PROS[h.pro].trade, 'Worked with you', true);
    for (const j of OWNER_PAST_JOBS) if (j.vendor && j.vendor !== 'You') add(j.vendor, proDetails(j.vendor).trade, 'Worked with you', true);
    for (const id of favorites()) if (PROS[id]) add(PROS[id].name, PROS[id].trade, 'Favorite', true);
  }
  for (const p of Object.values(PROS)) add(p.name, p.trade, `★ ${proDetails(p.name).rating} on HouseCue`, false);
  return [...out.values()];
}

/** The list's options: "HVAC · Worked with you" under each name */
export const vendorOptions = (fresh: boolean) => knownVendors(fresh).map((v) => ({ value: v.name, label: v.name, detail: `${v.trade} · ${v.note}` }));

/** The project category a vendor's trade belongs to ('' when there's none for it) */
export const categoryOf = (trade?: string) => (!trade ? '' : /hvac|heating/i.test(trade) ? 'HVAC' : /pool|garage|lock|home services/i.test(trade) ? '' : trade);
