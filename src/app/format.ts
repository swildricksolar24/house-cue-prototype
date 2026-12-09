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
