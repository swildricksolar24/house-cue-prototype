import type { WorkSection } from './_project-state';

/**
 * Review change (sections for review and payment): the pro splits a job into sections, each with its items from the work
 * checklist and its share of the price. You agree to the split first; then each section is paid once you've verified what's
 * in it, and the last one when you sign off. With no sections it's one payment, at sign-off. The homeowner's cards are in
 * _project-pay.tsx, the pro's in vendor/_pro-sections.tsx.
 */

/** `ready`: all verified, so it can be paid; `check`: the pro has finished it, and it's yours to verify */
export type Section = WorkSection & { amount: number; state: 'paid' | 'ready' | 'check' | 'open' };
type Item = { id: string; proDone?: string };

export const MAX_SECTIONS = 4;

/** Every item is in one section: ones it doesn't name (added since) go in the last */
export function placed(sections: WorkSection[], items: { id: string }[]): WorkSection[] {
  const named = new Set(sections.flatMap((s) => s.items));
  const extra = items.filter((i) => !named.has(i.id)).map((i) => i.id);
  return sections.map((s, i) => ({ ...s, items: [...s.items.filter((id) => items.some((x) => x.id === id)), ...(i === sections.length - 1 ? extra : [])] }));
}

/** What each comes to. The last one takes the rounding, and any extra work you approved */
export function amountsOf(sections: WorkSection[], price: number, total = price): number[] {
  const first = sections.slice(0, -1).map((s) => Math.round((price * s.share) / 100));
  return [...first, total - first.reduce((a, b) => a + b, 0)];
}

export function sectionsNow(sections: WorkSection[], o: { scope: Item[]; price: number; total: number; verified: Set<string>; paid: string[]; done: boolean }): Section[] {
  if (sections.length < 2) return [];
  const amounts = amountsOf(sections, o.price, o.total);
  return placed(sections, o.scope).map((s, i) => {
    const finished = s.items.length > 0 && s.items.every((id) => o.scope.find((x) => x.id === id)?.proDone);
    return { ...s, amount: amounts[i], state: o.done || o.paid.includes(s.id) ? 'paid' : finished ? (s.items.every((id) => o.verified.has(id)) ? 'ready' : 'check') : 'open' };
  });
}

const SPLITS: Record<number, { names: string[]; shares: number[] }> = {
  2: { names: ['First Half', 'Finish and Test'], shares: [40, 60] },
  3: { names: ['Prep', 'Main Work', 'Finish and Test'], shares: [30, 40, 30] },
  4: { names: ['Prep', 'First Half', 'Second Half', 'Finish and Test'], shares: [20, 30, 30, 20] },
};
/** A start to change: the checklist cut into n parts, in order */
export function suggestSections(items: { id: string }[], n: number): WorkSection[] {
  const { names, shares } = SPLITS[n];
  const cut = (i: number) => Math.round((items.length * i) / n);
  return names.map((name, i) => ({ id: `sec-${Date.now()}-${i}`, name, share: shares[i], items: items.slice(cut(i), cut(i + 1)).map((x) => x.id) }));
}

/** What's wrong with a split, in words */
export function splitError(sections: WorkSection[]): string | undefined {
  if (sections.length < 2) return undefined;
  if (sections.some((s) => !s.name.trim())) return 'Name every section.';
  if (new Set(sections.map((s) => s.name.trim().toLowerCase())).size < sections.length) return 'Give each section its own name.';
  if (sections.some((s) => !(s.share > 0))) return 'Give every section a share of the price above 0%.';
  const sum = sections.reduce((n, s) => n + s.share, 0);
  if (sum !== 100) return `The shares add up to ${sum}%. They need to make 100%.`;
  const empty = sections.find((s) => !s.items.length);
  if (empty) return `Put at least one work item in ${empty.name.trim()}, so there’s something to check before it’s paid.`;
  return undefined;
}

export const sectionsKey = (list: WorkSection[]) => list.map((s) => `${s.name}:${s.share}:${s.items.length}`).join('|');
/** "30% Prep, 40% Main Work, 30% Finish and Test" */
export const splitText = (list: WorkSection[]) => list.map((s) => `${s.share}% ${s.name}`).join(', ');
