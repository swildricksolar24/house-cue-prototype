import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import type { ScreenProps } from '../registry';
import { AdminPage, RowLink, adminPath, useAdminCrumb } from './_admin';
import { VENDORS, decisionPill, useVendorState, type Decision, type Vendor } from './_vendor-data';
import './AD04-vendor-verification-queue.css';

const FILTERS = ['Waiting', 'Documents requested', 'Approved', 'Rejected'] as const;
type Filter = (typeof FILTERS)[number];
const group = (d: Decision | undefined): Filter =>
  !d ? 'Waiting' : d.kind === 'approved' ? 'Approved' : d.kind === 'rejected' ? 'Rejected' : 'Documents requested';

/**
 * AD04 Vendor verification queue — Figma web 215:533 (J4 Admin, AW3). The pros waiting to go live: what they claimed,
 * their license, insurance and background check, score and how long they've waited, under the beta admission filter.
 * Review changes (redesign for the ~726px content column):
 * - Figma draws the table beside a 440px decision card for the selected pro (Copperwick Pipe Co.: details, license
 *   photo vs registry record, Approve / Request documents / Reject). Here each row opens that pro's Vendor compliance
 *   detail (AD05, ?vendor=…&from=verification), and the decision card sits at the top of AD05, so the decision is made
 *   with every document in view. Figma's Approve opens AD05 ("Vendor approved") and Reject opens the background
 *   check tracker ("Vendor rejected (Unqualified)"); AD05 does the same.
 * - Columns merged to fit: the vendor's metro and what they claimed sit under the name (Figma: a Claimed column), and
 *   Score and Waiting share a column ("78 · 6 h").
 * - Filter chips (Waiting, Documents requested, Approved, Rejected) with counts from the rows, so a decision made on
 *   AD05 moves the pro out of Waiting (Figma has no filters: it draws the queue before any decision). A decided pro
 *   shows its decision as a pill under the name.
 * - Figma's two placeholder rows get invented names, and two more pros wait (Copper State Rooter, whose background
 *   check came back adverse, and Camelback Pool & Spa, whose check fee failed) so the tracker's rows are in the queue.
 * - A Background check tracker button in the header (AD06, ?from=verification): the Vendors nav opens this queue, and
 *   the tracker had no way in from the nav. Figma's appeal note sits under the table.
 */
export default function VendorVerificationQueue(_: ScreenProps) {
  const state = useVendorState();
  const [filter, setFilter] = useState<Filter>('Waiting');
  const queue = VENDORS.filter((v) => v.queued);
  const shown = queue.filter((v) => group(state.decisions[v.id]) === filter);
  const crumb = useAdminCrumb('Vendor verification queue');

  return (
    <AdminPage
      active="vendors"
      breadcrumb={crumb}
      title="Vendor verification queue"
      subtitle="Approve, reject or request documents · approval makes a vendor live at their tier"
      actions={
        <Button variant="secondary" to={adminPath('AD06', '?from=verification')}>
          Background check tracker
        </Button>
      }
    >
      <Banner tone="info" title="Beta admission filter">
        Route A: Approved/Preferred. Route B: Provisional in HVAC, handyman, pest (appliance repair, pool if an Approved
        vendor declines) after ROC license + insurance checks; they stay Provisional.
      </Banner>
      <ChipGroup aria-label="Filter the queue">
        {FILTERS.map((f) => (
          <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>
            {f} · {queue.filter((v) => group(state.decisions[v.id]) === f).length}
          </Chip>
        ))}
      </ChipGroup>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad04-table">
          <thead>
            <tr>
              <th scope="col">Vendor</th>
              <th scope="col">License</th>
              <th scope="col">Insurance</th>
              <th scope="col">Background</th>
              <th scope="col">Score · waiting</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((v) => (
              <QueueRow key={v.id} v={v} decision={state.decisions[v.id]} renewal={state.renewals[v.id]} />
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={5} className="hc-muted">
                  {filter === 'Waiting' ? 'Nobody is waiting for verification.' : `No vendors in ${filter.toLowerCase()}.`}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="hc-small hc-muted">Reject needs a reason; the vendor sees it with the free appeal route.</p>
    </AdminPage>
  );
}

function QueueRow({ v, decision, renewal }: { v: Vendor; decision: Decision | undefined; renewal: 'verified' | 'rejected' | undefined }) {
  const pill = decisionPill(decision, v);
  // A verified insurance renewal (AD05) clears the Expiring flag
  const insurance = renewal === 'verified' && v.insurance.label === 'Expiring' ? { label: 'OK', tone: 'success' as const } : v.insurance;
  return (
    <tr>
      <th scope="row">
        <RowLink to={adminPath('AD05', `?vendor=${v.id}&from=verification`)}>
          <span className="hc-admin-cell">
            <span>{v.name}</span>
            <span className="hc-small hc-muted">
              {v.metro} · {v.claimed}
            </span>
          </span>
        </RowLink>
        {pill && <StatusPill className="hc-ad04-decision" label={pill.label} tone={pill.tone} />}
      </th>
      <td>
        <StatusPill label={v.license.label} tone={v.license.tone} />
      </td>
      <td>
        <StatusPill label={insurance.label} tone={insurance.tone} />
      </td>
      <td>
        <StatusPill label={v.background.label} tone={v.background.tone} />
      </td>
      <td className="hc-admin-nowrap">
        {v.score ?? '—'}
        {(!decision || decision.kind === 'documents') && ` · ${v.waiting}`}
      </td>
    </tr>
  );
}
