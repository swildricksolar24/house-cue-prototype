import { getActiveUser } from './journeys';
import { isNewUser } from './newUser';
import type { QuoteUnit } from './ownerJobs';
import { createSignal, loadJson, saveJson } from './store';

/**
 * Review change (your usual quote choices): what every new Request Quotes starts with: how many quotes, how soon, your
 * top 3 (or more) and who handles it. Kept in Settings (Quotes); Agent Preferences, Agent budget and a property's Settings tab
 * change the same ones. Each quote keeps its own copy, so changing one doesn't change the other. When you're home is
 * its own setting (availability.ts). Kept for the visit (sessionStorage, prototype only).
 */
export type QuoteDefaults = {
  /** How many quotes you want, 1 to MAX_QUOTES */
  count: number;
  /** At least three of QUOTE_FACTORS, in order; empty until they're picked */
  top: string[];
  /** Your agent handles it; false: you do */
  agent: boolean;
  /** Get Quotes Within: 0 = 24 hours, 1 = 12, 2 = 48; `within` (your own number) wins over it */
  window: number;
  within?: { n: number; unit: QuoteUnit };
};

export const MAX_QUOTES = 5;
const START: QuoteDefaults = { count: 5, top: [], agent: true, window: 0 };
/** Marty's, until he changes them */
const SAMPLE: QuoteDefaults = { ...START, top: ['Quality of Work', 'Price', 'Reviews and Experience'] };

const signal = createSignal();
const key = () => (getActiveUser() === 'landlord' ? 'hc-landlord-quote-defaults' : isNewUser('homeowner') ? 'hc-new-owner-quote-defaults' : 'hc-owner-quote-defaults');

export const getQuoteDefaults = (): QuoteDefaults => ({ ...(isNewUser('homeowner') ? START : SAMPLE), ...loadJson<Partial<QuoteDefaults>>('session', key(), {}) });
/** Your usual quote choices; re-renders when they change */
export function useQuoteDefaults() {
  signal.useChanges();
  return getQuoteDefaults();
}
export function setQuoteDefaults(patch: Partial<QuoteDefaults>) {
  saveJson('session', key(), { ...getQuoteDefaults(), ...patch });
  signal.emit();
}
