import type { ScreenProps } from '../registry';
import { MoneyPage } from './_money-ledger';

/**
 * AD07 Payments and holdback ledger — Figma web 215:2440 (J4 Admin). Every charge, hold, fee, holdback, release, refund
 * and payout, with the verification-pass rule above it. The Money nav opens it. One page with three tabs (Ledger, then
 * Clawbacks and freezes = AD33 and Vendor subscriptions = AD37, drawn as tabs of this page); the page lives in
 * _money-ledger.tsx and each screen file shows it with its tab selected. Data: _money-data.ts.
 * Review changes (redesign for the ~726px content column):
 * - Figma's seven-column table (Time, Type, Job, Party, Amount, Rate locked, Status) becomes four: the type with its time
 *   under it, the job with the party under it, the amount with the rate locked under it, and the status.
 * - Figma draws the three tabs as big chips over the type chips; here they are underline tabs (as on the support
 *   console), and the type chips carry their counts from the rows ("Holds · 2").
 * - Five rows are added so every type chip and AD08's holds show up here: Ironwood Plumbing's failed $212.40 payout, the
 *   two holdbacks past their release date (AD01's "2 holds past their release date"), the released holdback on
 *   J-20722 (support's AC repair, released Nov 4) and the $650 hold on J-19004 (support's appeal). Figma's "Vendor" on the
 *   instant payout fee is Zephyrline HVAC. Figma's J-20931 rows are kept verbatim (support's water heater repair).
 * - Rows that belong to a held payout open it on Payout release and overrides (AD08, ?job=…&from=ledger), and a
 *   line under the table links to Payout release and overrides (Figma has no way to AD08 from here). Export opens
 *   Reports and exports (AD21).
 * - What the admin does on AD08, AD33 and AD37 adds rows at the top ("Just now") and changes the seeded rows' statuses
 *   (a released hold reads Released, an extended one "Held to …", the retried payout Retried); support's SS25 decision
 *   on the water heater's photos turns "Release paused" into Resumed.
 */
export default function PaymentsAndHoldbackLedger(_: ScreenProps) {
  return <MoneyPage tab="ledger" />;
}
