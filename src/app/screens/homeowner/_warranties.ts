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
  /**
   * Review change: when it ends (YYYY-MM-DD), for one whose start date or length isn't known (e.g. the warranty that
   * came with the appliance); a start date and length win over it
   */
  end?: string;
};

/** "2 years" → months; Lifetime / anything else → null (no end date) */
const monthsOf = (length: string) => {
  const m = /^(\d+)\s*(day|month|year)s?$/i.exec(length.trim());
  if (!m) return null;
  const n = Number(m[1]);
  return m[2].toLowerCase() === 'year' ? n * 12 : m[2].toLowerCase() === 'month' ? n : n / 30;
};

/** When it ends (a Date), or null when it doesn't (Lifetime) or can't be worked out (no start date) */
export function warrantyEnd(w: Pick<Warranty, 'start' | 'length' | 'end'>): Date | null {
  const months = monthsOf(w.length);
  if (!w.start || months === null) return w.end && !/lifetime/i.test(w.length) ? new Date(`${w.end}T12:00:00`) : null;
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

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/**
 * Review change: the warranty that came with an appliance (_item-details.ts, e.g. "Trane" · "Manufacturer · ended Mar
 * 2021") as a Warranty, so it can be viewed and changed like the homeowner's own (id "sample"): Manufacturer →
 * Manufacturer – Standard, Workmanship → Installer (Labor), In-home service stays as typed, a part (Compressor, Motor
 * and basket, Tanks) → Manufacturer – Standard covering Parts, with the part in the terms; its end month → the end date
 * (the month's last day); lifetime → Lifetime.
 */
export function fromSampleWarranty(row: { title: string; meta: string }, docs: string[]): Warranty {
  const [kind, when = ''] = row.meta.split(' · ');
  const m = /(\w{3}) (\d{4})$/.exec(when);
  const mi = m ? MONTHS.indexOf(m[1]) : -1;
  const last = mi >= 0 ? new Date(Number(m![2]), mi + 1, 0) : null;
  const part = !['Manufacturer', 'Extended', 'Workmanship', 'In-home service'].includes(kind);
  return {
    id: 'sample',
    type: kind === 'Workmanship' ? 'Installer' : kind === 'In-home service' ? kind : kind === 'Extended' ? 'Manufacturer – Extended' : 'Manufacturer – Standard',
    provider: row.title,
    start: '',
    length: /lifetime/i.test(when) ? 'Lifetime' : '',
    coverage: kind === 'Workmanship' ? ['Labor'] : part ? ['Parts'] : [],
    policy: '',
    terms: part ? `Covers the ${kind.toLowerCase()}` : '',
    docs,
    files: [],
    links: [],
    ...(last && { end: `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}-${String(last.getDate()).padStart(2, '0')}` }),
  };
}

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
