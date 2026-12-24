/**
 * Review change: quotes, one shared record per request (Q-####), seen from both sides: the homeowner's Quotes
 * (C40 ?view=quotes, `_quotes.tsx`) and the pro's Requests → Follow Up and Today's Needs You (V09, V08). Q-3109, the water heater
 * flush, is the same quote on both: Copperwick Pipe Co. (the sample pro) quoted $149 for Marty's home, and it expires
 * tomorrow. Placeholder data; "today" is Tue, Nov 18, as on the pro's Today. Prices are whole dollars.
 */

import type { Fact } from '../questions/homeowner';

export type QuoteStatus = 'Waiting for Quotes' | 'Ready to Compare' | 'Expiring Soon' | 'Negotiating';
export type QuoteTier = 'Preferred' | 'Approved' | 'Provisional';

/** One pro's quote on a request */
export type ReceivedQuote = { pro: string; trade: string; price: number; tier: QuoteTier; earliest: string; note?: string };

/** A request the homeowner's agent sent out for quotes */
export type QuoteRequest = {
  id: string;
  title: string;
  /** What it's about (an appliance or system), shown under the title */
  item: string;
  sent: string;
  /** When the quotes stop being valid */
  expires: string;
  /** How many pros the agent asked */
  asked: number;
  status: QuoteStatus;
  quotes: ReceivedQuote[];
  /** What the agent is doing about it, one line */
  agent: string;
  /** What the homeowner said matters most, in order (QUOTE_FACTORS), and what they told their agent about the job */
  priorities?: string[];
  facts?: Fact[];
  /** Opens the full comparison (C14), which is drawn for this request */
  compare?: boolean;
};

export const QUOTE_REQUESTS: QuoteRequest[] = [
  {
    id: 'Q-3104',
    title: 'AC repair',
    item: 'AC / Heat Pump · not cooling',
    sent: 'Nov 15',
    expires: 'Nov 21',
    asked: 5,
    status: 'Ready to Compare',
    agent: 'All 5 pros have quoted. Ranked by trust and price, weighted by your Balanced setting.',
    compare: true,
    priorities: ['Quality of Work', 'Warranty', 'Price'],
    quotes: [
      { pro: 'Saguaro Air Pros', trade: 'Heating and cooling', price: 165, tier: 'Approved', earliest: 'Wed, Nov 19' },
      { pro: 'Ocotillo Air Repair', trade: 'Heating and cooling', price: 175, tier: 'Provisional', earliest: 'Thu, Nov 20' },
      { pro: 'Zephyrline HVAC', trade: 'Heating and cooling', price: 189, tier: 'Preferred', earliest: 'Thu, Nov 20' },
      { pro: 'Desert Peak Cooling', trade: 'Heating and cooling', price: 210, tier: 'Approved', earliest: 'Fri, Nov 21' },
      { pro: 'Mesa Comfort Co.', trade: 'Heating and cooling', price: 215, tier: 'Preferred', earliest: 'Mon, Nov 24' },
    ],
  },
  {
    id: 'Q-3109',
    title: 'Water heater flush',
    item: 'Water Heater · yearly upkeep',
    sent: 'Nov 12',
    expires: 'Nov 19',
    asked: 5,
    status: 'Expiring Soon',
    agent: 'These quotes expire tomorrow. Choose one, or your agent asks again.',
    priorities: ['Price', 'Warranty', 'Timeline'],
    facts: [
      { id: 'heater-fuel', q: 'Is it gas or electric?', a: 'Gas' },
      { id: 'last-done', q: 'When was it last done?', a: 'Longer Ago' },
    ],
    quotes: [
      { pro: 'Copperwick Pipe Co.', trade: 'Plumbing', price: 149, tier: 'Approved', earliest: 'Thu, Nov 20' },
      { pro: 'Valley 24/7 Plumbing', trade: 'Plumbing', price: 175, tier: 'Preferred', earliest: 'Wed, Nov 19' },
      { pro: 'Roadrunner Rooter', trade: 'Plumbing', price: 139, tier: 'Approved', earliest: 'Mon, Nov 24' },
      { pro: 'Sonoran Plumbing Co.', trade: 'Plumbing', price: 189, tier: 'Preferred', earliest: 'Fri, Nov 21' },
    ],
  },
  {
    id: 'Q-3101',
    title: 'Garage door spring',
    item: 'Garage Door · spring broke',
    sent: 'Nov 10',
    expires: 'Nov 24',
    asked: 3,
    status: 'Negotiating',
    agent: 'Your agent asked Spring Masters for a better price. They usually answer within a day.',
    quotes: [
      { pro: 'Spring Masters AZ', trade: 'Garage doors', price: 310, tier: 'Preferred', earliest: 'Sat, Nov 22', note: 'Asked for a better price' },
      { pro: 'Overhead Pros', trade: 'Garage doors', price: 345, tier: 'Approved', earliest: 'Mon, Nov 24' },
    ],
  },
  {
    id: 'Q-3112',
    title: 'Ceiling fan install',
    item: 'Primary Bedroom · new fan',
    sent: 'Nov 17',
    expires: 'Nov 25',
    asked: 3,
    status: 'Waiting for Quotes',
    agent: '1 of 3 pros has quoted. The others have until Fri, Nov 20.',
    quotes: [{ pro: 'Bright Line Electric', trade: 'Electrical', price: 220, tier: 'Approved', earliest: 'Tue, Nov 25' }],
  },
  // The two the sample follow-up tasks are about (_tasks.ts)
  {
    id: 'Q-3098',
    title: 'Water heater replacement',
    item: 'Water Heater · planned for 2028',
    sent: 'Nov 9',
    expires: 'Dec 20',
    asked: 2,
    status: 'Waiting for Quotes',
    agent: '1 of 2 pros has quoted. No rush on this one: yours still works.',
    quotes: [{ pro: 'Copperwick Pipe Co.', trade: 'Plumbing', price: 1850, tier: 'Approved', earliest: 'Mon, Dec 1' }],
  },
  {
    id: 'Q-3115',
    title: 'Roof coating',
    item: 'Roof · recoat',
    sent: 'Nov 16',
    expires: 'Dec 16',
    asked: 2,
    status: 'Waiting for Quotes',
    agent: 'Your agent asked 2 roofers. They need to see the roof before they give a price.',
    quotes: [],
  },
];

