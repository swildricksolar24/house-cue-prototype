import { useState } from 'react';
import { onActivateKey } from '../../shells/DialogClose';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Pagination } from '../../../components/Pagination/Pagination';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { useRepairAnswers } from '../../prototype/tenantConfirmations';
import { useTenantEmergency } from '../../prototype/tenantEmergency';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { useTenantRequests } from '../../prototype/tenantRequests';
import { useOwnerJobs } from '../../prototype/ownerJobs';
import { useNewUser } from '../../prototype/newUser';
import { ownerJobRow } from './_owner-jobs';
import { utilityPaths } from '../../shells/navPaths';
import { PRO_INFO } from './_property-alerts-vendors';
import { emergencyRow } from './_tenant-emergency';
import { jobIconKind, TaskIcon } from './_task-icon';
import { endedOn, groupTone, OWNER_DIY_JOBS, OWNER_PAST_JOBS, ownerWording, TENANT_GROUPS, tenantGroup, tenantJobList, type TenantGroup, type TenantJob } from './_tenant-jobs';
import './C40-my-jobs.css';

/**
 * Review change: a new homeowner or tenant (prototype/newUser.ts) with nothing of their own yet (no job they started, no
 * request they sent, no emergency): Jobs shows its empty state and Home says there's nothing yet
 */
export function useNoJobsYet(owner: boolean): boolean {
  const newUser = useNewUser();
  const { persona } = useTenantInvite();
  const requests = useTenantRequests(persona.tenantId);
  const emergency = useTenantEmergency();
  const { jobs } = useOwnerJobs();
  if (newUser !== (owner ? 'homeowner' : 'tenant')) return false;
  return !emergency && (owner ? jobs.length === 0 : requests.length === 0);
}

