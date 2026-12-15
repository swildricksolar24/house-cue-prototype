/** Small text helpers shared by the screens (they used to keep their own copies) */

/** A count and its word: "1 file", "3 files". The plural adds "s" unless you give it, e.g. plural(n, 'property', 'properties') */
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "A", "A and B", "A, B and C" */
export const listJoin = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** "$1,250": dollars with thousands commas, as given (no rounding) */
export const wholeDollars = (n: number) => `$${n.toLocaleString('en-US')}`;

/** "$49.00": always two decimals */
export const dollarsAndCents = (n: number) => `$${n.toFixed(2)}`;

/** "$49" or "$4.99": cents only when there are some */
export const dollarsMaybeCents = (n: number) =>
  `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** Review change: every word starting with a capital, for summary lines ("Ground floor · 3 appliances" → "Ground Floor · 3 Appliances") */
export const titleWords = (text: string) => text.replace(/(^|[\s/(-])([a-z])/g, (_, before: string, c: string) => before + c.toUpperCase());

const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'nor', 'of', 'on', 'or', 'per', 'the', 'to', 'vs', 'via', 'with']);
/**
 * Review change: Title Case for pop-up titles, field labels, drop-down options and buttons ("Add a document" → "Add a
 * Document", "Linked to" → "Linked To"): each word gets a capital, except short joining words inside the phrase.
 * Words already in capitals (AC, ZIP) stay as they are.
 */
export const titleCase = (text: string) => {
  const words = text.split(' ');
  return words
    .map((w, n) => {
      const bare = w.replace(/^[("'“‘]+/, '');
      if (n > 0 && n < words.length - 1 && SMALL_WORDS.has(bare.toLowerCase())) return w;
      return w.replace(/^([("'“‘]*)([a-z])/, (_, lead: string, c: string) => lead + c.toUpperCase());
    })
    .join(' ');
};
