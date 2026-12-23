import { useState, type ReactNode } from 'react';
import { onActivateKey } from '../../shells/DialogClose';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Pagination } from '../../../components/Pagination/Pagination';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { DataTable, TableActionsRow } from '../../../components/DataTable/DataTable';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { useRepairAnswers } from '../../prototype/tenantConfirmations';
import { useTenantEmergency } from '../../prototype/tenantEmergency';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { useTenantRequests } from '../../prototype/tenantRequests';
import { useOwnerJobs } from '../../prototype/ownerJobs';
import { useNewUser } from '../../prototype/newUser';
import { ownerJobRow } from './_owner-jobs';
import { applyProjectState, isQuoteRecord, useProjectStates } from './_project-data';
import { QUOTE_REQUESTS } from '../../data/quotes';
import { useProjectEdits, withEditedTitle } from './_project-edits';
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
  // Review change (quotes and projects are separate): a request still getting quotes isn't a project yet
  return !emergency && (owner ? !jobs.some((j) => j.stage === 'booked') : requests.length === 0);
}

/** Status only: shown under the list on Jobs and Home */
const TENANT_JOBS_NOTE =
  'Your landlord shows project status only. Prices and invoices aren’t shown, and earlier tenants’ requests are never shown.';

/**
 * Review change: the jobs a list shows, in its order (before the status buttons, search and paging), shared by the list
 * and by useProjectCount, so a property's Projects tab count always matches the projects on it
 */
