import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProQuoteStanding, ProSentQuote } from './_pro-standing';

/**
 * V59 Quote Standing panel (Pro) — Figma B7 section 192:7598: masters mobile 211:24553 / web 211:24554; Below floor
 * 230:44606; Hidden (<3 others) 242:35248 / 242:35408. P0, Requests, Pro only: "Panel sits on V10 after the quote is
 * sent", so this page is the sent water heater quote (V10's lines, $373) with the panel at the side (web) / under the
 * lines (phone). Opened from Requests (V09) for a quoted request; breadcrumb "Requests / Quote" and back go to V09.
 * Panel as drawn: compared with 4 other quotes, 15% above the median, rank #3 of 5, engagement In the mix; Revise quote
 * opens V10 for the request. Relative only, never another pro's name or figures (the note).
 * States: ?state=below-floor (fewer than 3 others: the note, engagement only), ?state=hidden (Hidden <3 others: no panel,
 * "Standing appears once 3 other pros have quoted"). Not drawn: tier Leading / Trailing, plan lapses to Free (→ V60).
 * Send revision / Withdraw answer in place (copy not drawn, written to the note's "revision sent → homeowner notified").
 */
export default function QuoteStandingPanelPro(_: ScreenProps) {
  const { screenState } = usePrototype();
  const state = screenState as string;
  if (state === 'hidden') return <ProSentQuote code="V59" panel={null} hiddenNote />;
  return <ProSentQuote code="V59" panel={<ProQuoteStanding view={state === 'below-floor' ? 'below-floor' : 'standing'} />} />;
}