/** Status only: shown under the list on Jobs and Home */
const TENANT_JOBS_NOTE =
  'Your landlord shows project status only. Prices and invoices aren’t shown, and earlier tenants’ requests are never shown.';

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
 * a card of their own); `filters={false}` hides the filter buttons. `whenInJob` (web, Home's Requests and visits) puts the
 * When under the job's name instead of in a column of its own. `jobIcons` shows an icon for each job, to the left of its
 * name (_task-icon.tsx jobIconKind). `owner` (the homeowner's Home and Jobs) words the statuses for someone with no
 * landlord (ownerWording). `pageSize` (My jobs' Past jobs) lists every job in the groups, not two per status, newest
 * first, that many a page with a page tracker (Pagination) under them; the page is kept in the address (?past=2), and a job
 * opened from it carries the page so Back returns there.
 */
export function TenantJobsList({
  device,
  from,
  newRequest = true,
  showNote = true,
  groups = TENANT_GROUPS.map((g) => g.key),
  filters = true,
  whenInJob = false,
  jobIcons = false,
  owner = false,
  pageSize,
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
  /** Web: the When line under the job's name, no When column (Home's Requests and visits) */
  whenInJob?: boolean;
  /** An icon for each job, left of its name (Home's Requests and visits) */
  jobIcons?: boolean;
  /** The homeowner's view: no "With your landlord" statuses */
  owner?: boolean;
  /** Every job in the groups, newest first, this many a page with a page tracker (My jobs' Past jobs) */
  pageSize?: number;
}) {
  const navigate = useNavigate();
  const { persona } = useTenantInvite();
  // Re-render when a request is sent, an answer to "Is it fixed?" changes, or an emergency is raised
  useTenantRequests(persona.tenantId);
  useRepairAnswers();
  const emergency = useTenantEmergency();
  // Review change: the homeowner's saved jobs (New job: drafts, finding pros, visit booked) come first, all of them
  const { jobs: ownerJobs, done: doneTasks } = useOwnerJobs();
  // Review change: the new homeowner sees only the jobs they start, none of the sample ones
  const freshOwner = useNewUser() === 'homeowner' && owner;
  const savedRows = owner ? ownerJobs.map((j) => ownerJobRow(j, from)) : [];
  const [filter, setFilter] = useState<'all' | TenantGroup>('all');
  const [params, setParams] = useSearchParams();

  const list: TenantJob[] = [...(emergency ? [emergencyRow(emergency)] : []), ...(freshOwner ? [] : tenantJobList(persona))].map((j) =>
    owner ? ownerWording(j) : j,
  );
  // Review change: the homeowner's own DIY jobs (never on the tenant's lists)
  // Review change: a DIY job whose Plan task was marked done this visit is listed as done
  if (owner && !freshOwner)
    list.push(
      ...OWNER_DIY_JOBS.map((j): TenantJob =>
        j.diy?.task && doneTasks.includes(j.diy.task) ? { ...j, status: 'Done by you', tone: 'success', kind: 'closed', next: 'Done today', when: 'Today' } : j,
      ),
      // Review change: the homeowner's older job history (Home still shows two per status, so only Past jobs gets more)
      ...OWNER_PAST_JOBS,
    );
  const order = TENANT_GROUPS.map((g) => g.key);
  // Review change: two jobs per status (the first two of each), so each status has a second example
  // Review change: a paged list (My jobs' Past jobs) shows them all
  const perStatus = [...savedRows, ...(pageSize ? list : list.filter((j, i) => list.slice(0, i).filter((x) => x.status === j.status).length < 2))];
  // Review change: the homeowner's saved jobs sit at the top, newest first, then the rest by group
  const saved = (j: TenantJob) => (savedRows.includes(j) ? 0 : 1);
  const sorted = perStatus
    .filter((j) => groups.includes(tenantGroup(j)))
    .sort((a, b) => saved(a) - saved(b) || order.indexOf(tenantGroup(a)) - order.indexOf(tenantGroup(b)) || (pageSize ? endedOn(b) - endedOn(a) : 0));
  const filtered = filter === 'all' ? sorted : sorted.filter((j) => tenantGroup(j) === filter);
  // Review change: the page tracker (paged lists only); the page is kept in ?past=
  const pageCount = pageSize ? Math.max(1, Math.ceil(filtered.length / pageSize)) : 1;
  const page = Math.min(pageCount, Math.max(1, Number(params.get('past')) || 1));
  const setPage = (p: number) =>
    setParams(
      (q) => {
        if (p > 1) q.set('past', String(p));
        else q.delete('past');
        return q;
      },
      { replace: true },
    );
  const shown = pageSize ? filtered.slice((page - 1) * pageSize, page * pageSize) : filtered;
  const pastParam = pageSize && page > 1 ? `&past=${page}` : '';
  const pager = pageCount > 1 && <Pagination className="hc-c40-pages" page={page} pageCount={pageCount} onPageChange={setPage} label="Past projects pages" />;
  const count = (f: 'all' | TenantGroup) => (f === 'all' ? sorted.length : sorted.filter((j) => tenantGroup(j) === f).length);
  const when = (j: TenantJob) => j.when ?? j.next;
  const vendorLine = (name?: string) => {
    const info = name ? PRO_INFO[name] : undefined;
    return info ? [info.trade, info.rating ? `★ ${info.rating}` : null, info.phone].filter(Boolean).join(' · ') : null;
  };
  const open = (j: TenantJob) => () =>
    j.href
      ? navigate(j.href)
      : j.id === 'emergency'
      ? navigate(utilityPaths.emergency)
      : // Review change: a DIY job still to do opens its Plan task page (C12), with Mark done and the DIY coach
        j.diy?.task
        ? navigate(`${screenPath('C12')}?task=${j.diy.task}&from=${from}`)
        : navigate(`${screenPath('C18')}?job=${encodeURIComponent(j.id)}&from=${from}${pastParam}`);
  // Review change: the job's icon in a tile, left of its name
  const jobIcon = (j: TenantJob) =>
    jobIcons ? (
      <span className="hc-c40-job-icon" aria-hidden>
        <TaskIcon kind={j.icon ?? jobIconKind(j.title)} />
      </span>
    ) : null;
  const rowClass = (j: TenantJob, base: string) => [base, j.kind === 'closed' && 'hc-c40-row--done'].filter(Boolean).join(' ');

  const chips = (counts: boolean) => (
    <ChipGroup role="radiogroup" aria-label="Show projects">
      {[{ key: 'all' as const, label: 'All' }, ...TENANT_GROUPS.filter((g) => groups.includes(g.key))].map((f) => (
        <Chip
          key={f.key}
          role="radio"
          aria-checked={filter === f.key}
          // Each group's button is tinted in its status colour (All stays plain)
          className={f.key !== 'all' ? `hc-c40-chip--${f.key}` : undefined}
          selected={filter === f.key}
          onClick={() => setFilter(f.key)}
        >
          {f.label}
          {counts && <span className="hc-c40-chip__count">{count(f.key)}</span>}
        </Chip>
      ))}
    </ChipGroup>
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
                  {jobIcon(j)}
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
        {pager}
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
        {newRequest && <Button onClick={() => navigate(`${screenPath('C13')}?from=${from}`)}>New project</Button>}
      </div>
      )}
      {shown.length ? (
        // No inner border: the table runs edge to edge across its card (Jobs and Home)
        <div className="hc-c40-table-wrap hc-c40-table-wrap--flush">
          <table className={['hc-c40-table', 'hc-c40-table--tenant', whenInJob && 'hc-c40-table--when-in-job'].filter(Boolean).join(' ')}>
            <thead>
              <tr>
                <th scope="col">Project</th>
                <th scope="col">Vendor</th>
                {!whenInJob && <th scope="col">When</th>}
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((j) => (
                <tr key={j.id} className={rowClass(j, 'hc-c40-row--link')} onClick={open(j)} onKeyDown={onActivateKey(open(j))} tabIndex={0}>
                  <th scope="row">
                    {whenInJob || jobIcons ? (
                      // Review change: on Home's Requests and visits the job's icon is on the left and the When sits under
                      // the job's name
                      <div className="hc-c40-job-cell">
                        {jobIcon(j)}
                        {whenInJob ? (
                          <div className="hc-c40-job">
                            <span>{j.title}</span>
                            <span className="hc-small hc-muted">{when(j)}</span>
                          </div>
                        ) : (
                          <span>{j.title}</span>
                        )}
                      </div>
                    ) : (
                      j.title
                    )}
                  </th>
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
                  {!whenInJob && <td>{when(j)}</td>}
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
      {pager}
      {note}
    </>
  );
}