export const QUOTE_TONE: Record<QuoteStatus, 'success' | 'warning' | 'info' | 'neutral'> = {
  'Ready to Compare': 'success',
  'Expiring Soon': 'warning',
  Negotiating: 'info',
  'Waiting for Quotes': 'neutral',
};

/* ---------------- The pro's side (Copperwick Pipe Co.) ---------------- */

/** A quote the pro sent that needs a nudge */
export type FollowUp = {
  /** The request id V09 and V59 use */
  request: string;
  quote: string;
  title: string;
  area: string;
  price: number;
  /** Why it needs following up */
  reason: 'Expires tomorrow' | 'No answer · 3 days' | 'Question waiting';
  /** One line on what to do */
  detail: string;
};

export const FOLLOW_UPS: FollowUp[] = [
  {
    request: 'water-heater-flush',
    quote: 'Q-3109',
    title: 'Water heater flush',
    area: 'Phoenix 85015',
    price: 149,
    reason: 'Expires tomorrow',
    detail: 'Your quote expires Nov 19. Extend it or send a reminder.',
  },
  {
    request: 'disposal',
    quote: 'Q-3092',
    title: 'Garbage disposal swap',
    area: 'Mesa',
    price: 240,
    reason: 'Question waiting',
    detail: '“Can you haul the old unit away?” Asked yesterday.',
  },
  {
    request: 'toilet',
    quote: 'Q-3087',
    title: 'Toilet keeps running',
    area: 'Tempe',
    price: 165,
    reason: 'No answer · 3 days',
    detail: 'Sent Nov 15. A short reminder often helps.',
  },
];

export const FOLLOW_TONE: Record<FollowUp['reason'], 'warning' | 'danger' | 'info'> = {
  'Expires tomorrow': 'warning',
  'Question waiting': 'danger',
  'No answer · 3 days': 'info',
};
