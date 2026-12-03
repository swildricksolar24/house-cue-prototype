import type { IconName } from '../../../components/Icon/Icon';

/**
 * Review change: the pros on Finding pros (C48), shared with the chat (C74) so a pro's Message button opens a chat with
 * that pro (?pro=<id>). Invented sample pros (not real companies).
 */

/**
 * Review change: each pro's card shows the quote and what else matters: the price and how it compares with the other
 * quotes, the earliest visit, trust, licence and reviews, and what happens next for pros who haven't quoted. Prices and
 * pro details match Compare quotes (C14).
 */
export type Outreach = {
  id: string;
  name: string;
  meta: string;
  icon: IconName;
  status: 'Quoted' | 'Viewed' | 'No reply';
  /** Quoted pros: the price in dollars, the earliest visit and what the quote covers */
  quote?: { price: number; earliest: string; covers: string };
  /** "Trust 92 · Licensed · Insured", or a pending check */
  trust?: string;
  checkPending?: boolean;
  reviews?: string;
  /** Review change: the customer rating (stars), from HouseCue job reviews or, for pros new to or not on HouseCue, public reviews */
  rating: { stars: number; count: number; source: 'HouseCue' | 'public' };
  /** Review change: quoted pros are ranked best to worst (place: 1 = best, by trust, price and rating); why this one sits where it does */
  place?: number;
  why?: string;
  /** Review change: found by Get more quotes; shows a New pill */
  added?: boolean;
  /** For pros who haven't quoted: what's happening */
  next?: string;
};

/** Invented sample pros from the Figma frame (not real companies) */
export const outreach: Outreach[] = [
  {
    id: 'zephyrline',
    name: 'Zephyrline HVAC',
    meta: 'On HouseCue · app · quoted 10:02 AM',
    icon: 'check',
    status: 'Quoted',
    quote: { price: 189, earliest: 'Thu, Nov 13', covers: 'Diagnosis and repair · parts extra if needed' },
    trust: 'Trust 92 · Licensed · Insured',
    reviews: '3 recent jobs within 2 miles',
    rating: { stars: 4.8, count: 126, source: 'HouseCue' },
    place: 1,
    why: 'Best match: highest trust and rating, at the median price',
  },
  {
    id: 'saguaro-air',
    name: 'Saguaro Air Pros',
    meta: 'On HouseCue · app · quoted 11:30 AM',
    icon: 'check',
    status: 'Quoted',
    quote: { price: 165, earliest: 'Fri, Nov 14', covers: 'Diagnosis and repair · capacitor included' },
    trust: 'Trust 81 · Licensed · Insured',
    reviews: '1 recent job within 2 miles',
    rating: { stars: 4.6, count: 58, source: 'HouseCue' },
    place: 3,
    why: 'Lowest price, good trust and rating, a day later',
  },
  {
    id: 'desert-peak',
    name: 'Desert Peak Cooling',
    meta: 'Not on HouseCue · email · quoted 12:15 PM',
    icon: 'email',
    status: 'Quoted',
    quote: { price: 210, earliest: 'Thu, Nov 13', covers: 'Diagnosis and repair · 90-day labor warranty' },
    trust: 'Licensed · Background check pending',
    checkPending: true,
    reviews: 'New on HouseCue: no HouseCue jobs yet',
    rating: { stars: 4.3, count: 87, source: 'public' },
    place: 5,
    why: 'Highest price, and booking waits for the background check',
  },
  {
    id: 'mesa-comfort',
    name: 'Mesa Comfort Co.',
    meta: 'On HouseCue · viewed 10:40 AM',
    icon: 'visibility',
    status: 'Viewed',
    trust: 'Trust 77 · Licensed · Insured',
    rating: { stars: 4.5, count: 40, source: 'HouseCue' },
    next: 'Saw your request at 10:40 AM. No quote yet.',
  },
  {
    id: 'bluequail',
    name: 'Bluequail Air Service',
    meta: 'Not on HouseCue · email · no reply yet',
    icon: 'email',
    status: 'No reply',
    reviews: 'Not on HouseCue',
    rating: { stars: 4.1, count: 23, source: 'public' },
    next: 'Emailed at 9:14 AM. Your agent follows up at 3:14 PM.',
  },
];

/**
 * Review change: Get more quotes (at the bottom) has the agent widen the search: after a moment these two are added to
 * the list and ranked with the others. Ocotillo Air Repair matches Compare quotes (C14).
 */
export const morePros: Outreach[] = [
  {
    id: 'copper-state',
    name: 'Copper State Heating & Air',
    meta: 'On HouseCue · app · quoted just now',
    icon: 'check',
    status: 'Quoted',
    quote: { price: 199, earliest: 'Fri, Nov 14', covers: 'Diagnosis and repair · 1-year parts and labor warranty' },
    trust: 'Trust 85 · Licensed · Insured',
    reviews: '2 recent jobs within 3 miles',
    rating: { stars: 4.7, count: 94, source: 'HouseCue' },
    place: 2,
    why: 'High trust and rating, a little above the median price',
    added: true,
  },
  {
    id: 'ocotillo',
    name: 'Ocotillo Air Repair',
    meta: 'Not on HouseCue · email · quoted just now',
    icon: 'email',
    status: 'Quoted',
    quote: { price: 175, earliest: 'Wed, Nov 12', covers: 'Diagnosis and repair · parts extra if needed' },
    trust: 'Trust 64 · Licensed · Insured',
    reviews: 'Outside your usual area · 8 miles away',
    rating: { stars: 4.2, count: 31, source: 'public' },
    place: 4,
    why: 'Low price and the earliest visit, but lower trust and farther away',
    added: true,
  },
];

/** The pro with this id (from the first list or Get more quotes), if any */
export const findPro = (id: string | null) => [...outreach, ...morePros].find((o) => o.id === id);
