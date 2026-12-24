/**
 * Review change (turning a vendor down): what a homeowner tells a vendor about their quote: it's behind, with a chance to
 * improve it, or it's declined. Always with why, from this list, so the vendor knows what to work on. Kept with the
 * request (_project-state.ts); the vendor sees it on the quote (V10), in Messages and in Notifications.
 */
export type VendorFeedback = { kind: 'behind' | 'declined'; reasons: string[]; note?: string };

/** The reason, how it reads to the vendor, and what they can do about it */
export const REASONS: { label: string; says: string; tip: string }[] = [
  { label: 'Price Is Too High', says: 'the price is too high', tip: 'Check your price against the usual range, or list what it includes that a lower quote may not.' },
  { label: 'Can’t Come Soon Enough', says: 'the visit isn’t soon enough', tip: 'Offer your earliest opening, even a short first visit.' },
  { label: 'Warranty Is Too Short', says: 'the warranty is too short', tip: 'A longer labor warranty is often worth more than a small discount.' },
  { label: 'Not Enough Is Included', says: 'not enough is included', tip: 'List every step and part, and price the likely extras up front.' },
  { label: 'Slow or Unclear Answers', says: 'the answers were slow or unclear', tip: 'Answer every question on the quote, the same day if you can.' },
  { label: 'Others Have Better Reviews', says: 'other vendors have better reviews', tip: 'Ask happy customers for a review, and mention similar jobs you’ve done.' },
  { label: 'License or Insurance', says: 'they want a vendor with every check done', tip: 'Finish your license, insurance and background checks in Account.' },
  { label: 'Not the Right Fit', says: 'it isn’t the right fit for this job', tip: 'Nothing to fix here. Keep your trades and areas up to date so requests suit you.' },
];
const find = (label: string) => REASONS.find((r) => r.label === label);
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** "The price is too high and the warranty is too short. We liked your answers." */
export function feedbackText(f: Pick<VendorFeedback, 'reasons' | 'note'>): string {
  const said = list(f.reasons.map((r) => find(r)?.says ?? r));
  const note = f.note?.trim();
  return [said && `${said.charAt(0).toUpperCase()}${said.slice(1)}.`, note && (/[.!?]$/.test(note) ? note : `${note}.`)].filter(Boolean).join(' ');
}
export const feedbackTips = (f: VendorFeedback): string[] => f.reasons.flatMap((r) => find(r)?.tip ?? []);
