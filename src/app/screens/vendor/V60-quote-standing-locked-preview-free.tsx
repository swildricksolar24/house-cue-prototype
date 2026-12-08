import type { ScreenProps } from '../registry';
import { ProQuoteStanding, ProSentQuote } from './_pro-standing';

/**
 * V60 Quote Standing locked preview (Free) — Figma B7 section 192:8203: masters mobile 211:24555 / web 211:24556. P0,
 * Requests, Free plan: the sent water heater quote (as V59) with the panel's outline and masked values (Price, Start
 * date, Warranty, Rank, Homeowner engagement) and "Pro vendors see how they rank". No standing data reaches a Free pro
 * (the note). Upgrade to Pro opens V54 Manage subscription (the note: "with the 3-month minimum terms"). Revising works
 * on Free too: Send revision, and the breadcrumb / back go to Requests (V09).
 * Not drawn: after upgrade → V59 with live data; launch-promo Pro pros see V59 instead.
 */
export default function QuoteStandingLockedPreviewFree(_: ScreenProps) {
  return <ProSentQuote code="V60" panel={<ProQuoteStanding view="locked" />} />;
}
