import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { useRepairAnswers } from '../../prototype/tenantConfirmations';
import { useTenantEmergency } from '../../prototype/tenantEmergency';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { useTenantRequests } from '../../prototype/tenantRequests';
import { utilityPaths } from '../../shells/navPaths';
import { PRO_INFO } from './_property-alerts-vendors';
import { emergencyRow } from './_tenant-emergency';
import { groupTone, TENANT_GROUPS, tenantGroup, tenantJobList, type TenantGroup, type TenantJob } from './_tenant-jobs';
import './C40-my-jobs.css';

/** Status only: shown under the list on Jobs and Home */
export const TENANT_JOBS_NOTE =
  'Your landlord shows job status only. Prices and invoices aren’t shown, and earlier tenants’ requests are never shown.';

/**
 * Review change: the tenant's jobs list, shared by the Jobs page (C40) and Home's Requests and visits card (C84) so the
 * two always match (the Jobs page is the model):
 * - All / Upcoming / Active / Past filters, colour-coded, with counts on web, and New request at the right (web);
 * - two jobs per status (the first two of each: an emergency, then a request just sent, come first), Upcoming → Active →
 *   Past;
 * - Job · Vendor (name, trade, rating, phone, or Not booked yet) · When · Status (pill in its group's colour);
 * - completed jobs faded; every row opens the job's details page (an emergency opens Emergency);
 * - phone: the same filters (no counts) and rows with the date, vendor and status.
 * `from` sets where the job page's breadcrumb and Report an issue lead back to. `newRequest={false}` leaves New request
 * out (the Jobs page shows it above its card). `groups` limits the list to some groups (the Jobs page lists Past jobs in
 * a card of their own); `filters={false}` hides the filter buttons.
 */
export function TenantJobsList({
  device,
  from,
  newRequest = true,
  showNote = true,
  groups = TENANT_GROUPS.map((g) => g.key),
  filters = true,
}: {
  device: 'mobile' | 'web';
  from: 'jobs' | 'home';
  newRequest?: boolean;
  /** The status-only note under the list (Home leaves it out) */
  showNote?: boolean;
  /** Which groups to list (default all three) */
  groups?: TenantGroup[];
  /** Show the filter buttons (default true) */
  filters?: boolean;
}) {
  const navigate = useNavigate();
  const { persona } = useTenantInvite();
  // Re-render when a request is sent, an answer to "Is it fixed?" changes, or an emergency is raised
  useTenantRequests(persona.tenantId);
  useRepairAnswers();
  const emergency = useTenantEmergency();
  const [filter, setFilter] = useState<'all' | TenantGroup>('all');

  const list: TenantJob[] = [...(emergency ? [emergencyRow(emergency)] : []), ...tenantJobList(persona)];
  const order = TENANT_GROUPS.map((g) => g.key);
  // Review change: two jobs per status (the first two of each), so each status has a second example
  const perStatus = list.filter((j, i) => list.slice(0, i).filter((x) => x.status === j.status).length < 2);
  const sorted = perStatus.filter((j) => groups.includes(tenantGroup(j))).sort((a, b) => order.indexOf(tenantGroup(a)) - order.indexOf(tenantGroup(b)));
  const shown = filter === 'all' ? sorted : sorted.filter((j) => tenantGroup(j) === filter);
  const count = (f: 'all' | TenantGroup) => (f === 'all' ? sorted.length : sorted.filter((j) => tenantGroup(j) === f).length);
  const when = (j: TenantJob) => j.when ?? j.next;
  const vendorLine = (name?: string) => {
    const info = name ? PRO_INFO[name] : undefined;
    return info ? [info.trade, info.rating ? `★ ${info.rating}` : null, info.phone].filter(Boolean).join(' · ') : null;
  };
  const open = (j: TenantJob) => () =>
    j.id === 'emergency' ? navigate(utilityPaths.emergency) : navigate(`${screenPath('C18')}?job=${encodeURIComponent(j.id)}&from=${from}`);
  const rowClass = (j: TenantJob, base: string) => [base, j.kind === 'closed' && 'hc-c40-row--done'].filter(Boolean).join(' ');

  const chips = (counts: boolean) => (
    <div className="hc-c40-chips" role="radiogroup" aria-label="Show jobs">
      {[{ key: 'all' as const, label: 'All' }, ...TENANT_GROUPS.filter((g) => groups.includes(g.key))].map((f) => (
        <button
          key={f.key}
          type="button"
          role="radio"
          aria-checked={filter === f.key}
          // Each group's button is tinted in its status colour (All stays plain)
          className={['hc-c40-chip', f.key !== 'all' && `hc-c40-chip--${f.key}`, filter === f.key && 'hc-c40-chip--selected'].filter(Boolean).join(' ')}
          onClick={() => setFilter(f.key)}
        >
          {f.label}
          {counts && <span className="hc-c40-chip__count">{count(f.key)}</span>}
        </button>
      ))}
    </div>
  );
  const empty = <p className="hc-medium hc-muted">Nothing here right now.</p>;
  const note = showNote ? <Banner tone="info">{TENANT_JOBS_NOTE}</Banner> : null;

  if (device === 'mobile') {
    return (
      <>
        {filters && chips(false)}
        <div className="hc-c40-tenant-list">
          {shown.length
            ? shown.map((j) => (
                <div key={j.id} className={rowClass(j, 'hc-c40-tenant-row hc-c40-tenant-row--link')} onClick={open(j)} role="button" tabIndex={0}>
                  <div className="hc-c40-tenant-row__text">
                    <p className="hc-medium-semibold">{j.title}</p>
                    <p className="hc-small hc-muted">
                      {when(j)}
                      {j.vendor ? ` · ${j.vendor}` : ''}
                    </p>
                    {vendorLine(j.vendor) && <p className="hc-small hc-muted">{vendorLine(j.vendor)}</p>}
                  </div>
                  <StatusPill label={j.status} tone={groupTone(j)} />
                </div>
              ))
            : empty}
        </div>
        {note}
      </>
    );
  }

  return (
    <>
      {/* The filters, with New request on the same line at the right (opens <from> / Report an issue) */}
      {(filters || newRequest) && (
      <div className="hc-c40-tenant-bar">
        {filters && chips(true)}
        {newRequest && <Button onClick={() => navigate(`${screenPath('C13')}?from=${from}`)}>New request</Button>}
      </div>
      )}
      {shown.length ? (
        // No inner border: the table runs edge to edge across its card (Jobs and Home)
        <div className="hc-c40-table-wrap hc-c40-table-wrap--flush">
          <table className="hc-c40-table hc-c40-table--tenant">
            <thead>
              <tr>
                <th scope="col">Job</th>
                <th scope="col">Vendor</th>
                <th scope="col">When</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((j) => (
                <tr key={j.id} className={rowClass(j, 'hc-c40-row--link')} onClick={open(j)} tabIndex={0}>
                  <th scope="row">{j.title}</th>
                  <td>
                    {j.vendor ? (
                      <div className="hc-c40-vendor">
                        <span className="hc-medium-semibold">{j.vendor}</span>
                        {vendorLine(j.vendor) && <span className="hc-small hc-muted">{vendorLine(j.vendor)}</span>}
                      </div>
                    ) : (
                      <span className="hc-muted hc-c40-unbooked">Not booked yet</span>
                    )}
                  </td>
                  <td>{when(j)}</td>
                  <td>
                    <StatusPill label={j.status} tone={groupTone(j)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        empty
      )}
      {note}
    </>
  );
}
