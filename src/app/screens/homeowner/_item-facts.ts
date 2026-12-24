import type { HomeItem } from '../../data/sample';
import { BRANDS } from './_appliance-options';
import { applyDocEdits } from './_doc-edits';
import { itemDetails } from './_item-details';
import { isAddedItem, loadItemExtras } from './_items';
import { fromSampleWarranty, warrantyActive, warrantyEnds, type Warranty } from './_warranties';

/** Review change: an appliance's facts, worked out once for its page (C23) and its flyout (_appliance-flyout.tsx). Not a screen. */

/** Review change: the brand in "<brand> <model>" (a known brand, else the first word), and the model without it */
const brandOf = (full: string) => BRANDS.find((b) => b !== 'Other' && (full === b || full.startsWith(`${b} `))) ?? full.split(' ')[0] ?? '';
const withoutBrand = (full: string, brand: string) => (brand && (full === brand || full.startsWith(`${brand} `)) ? full.slice(brand.length).trim() : full);

/** Its brand and model, apart ('' when not known) */
export function brandAndModel(fresh: boolean, item: HomeItem): { brand: string; model: string } {
  const blank = fresh && !isAddedItem(item);
  const details = fresh ? undefined : itemDetails[item.id];
  const extras = loadItemExtras(fresh, item.id);
  const full = blank || item.model === 'Not added' ? '' : item.model;
  const brand = blank ? '' : (extras.brand ?? details?.brand ?? brandOf(full));
  return { brand, model: extras.brand === undefined && extras.model === undefined && details?.model ? details.model : withoutBrand(full, brand) };
}

/** How old something from that year is (the sample's ages count to 2025, as data/sample.ts itemAge) */
export const ageOf = (year: number) => Math.max(0, 2025 - year);
export const yearsOld = (year: number) => {
  const n = ageOf(year);
  return n === 0 ? 'Under a year old' : `${n} ${n === 1 ? 'year' : 'years'} old`;
};

/** The warranty that came with the appliance, in the same shape as the homeowner's own (its documents are the appliance's warranty documents) */
export function sampleWarrantyOf(fresh: boolean, id: string): Warranty | null {
  const details = fresh ? undefined : itemDetails[id];
  return details ? fromSampleWarranty(details.warranty, applyDocEdits(details.documents).filter((d) => d.tag === 'Warranty').map((d) => d.title)) : null;
}

/** Every warranty it has: the homeowner's own first, then the one that came with it unless it was changed or removed */
export function warrantiesOf(fresh: boolean, id: string): Warranty[] {
  const extras = loadItemExtras(fresh, id);
  const own = extras.warranties ?? [];
  const came = extras.sampleWarrantyRemoved || own.some((w) => w.id === 'sample') ? null : sampleWarrantyOf(fresh, id);
  return [...own, ...(came ? [came] : [])];
}

/** "Active until Jun 2026" ("Active (lifetime)" when it doesn't end), else "Inactive, expired Mar 2021" */
export function warrantyLine(all: Warranty[]): string {
  const on = all.find(warrantyActive);
  if (on) {
    const ends = warrantyEnds(on);
    return ends === 'Never' ? 'Active (lifetime)' : ends === '—' ? 'Active' : `Active until ${ends}`;
  }
  return all[0] ? `Inactive, expired ${warrantyEnds(all[0])}` : 'Not added';
}
