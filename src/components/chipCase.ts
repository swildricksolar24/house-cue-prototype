import { Children, cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';

/*
 * Review change: every chip (Chip, StatusPill and the tags on the other components) reads in Title Case: "Ready to Compare",
 * "Used Before · 2 Jobs", "Veteran-Owned". Done where a chip is drawn, so the words stay as they are in the code and
 * nothing that compares or filters by them changes.
 */

/** Short joining words stay lower case, unless they start or end the chip (or a part of it, after " · ") */
const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'nor', 'of', 'on', 'or', 'per', 'the', 'to', 'vs', 'via', 'with']);
/** Units: "2.4 mi", "11 h Left" */
const UNITS = new Set(['h', 'mi', 'ft', 'lb', 'lbs', 'sq', 'gal', 'ms', 'px']);
/** Not words: an email, a file or web address, a code (guide_edit, v2), a name with its own capitals (iPhone) */
const asIs = (w: string) => /[@_]|\.\w|^[a-z]\d|^[a-z]+[A-Z]/.test(w) || UNITS.has(w);
const capital = (w: string) => w.replace(/^([^\p{L}\d]*)(\p{Ll})/u, (_, lead: string, c: string) => lead + c.toUpperCase());

const phrase = (text: string) => {
  const words = text.split(' ');
  return words
    .map((w, n) => {
      if (asIs(w)) return w;
      const bare = w.replace(/[^\p{L}]/gu, '');
      if (n > 0 && n < words.length - 1 && SMALL.has(bare)) return w;
      // Each half of a hyphenated word: Veteran-Owned, Out-of-Network
      return w
        .split('-')
        .map((part, i) => (i > 0 && SMALL.has(part) ? part : capital(part)))
        .join('-');
    })
    .join(' ');
};

export function chipCase(text: string): string {
  // Something to say (a quick reply), not a label: a sentence stays a sentence
  if (/\p{L}[.?!]["”]?$/u.test(text.trim()) && text.trim().includes(' ')) return text;
  return text
    .split(/( · |: )/)
    .map((part, i) => {
      if (i % 2) return part;
      const [, before, words, after] = part.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
      return before + phrase(words) + after;
    })
    .join('');
}

/** The same for what's inside a chip: its text, also in a span; an icon or another component is left alone */
export function chipChildren(children: ReactNode): ReactNode {
  if (typeof children === 'string') return chipCase(children);
  if (children == null || typeof children !== 'object') return children;
  return Children.map(children, (child) => {
    if (typeof child === 'string') return chipCase(child);
    if (!isValidElement(child) || (typeof child.type !== 'string' && child.type !== Fragment)) return child;
    const el = child as ReactElement<{ children?: ReactNode }>;
    return el.props.children == null ? el : cloneElement(el, undefined, chipChildren(el.props.children));
  });
}
