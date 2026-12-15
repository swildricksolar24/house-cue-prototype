/**
 * Review change: the warranties added on an appliance's Warranty tab (Add Warranty, _add-warranty-dialog.tsx): who gives
 * it and what kind, how long it runs, what it covers, its terms, and the documents, files and web links that go with it.
 * Kept with the item's other extras (_items.ts). Not a screen.
 */
export const WARRANTY_TYPES = ['Manufacturer – Standard', 'Manufacturer – Extended', 'Installer', 'Home Warranty', 'Other'];
export const WARRANTY_LENGTHS = ['90 days', '1 year', '2 years', '3 years', '5 years', '10 years', 'Lifetime', 'Other'];
export const COVERAGE = ['Parts', 'Labor', 'Full Replacement', 'Service Calls', 'Major Components Only', 'Accidental Damage'];

export type WarrantyFile = { name: string; size: string };
export type Warranty = {
  id: string;
  type: string;
  provider: string;
  /** YYYY-MM-DD, or '' */
  start: string;
  length: string;
  coverage: string[];
  policy: string;
  terms: string;
  /** Titles of the item's documents it's linked to */
  docs: string[];
  files: WarrantyFile[];
  links: string[];
};

/** "2 years" → months; Lifetime / anything else → null (no end date) */
const monthsOf = (length: string) => {
  const m = /^(\d+)\s*(day|month|year)s?$/i.exec(length.trim());
  if (!m) return null;
  const n = Number(m[1]);
  return m[2].toLowerCase() === 'year' ? n * 12 : m[2].toLowerCase() === 'month' ? n : n / 30;
};

/** When it ends (a Date), or null when it doesn't (Lifetime) or can't be worked out (no start date) */
export function warrantyEnd(w: Pick<Warranty, 'start' | 'length'>): Date | null {
  const months = monthsOf(w.length);
  if (!w.start || months === null) return null;
  const d = new Date(`${w.start}T12:00:00`);
  if (months < 1) d.setDate(d.getDate() + Math.round(months * 30));
  else d.setMonth(d.getMonth() + months);
  return d;
}

const monthYear = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

/** The Ends column: "Jun 2027", "Never" (Lifetime) or "—" */
export const warrantyEnds = (w: Warranty) => {
  const end = warrantyEnd(w);
  return end ? monthYear(end) : /lifetime/i.test(w.length) ? 'Never' : '—';
};

export const warrantyActive = (w: Warranty) => {
  const end = warrantyEnd(w);
  return !end || end.getTime() >= Date.now();
};

/** "Installer · Parts and Labor · 2 files · 1 link" */
export const warrantySummary = (w: Warranty) => {
  const attached = w.docs.length + w.files.length;
  return [
    w.type,
    w.coverage.join(', '),
    attached ? `${attached} ${attached === 1 ? 'file' : 'files'}` : '',
    w.links.length ? `${w.links.length} ${w.links.length === 1 ? 'link' : 'links'}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
};
