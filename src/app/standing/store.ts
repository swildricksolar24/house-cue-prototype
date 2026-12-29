import type { WorkSection } from '../screens/homeowner/_project-state';
import { createSignal, loadJson, saveJson } from '../prototype/store';

/**
 * Review change (where a quote stands): what both sides keep about a quote for the visit (sessionStorage): the quote the
 * sample pro sent from their quote page (V10), by the request's record id, and how often a homeowner has opened each
 * vendor's quote, by the request's number (Q-####). Why a homeowner turned a quote down is in feedback.ts.
 */

/** The pro the prototype signs in as (messages/store.ts PRO) */
export const PRO_NAME = 'Copperwick Pipe Co.';

export type SentQuote = {
  /** How they'd split the work for review and payment; none is one payment at the end */
  sections?: WorkSection[];
  price: number;
  lines: { label: string; amount: number }[];
  includes: string[];
  excludes: string[];
  earliest: string;
  warranty: string;
  warrantyMonths: number;
  note?: string;
  /** The price before this one, when it was changed */
  from?: number;
};

const QUOTES = 'hc-pro-quotes';
const VIEWS = 'hc-quote-views';
const signal = createSignal();
export const useStandingChanged = signal.useChanges;

const quotes = () => loadJson<Record<string, SentQuote>>('session', QUOTES, {});
export const sentQuote = (id: string): SentQuote | undefined => quotes()[id];
export function saveSentQuote(id: string, q: SentQuote) {
  saveJson('session', QUOTES, { ...quotes(), [id]: q });
  signal.emit();
}

type Views = Record<string, Record<string, { n: number; at: number }>>;
/** Q-3109, the water heater flush: the homeowner had opened these before today */
const SAMPLE: Record<string, Record<string, number>> = { 'Q-3109': { copperwick: 3, valley: 1 } };
const views = () => loadJson<Views>('session', VIEWS, {});
export const viewsOf = (ref: string | undefined, vendor: string): { n: number; today: boolean } => {
  const v = ref ? views()[ref]?.[vendor] : undefined;
  return { n: (SAMPLE[ref ?? '']?.[vendor] ?? 0) + (v?.n ?? 0), today: !!v };
};
/** The homeowner opened a vendor's quote. Opening it again right away is the same look */
export function recordView(ref: string, vendor: string) {
  const all = views();
  const was = all[ref]?.[vendor];
  if (was && Date.now() - was.at < 3000) return;
  saveJson('session', VIEWS, { ...all, [ref]: { ...all[ref], [vendor]: { n: (was?.n ?? 0) + 1, at: Date.now() } } });
  signal.emit();
}