export function useListedJobs(owner: boolean, from: 'jobs' | 'home', groups: TenantGroup[], pageSize?: number): TenantJob[] {
  const { persona } = useTenantInvite();
  useTenantRequests(persona.tenantId);
  useRepairAnswers();
  const emergency = useTenantEmergency();
  // Review change: the homeowner's saved jobs (New job: drafts, finding pros, visit booked) come first, all of them
  const { jobs: ownerJobs, done: doneTasks } = useOwnerJobs();
  // Review change: the new homeowner sees only the jobs they start, none of the sample ones
  const freshOwner = useNewUser() === 'homeowner' && owner;
  const savedRows = owner ? ownerJobs.filter((j) => j.stage === 'booked').map((j) => ownerJobRow(j, from)) : [];
  // Review change (quotes and projects are separate): a request is listed under Quotes (_quotes.tsx) until its vendor is
  // chosen; then it's a project, and listed here
  const projectStates = useProjectStates();
  const quoteRows: TenantJob[] = owner && !freshOwner ? QUOTE_REQUESTS.filter((r) => projectStates[r.id]?.chosen).map((r) => ({ id: r.id, title: r.title, status: 'Ready to compare', tone: 'success', kind: 'open', stage: 'quotes-ready', next: '' })) : [];

  // Review change (Edit Project): a project renamed with Edit shows its new name
  const edits = useProjectEdits();
  const list: TenantJob[] = [...(emergency ? [emergencyRow(emergency)] : []), ...(freshOwner ? [] : tenantJobList(persona))].map((j) =>
    owner ? withEditedTitle(ownerWording(j), edits) : j,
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
  // Review change (project page): each row as you left its project this visit (booked, signed off, declined …)
  const sampleJobs = tenantJobList(persona);
  const shown = owner ? list.filter((j) => !isQuoteRecord(j.id, sampleJobs, projectStates[j.id])).map((j) => applyProjectState(j, projectStates[j.id])) : list;
  const perStatus = [...savedRows, ...quoteRows].map((j) => withEditedTitle(applyProjectState(j, projectStates[j.id]), edits)).concat(pageSize ? shown : shown.filter((j, i) => shown.slice(0, i).filter((x) => x.status === j.status).length < 2));
  const savedIds = new Set([...savedRows, ...quoteRows].map((j) => j.id));
  // Review change: the homeowner's saved jobs sit at the top, newest first, then the rest by group
  const saved = (j: TenantJob) => (savedIds.has(j.id) ? 0 : 1);
  const sorted = perStatus
    .filter((j) => groups.includes(tenantGroup(j)))
    .sort((a, b) => saved(a) - saved(b) || order.indexOf(tenantGroup(a)) - order.indexOf(tenantGroup(b)) || (pageSize ? endedOn(b) - endedOn(a) : 0));
  return sorted;
}

/** Review change: how many projects the homeowner's Projects page lists: the current ones and every past one */
export function useProjectCount(): number {
  const current = useListedJobs(true, 'jobs', ['upcoming', 'active']);
  const past = useListedJobs(true, 'jobs', ['past'], 1);
  return current.length + past.length;
}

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
 * a card of their own); `filters={false}` hides the filter buttons (the homeowner's Projects: its summary boxes filter instead). `whenInJob` (web, Home's Requests and visits) puts the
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
  actions,
  only,
}: {
  /** Review change (summary boxes): just these projects, in this order (a box picked at the top of Projects) */
  only?: string[];
  device: 'mobile' | 'web';
  /** Review change: at the end of the search line (New Project), with the search, Filter and Sort on one line */
  actions?: ReactNode;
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
  const flow = useFlow();
  const { persona } = useTenantInvite();
  // Re-render when a request is sent, an answer to "Is it fixed?" changes, or an emergency is raised
  useTenantRequests(persona.tenantId);
  useRepairAnswers();
  // The jobs this list shows (before its status buttons and paging): shared with the Projects tab's count
  const sorted = useListedJobs(owner, from, groups, pageSize);
  const [filter, setFilter] = useState<'all' | TenantGroup>('all');
  const [params, setParams] = useSearchParams();
  const filtered = only ? only.flatMap((id) => sorted.find((j) => j.id === id) ?? []) : filter === 'all' ? sorted : sorted.filter((j) => tenantGroup(j) === filter);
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
  const pastParam = pageSize && page > 1 ? `&past=${page}` : '';
  const inProperty = params.get('tab') === 'jobs';
  const count = (f: 'all' | TenantGroup) => (f === 'all' ? sorted.length : sorted.filter((j) => tenantGroup(j) === f).length);
  const when = (j: TenantJob) => j.when ?? j.next;
  const vendorLine = (name?: string) => {
    const info = name ? PRO_INFO[name] : undefined;
    return info ? [info.trade, info.rating ? `★ ${info.rating}` : null, info.phone].filter(Boolean).join(' · ') : null;
  };
  const open = (j: TenantJob) => () =>
    j.href
      ? // A saved project opens the project page; on a property's Projects tab it stays in that property
        navigate(inProperty && j.href.startsWith(screenPath('C18')) ? j.href.replace(/([?&])from=jobs\b/, '$1from=property') : j.href)
      : j.id === 'emergency'
      ? navigate(utilityPaths.emergency)
      : // Review change: a DIY job still to do opens its Plan task page (C12), with Mark done and the DIY coach
        j.diy?.task
        ? navigate(`${screenPath('C12')}?task=${j.diy.task}&from=${from}`)
        : // Review change (project page): on a property's Projects tab the project stays in that property (its menu and
          // breadcrumb)
          navigate(`${screenPath('C18')}?job=${encodeURIComponent(j.id)}&from=${inProperty ? 'property' : from}${pastParam}`);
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

  // Review change: the list now uses the shared DataTable (search, sort, a Filter menu for Vendor and Status, columns
  // dragged into another order on web; on the phone the same rows as a list with search, filter and Sort by). The status
  // buttons above it stay (they pick a group). A paged list (Past projects) is searched across all its projects on the
  // phone and on web: the table pages the found rows itself (DataTable's page)
  const tableId = `projects-${owner ? 'owner' : 'tenant'}-${from}-${groups.join('-')}`;
  const tableLabel = groups.length === 1 && groups[0] === 'past' ? 'past projects' : 'projects';
  const vendorText = (j: TenantJob) => j.vendor ?? 'Not booked yet';
  const searchText = (j: TenantJob) => [when(j), vendorLine(j.vendor) ?? ''].join(' ');
  // When as a timestamp, so it sorts by date ("Today" is the newest); a job with no date sorts last
  const whenValue = (j: TenantJob) => endedOn(j) || null;
  const statusCol = {
    key: 'status',
    label: 'Status',
    filter: true,
    value: (j: TenantJob) => j.status,
    render: (j: TenantJob) => <StatusPill label={j.status} tone={groupTone(j)} />,
  };

  if (device === 'mobile') {
    // The phone pages the found rows itself, so search and filter cover every project in the list
    const listPage = (found: TenantJob[]) => {
      const pages = pageSize ? Math.max(1, Math.ceil(found.length / pageSize)) : 1;
      const at = Math.min(pages, page);
      return { pageRows: pageSize ? found.slice((at - 1) * pageSize, at * pageSize) : found, pages, at };
    };
    return (
      <>
        {filters && !only && chips(false)}
        {filtered.length ? (
          <DataTable<TenantJob>
            id={tableId}
            label={tableLabel}
            actions={actions}
            compactTools={!!actions}
            layout="list"
            rows={filtered}
            rowKey={(j) => j.id}
            searchText={searchText}
            columns={[
              { key: 'project', label: 'Project', value: (j) => j.title, render: (j) => j.title },
              { key: 'vendor', label: 'Vendor', filter: true, value: vendorText, render: vendorText },
              { key: 'when', label: 'When', value: whenValue, render: when },
              statusCol,
            ]}
            renderList={(found) => {
              const { pageRows, pages, at } = listPage(found);
              return (
                <>
                  <div className="hc-c40-tenant-list">
                    {pageRows.map((j) => (
                      <div key={j.id} className={rowClass(j, 'hc-c40-tenant-row hc-c40-tenant-row--link')} onClick={open(j)} onKeyDown={onActivateKey(open(j))} role="button" tabIndex={0}>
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
                    ))}
                  </div>
                  {pages > 1 && <Pagination className="hc-c40-pages" page={at} pageCount={pages} onPageChange={setPage} label="Past projects pages" />}
                </>
              );
            }}
          />
        ) : (
          <>
            {actions && <TableActionsRow>{actions}</TableActionsRow>}
            <div className="hc-c40-tenant-list">{empty}</div>
          </>
        )}
        {note}
      </>
    );
  }

  return (
    <>
      {/* The filters, with New request on the same line at the right (opens <from> / Report an issue) */}
      {((filters && !only) || newRequest) && (
      <div className="hc-c40-tenant-bar">
        {filters && !only && chips(true)}
        {newRequest && <Button onClick={() => flow.go('C13', `?from=${from}`)}>New project</Button>}
      </div>
      )}
      {filtered.length ? (
        // No inner border: the table runs edge to edge across its card (Jobs and Home)
        <DataTable<TenantJob>
          id={tableId}
          label={tableLabel}
          actions={actions}
          compactTools={!!actions}
          rows={filtered}
          page={(found) => {
            if (!pageSize) return { rows: found };
            const pages = Math.max(1, Math.ceil(found.length / pageSize));
            const at = Math.min(pages, page);
            return {
              rows: found.slice((at - 1) * pageSize, at * pageSize),
              after: pages > 1 && <Pagination className="hc-c40-pages" page={at} pageCount={pages} onPageChange={setPage} label="Past projects pages" />,
            };
          }}
          rowKey={(j) => j.id}
          onRowClick={(j) => open(j)()}
          rowClassName={(j) => rowClass(j, 'hc-c40-row--link')}
          searchText={searchText}
          wrapClassName="hc-c40-table-wrap hc-c40-table-wrap--flush"
          tableClassName={['hc-c40-table', 'hc-c40-table--tenant', whenInJob && 'hc-c40-table--when-in-job'].filter(Boolean).join(' ')}
          columns={[
            {
              key: 'project',
              label: 'Project',
              rowHeader: true,
              // With the When under the name (whenInJob) there's no When column, so the name sorts by text only
              value: (j) => j.title,
              render: (j) =>
                whenInJob || jobIcons ? (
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
                ),
            },
            {
              key: 'vendor',
              label: 'Vendor',
              filter: true,
              value: vendorText,
              render: (j) =>
                j.vendor ? (
                  <div className="hc-c40-vendor">
                    <span className="hc-medium-semibold">{j.vendor}</span>
                    {vendorLine(j.vendor) && <span className="hc-small hc-muted">{vendorLine(j.vendor)}</span>}
                  </div>
                ) : (
                  <span className="hc-muted hc-c40-unbooked">Not booked yet</span>
                ),
            },
            ...(whenInJob ? [] : [{ key: 'when', label: 'When', value: whenValue, render: when }]),
            statusCol,
          ]}
        />
      ) : (
        <>
          {actions && <TableActionsRow>{actions}</TableActionsRow>}
          {empty}
        </>
      )}
      {note}
    </>
  );
}
