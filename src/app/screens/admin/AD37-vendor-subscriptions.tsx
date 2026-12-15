import type { ScreenProps } from '../registry';
import { MoneyPage } from './_money-ledger';

/**
 * AD37 Vendor subscriptions — Figma web 215:3074, "(tab on AD07)" (J4 Admin). Pro subscriptions: paying, launch promo,
 * in grace after a failed charge, minimums ending; retry a charge, extend the grace deadline or override a plan. The
 * Payments and holdback ledger page (AD07) with this tab selected.
 * Review changes (redesign for the ~726px content column):
 * - Figma draws the table beside a 420px card for the selected vendor. Here a row opens under itself: the vendor's facts
 *   on the left, Retry charge / Extend deadline / Override plan and the rule on the right. The in-grace vendor starts
 *   open, as Figma's card shows it.
 * - Plan and Next bill share a column ("Pro" over "Next bill Dec 4"); the metro sits under the vendor's name.
 * - Figma's in-grace Pro row is Copperwick Pipe Co., but support's Vendor 360 has Copperwick on Free (5%, no
 *   subscription): here the in-grace Pro is Ironwood Plumbing (support's other Phoenix plumber) and Copperwick is the
 *   Free row (Figma: "Vendor · Tucson"). "Vendor · Phoenix" (Pro comped) is Mesquite Electric.
 * - The tiles are Figma's platform counts (as AD01 shows them), moved by what's done to these rows (a retried charge
 *   takes one out of In grace; an override moves one between paying and promo).
 * - Extend deadline and Override plan open a form under the buttons (Figma draws none): a reason for the extension (7 more
 *   days, to Dec 2); plan, start, end, reason code and note for an override, as the rule under the buttons says. Both
 *   start blank (Admin Demo fills them) and ask to confirm. Retry charge charges the $25 and the vendor leaves grace.
 * - The breadcrumb is where the page was opened from (Figma: "Clawbacks and freezes", its journey step before).
 */
export default function VendorSubscriptions(_: ScreenProps) {
  return <MoneyPage tab="subscriptions" />;
}
