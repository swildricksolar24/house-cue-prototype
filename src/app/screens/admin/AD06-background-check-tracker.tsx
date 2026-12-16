import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import type { ScreenProps } from '../registry';
import { AdminPage, RowLink, adminPath, useAdminCrumb } from './_admin';
import { BG_TONE, RECHECK_AFTER, REJECT_REASONS, VENDORS, daysFromToday, useVendorState, vendorById } from './_vendor-data';
import './AD06-background-check-tracker.css';

/**
 * AD06 Background check tracker — Figma web 215:1698, and the branch "Vendor rejected (Unqualified)" (233:13058, opened
 * after rejecting a pro on the queue's decision card) (J4 Admin, AW3, AW6). Every pro's background check: status,
 * started, next re-check, who paid the provider's fee, and flags.
 * Review changes (redesign for the ~726px content column):
 * - Columns merged to fit: the metro and trade under the vendor's name, the flag (FCRA steps) beside the status pill,
 *   and the next re-check under the start date (Figma: six columns, Started and Next re-check apart).
 * - The tiles count the rows (Figma: 18 pending, 64 passed, 2 adverse, 11 re-checks, platform-wide): Pending, Passed
 *   in the last 30 days, Adverse, and re-checks due in the next 30 days. Figma's placeholder rows get invented names,
 *   plus Old Pueblo Handyman (in the queue) and Mesquite Electric (live, re-check due Dec 8).
 * - A row opens that pro's Vendor compliance detail (?vendor=…&from=background); the pro named by ?vendor= is
 *   highlighted.
 * - "Vendor rejected": after Reject on AD05 the page opens with an error banner, "<pro> rejected: <reason>", as Figma
 *   draws it for Copper State Rooter (Unqualified); other reasons say why in the same place. The table doesn't change
 *   (a rejection doesn't change the check). The banner can be dismissed.
 */
export default function BackgroundCheckTracker(_: ScreenProps) {
  const [params] = useSearchParams();
  const state = useVendorState();
  const crumb = useAdminCrumb('Background check tracker');
  const picked = vendorById(params.get('vendor'));
  const rejected = picked && state.decisions[picked.id]?.kind === 'rejected' ? picked : undefined;
  const [dismissed, setDismissed] = useState(false);

  const passed30 = VENDORS.filter((v) => v.check.status === 'Passed' && v.check.startedOn && daysFromToday(v.check.startedOn) >= -30).length;
  const due30 = VENDORS.filter((v) => v.check.recheckOn && daysFromToday(v.check.recheckOn) >= 0 && daysFromToday(v.check.recheckOn) <= 30).length;
  const count = (s: string) => VENDORS.filter((v) => v.check.status === s).length;

  const banner = () => {
    const d = rejected && state.decisions[rejected.id];
    if (!rejected || !d || d.kind !== 'rejected') return null;
    const why =
      d.reason === 'unqualified' && rejected.check.status === 'Adverse'
        ? 'Failed qualification after an adverse background check (FCRA steps complete).'
        : `${REJECT_REASONS[d.reason].hint}.`;
    return (
      <Banner tone="error" title={`${rejected.name} rejected: ${REJECT_REASONS[d.reason].label}`} onClose={() => setDismissed(true)}>
        {why} Not live; a recheck is allowed after {RECHECK_AFTER}.
      </Banner>
    );
  };

  return (
    <AdminPage
      active="vendors"
      breadcrumb={crumb}
      title="Background check tracker"
      subtitle="Status per vendor and re-check dates · vendors pay check fees at the provider’s cost"
    >
      {!dismissed && banner()}
      <div className="hc-support__tiles">
        <StatTile label="Pending" value={count('Pending')} meta="Quote-only while pending" />
        <StatTile label="Passed (30 days)" value={passed30} />
        <StatTile className="hc-support__tile-alert" label="Adverse" value={count('Adverse')} meta="To T&S and admin" />
        <StatTile label="Re-checks due in 30 days" value={due30} />
      </div>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table">
          <thead>
            <tr>
              <th scope="col">Vendor</th>
              <th scope="col">Status</th>
              <th scope="col" className="hc-admin-nowrap">Started · re-check</th>
              <th scope="col">Fee</th>
            </tr>
          </thead>
          <tbody>
            {VENDORS.map((v) => (
              <tr key={v.id} className={picked?.id === v.id ? 'is-current' : undefined}>
                <th scope="row">
                  <RowLink to={adminPath('AD05', `?vendor=${v.id}&from=background`)}>
                    <span className="hc-admin-cell">
                      <span>{v.name}</span>
                      <span className="hc-small hc-muted">
                        {v.metro} · {v.trades.split(',')[0]}
                      </span>
                    </span>
                  </RowLink>
                </th>
                <td>
                  <span className="hc-ad06-status">
                    <StatusPill label={v.check.status} tone={BG_TONE[v.check.status]} />
                    {v.check.flag && <StatusPill label={v.check.flag} tone="danger" />}
                  </span>
                </td>
                <td className="hc-admin-nowrap">
                  <span className="hc-admin-cell">
                    <span>{v.check.started}</span>
                    {v.check.nextRecheck !== '—' && <span className="hc-small hc-muted">Re-check {v.check.nextRecheck}</span>}
                  </span>
                </td>
                <td className="hc-admin-nowrap">{v.check.fee}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hc-small hc-muted">
        A failed background re-check goes to trust and safety and admin to decide; it does not suspend automatically.
      </p>
    </AdminPage>
  );
}
