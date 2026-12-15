import type { ScreenProps } from '../registry';
import { MoneyPage } from './_money-ledger';

/**
 * AD33 Clawbacks and freezes — Figma web 215:2868, "(tab on AD07)" (J4 Admin). What vendors owe HouseCue (dispute
 * rulings, lost chargebacks), what's been recovered from payouts and who is frozen; set a payment plan or write off an
 * amount, with a required reason. The Payments and holdback ledger page (AD07) with this tab selected.
 * Review changes (redesign for the ~726px content column):
 * - Figma draws the table beside a 440px card for the selected vendor. Here a row opens under itself: the vendor's facts
 *   on the left, the choice (Set a payment plan / Write off an amount), the amount, the reason and Save on the right.
 *   The frozen Phoenix vendor's row starts open, as Figma's card shows it.
 * - Owed and Recovered share a column ("$410 · $150"); the metro and why they owe sit under the vendor's name.
 * - Copperwick Pipe Co. owes $120 from the J-19004 dispute ruling, due Nov 19, as support's Vendor 360 shows. Figma's
 *   "Vendor · Phoenix" is Papago Garage Doors (lost chargeback, frozen since Nov 13) and "Vendor · Tucson" is Rillito Pest
 *   Control (appeal pause).
 * - Three tiles over the table (owed, recovered, frozen), counted from the rows; Figma has none.
 * - The form starts blank (Figma shows it filled); Admin Demo on the helper menu fills it for the open row. Save asks
 *   to confirm, then the row's status, the tiles and the ledger (AD07, All types) change; the plan needs an amount a
 *   week, a write-off an amount up to what's owed (Figma draws no amount field).
 * - The breadcrumb is where the page was opened from (Figma: "Payout release and overrides", its journey step before).
 */
export default function ClawbacksAndFreezes(_: ScreenProps) {
  return <MoneyPage tab="clawbacks" />;
}
