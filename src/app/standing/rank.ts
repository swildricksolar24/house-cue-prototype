import type { ProjectQuote } from '../screens/homeowner/_project-data';

/**
 * Review change (where a quote stands): how a quote does against the others on each thing that can matter most
 * (QUOTE_FACTORS), for both sides. The homeowner sees each vendor's place in Compare, on the quote's card and in Review
 * Quote; the vendor sees only their own, in words that never give another vendor's name, price or terms.
 */

/** With nothing put in order, these are what's compared */
export const USUAL_FACTORS = ['Price', 'Warranty', 'Timeline'];
export const factorsOf = (priorities: string[]) => (priorities.length ? priorities : USUAL_FACTORS);
/** How many other quotes before a vendor sees how far apart they are, not only their place: fewer would give one away */
export const ENOUGH_OTHERS = 3;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Thu, Nov 20 · 9–11 AM" as a day number; today is Nov 18, 2026 */
function dayOf(s?: string): number | undefined {
  if (!s) return undefined;
  const today = Date.UTC(2026, 10, 18) / 86_400_000;
  if (/today/i.test(s)) return today;
  if (/tomorrow/i.test(s)) return today + 1;
  const m = s.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w* (\d{1,2})/);
  if (!m) return undefined;
  const month = MONTHS.indexOf(m[1]);
  return Date.UTC(month < 10 ? 2027 : 2026, month, Number(m[2])) / 86_400_000;
}
const checks = (q: ProjectQuote) => Number(q.trust.license) + Number(q.trust.insurance) + Number(q.trust.background === 'clear') + Number(q.trust.complaints);
const tier = (q: ProjectQuote) => ({ Preferred: 2, Approved: 1, Provisional: 0 })[q.tier];

/** Higher is better */
const VALUE: Record<string, (q: ProjectQuote) => number> = {
  Price: (q) => -(q.price ?? Infinity),
  'Quality of Work': tier,
  Warranty: (q) => q.warrantyMonths,
  Timeline: (q) => -(dayOf(q.earliest) ?? 1e6),
  Responsiveness: (q) => Number(q.tier === 'Preferred'),
  'Reviews and Experience': (q) => q.rating ?? 0,
  'Licensed and Insured': checks,
};

export type Place = { factor: string; /** 1 is the best */ at: number; of: number; /** Level with someone else */ tied: boolean; /** Everyone is level */ same: boolean };

/** The quotes that are compared: in, and not declined */
export const inTheRunning = (quotes: ProjectQuote[]) => quotes.filter((q) => q.price && (q.status === 'in' || q.status === 'chosen' || q.status === 'not-chosen'));

export function placeOn(factor: string, q: ProjectQuote, all: ProjectQuote[]): Place | undefined {
  const value = VALUE[factor];
  if (!value || all.length < 2 || !all.some((x) => x.id === q.id)) return undefined;
  const mine = value(q);
  const level = all.filter((x) => value(x) === mine).length;
  return { factor, at: 1 + all.filter((x) => value(x) > mine).length, of: all.length, tied: level > 1, same: level === all.length };
}

export const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
export const placeText = (p: Place) => (p.same ? 'All the same' : `${p.tied ? 'Tied ' : ''}${ordinal(p.at)} of ${p.of}`);

const per = (n: number) => (n % 12 === 0 ? `${n / 12}-year` : `${n}-month`);

/** For the vendor: what's behind their place, and what would move them up. The gaps only with enough other quotes */
export function ownStanding(factor: string, q: ProjectQuote, all: ProjectQuote[]): { line: string; tip?: string } {
  const others = all.filter((x) => x.id !== q.id);
  const place = placeOn(factor, q, all);
  if (!place) return { line: 'Nothing to compare with yet' };
  const enough = others.length >= ENOUGH_OTHERS;
  const top = place.at === 1;
  switch (factor) {
    case 'Price': {
      const avg = others.reduce((s, x) => s + x.price!, 0) / others.length;
      const low = Math.min(...others.map((x) => x.price!));
      const pct = Math.round(((q.price! - avg) / avg) * 20) * 5;
      if (!enough) return top ? { line: place.tied ? 'Level with the lowest' : 'The lowest price so far' } : { line: q.price! <= low * 1.1 ? 'Within 10% of the lowest' : 'More than 10% above the lowest', tip: 'A lower price, or saying what yours includes that others may leave out, would help.' };
      const average = pct === 0 ? 'About the average' : `About ${Math.abs(pct)}% ${pct > 0 ? 'above' : 'below'} the average`;
      const lowest = top ? (place.tied ? 'level with the lowest' : 'the lowest') : q.price! <= low * 1.1 ? 'within 10% of the lowest' : 'more than 10% above the lowest';
      return { line: `${average}, ${lowest}`, tip: top || pct < 0 ? undefined : pct > 0 ? 'Bring the price closer to the average, or say what yours includes that others may leave out.' : 'You’re close on price. Say what yours includes that others may leave out.' };
    }
    case 'Warranty': {
      const best = Math.max(...others.map((x) => x.warrantyMonths));
      const gap = Math.abs(q.warrantyMonths - best);
      if (top) return { line: place.tied ? 'As long as the longest' : enough ? `The longest, by ${gap} months` : 'The longest so far' };
      return { line: enough ? `${gap} months shorter than the longest` : 'Someone offers longer', tip: enough ? `A ${per(best)} warranty would match the longest.` : 'A longer warranty would help.' };
    }
    case 'Timeline': {
      const mine = dayOf(q.earliest);
      const soonest = Math.min(...others.map((x) => dayOf(x.earliest) ?? Infinity));
      if (mine === undefined) return { line: 'You haven’t given a visit day', tip: 'Add the earliest day you can come.' };
      if (top) return { line: place.tied ? 'As soon as the soonest' : 'The soonest visit' };
      const gap = mine - soonest;
      return { line: enough ? `${gap} ${gap === 1 ? 'day' : 'days'} after the soonest` : 'Someone can come sooner', tip: 'Offer an earlier visit if you can.' };
    }
    case 'Quality of Work':
      return top ? { line: 'In the highest HouseCue tier here' } : { line: 'Others are in a higher HouseCue tier', tip: 'Add photos of similar jobs, or a note about your work.' };
    case 'Responsiveness':
      return top ? { line: 'Among the quickest to reply' } : { line: 'Others usually reply faster', tip: 'Answer their questions and messages the same hour if you can.' };
    case 'Reviews and Experience':
      return top ? { line: 'The best rated' } : { line: 'Others are rated a little higher', tip: 'Tell them how many jobs like this you’ve done.' };
    default:
      return top ? { line: checks(q) === 4 ? 'Everything is checked' : 'As many checks as anyone' } : { line: 'Some of yours aren’t checked yet', tip: 'Finish your license, insurance and background checks in Account.' };
  }
}
