import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { DataTable } from '../../../components/DataTable/DataTable';
import type { PortfolioProperty } from '../../data/sample';
import { useFlow } from '../../prototype/flow';
import { useDetails, useTenants } from '../../prototype/portfolio';
import { jobPlace, OTHER_JOBS, portfolioJobs, reports } from './_jobs';
import { KNOWN_VENDORS } from './_known-vendor-dialog';
import { isQuiet, setItemQuiet, useItemQuiet } from './_quiet';
import { QuietButtons, QuietList, type Quietable } from './_quiet-ui';
import { plural, wholeDollars } from '../../format';
import './_property-alerts-vendors.css';


/** unit: the unit it's about ('A', '—' for a one-unit home), none for the whole property (budget) */
type Alert = { id: string; tone: StatusTone; level: string; title: string; detail: string; unit?: string; action?: { label: string; onClick: () => void }; /** What stays as it is while it's snoozed or ignored */ leave?: string };
/** With its Snooze and Ignore; the id has what it says, so it comes back when that changes */
type Notice = Alert & { quiet: Quietable };

/**
 * Review change: a property page's Lifecycle Notices (was Alerts; now a tab): what needs attention at this property, worst first. From its jobs (approval
 * needed, quotes ready, work to sign off, a pro who couldn't get in, overdue maintenance, a frozen payment), its budget
 * (spent more than budgeted this month) and its tenants (moving out, invite not accepted, a vacant unit). Each says
 * what's up and offers the next step (open the job on Jobs, or the unit's page). Invented sample data.
 */
/** Review change: with `unit`, only that unit's notices (a unit's page) */
export const useNotices = (p: PortfolioProperty, unit?: string): Notice[] => useAllNotices(p, unit).filter((a) => !isQuiet(a.quiet.now));

/** Those you snoozed or ignored too */
function useAllNotices(p: PortfolioProperty, unit?: string): Notice[] {
  const quiet = useItemQuiet();
  const flow = useFlow();
  const tenants = useTenants(p);
  const LEAVE: Partial<Record<string, string>> = { approval: 'Your tenant is still waiting for your answer.', 'quotes-ready': 'No one is booked until you choose.', 'sign-off': 'The payment isn’t released until you sign off.', 'needs-access': 'The pro won’t come back until there’s a new time.' };
  const openJob = (id: string) => () => flow.go('C86', `?job=${id}`);
  // A one-door home's tenant is on its property page (Tenant tab)
  const openUnit = (unit: string) => () => flow.go('C79', unit === '—' ? `?property=${p.id}&tab=tenant` : `?property=${p.id}&unit=${encodeURIComponent(unit)}`);
  const unitOf = (prop: string) => jobPlace(prop).unit;
  const where = (prop: string) => (unitOf(prop) ? `Unit ${unitOf(prop)} · ` : '');

  const alerts: Alert[] = [];
  for (const j of portfolioJobs().filter((x) => p.address.startsWith(jobPlace(x.property).street))) {
    const job = (level: string, tone: StatusTone, detail: string, label = 'Open project') =>
      alerts.push({ id: j.id, tone, level, title: j.title, detail: `${where(j.property)}${detail}`, unit: unitOf(j.property) || '—', leave: LEAVE[j.stage], action: { label, onClick: openJob(j.id) } });
    if (j.stage === 'approval') job(j.tag.tone === 'danger' ? 'Urgent' : 'Needs you', j.tag.tone === 'danger' ? 'danger' : 'warning', `Needs your approval · waiting ${j.when}`, 'Review');
    else if (j.stage === 'quotes-ready') job('Needs you', 'warning', 'Quotes are in · pick one to book');
    else if (j.stage === 'sign-off') job('Needs you', 'warning', 'Work is done · sign off to release the payment');
    else if (j.stage === 'needs-access') job('Needs you', 'warning', 'The pro couldn’t get in · reschedule the visit');
    else if (j.stage === 'overdue') job('Overdue', 'danger', `Upkeep task · ${j.when.toLowerCase()}`, 'Open task');
    else if (j.stage === 'disputed') job('Heads up', 'info', 'Payment frozen while the dispute is open');
  }
  const over = p.spent.month - p.budget.month;
  if (over > 0) alerts.push({ id: 'budget', tone: 'danger', level: 'Budget', title: `Over budget by ${wholeDollars(over)} this month`, detail: `${wholeDollars(p.spent.month)} spent of ${wholeDollars(p.budget.month)} in November` });
  for (const t of tenants) {
    const unit = t.unit === '—' ? '' : `Unit ${t.unit} · `;
    if (/^Moving out/.test(t.status))
      alerts.push({ id: `move-${t.id}`, unit: t.unit, tone: 'info', level: 'Heads up', title: `${t.name} is moving out`, detail: `${unit}${t.status.replace(/^Moving out/, 'Leaving')} · plan the turnover`, action: { label: t.unit === '—' ? 'View tenant' : 'View unit', onClick: openUnit(t.unit) } });
    else if (t.status === 'Invite pending')
      alerts.push({ id: `invite-${t.id}`, unit: t.unit, tone: 'info', level: 'Heads up', title: `${t.name} hasn’t joined yet`, detail: `${unit}Invite ${t.since.replace(/^Sent/, 'sent')} · resend it from ${t.unit === '—' ? 'the Tenant tab' : 'the unit'}`, action: { label: t.unit === '—' ? 'View tenant' : 'View unit', onClick: openUnit(t.unit) } });
    else if (t.status === 'Vacant')
      alerts.push({ id: `vacant-${t.id}`, unit: t.unit, tone: 'neutral', level: 'Vacant', title: `${t.unit === '—' ? 'The home' : `Unit ${t.unit}`} is empty`, detail: `${t.since} · invite the next tenant when it’s ready`, action: { label: t.unit === '—' ? 'View tenant' : 'View unit', onClick: openUnit(t.unit) } });
  }
  const rank: Record<StatusTone, number> = { danger: 0, warning: 1, info: 2, neutral: 3, success: 4 };
  alerts.sort((a, b) => rank[a.tone] - rank[b.tone]);
  const here = unit !== undefined && unit !== '—' ? alerts.filter((a) => a.unit === unit) : alerts;
  return here.map((a) => {
    const id = `notice:${p.id}:${a.id}:${a.title}:${a.level}`;
    return { ...a, quiet: { id, text: a.title, leave: a.leave, now: quiet[id], set: (q) => setItemQuiet(id, q) } };
  });
}

/** Review change: the Lifecycle Notices tab's content on a property's page */
export function NoticesList({ property: p, unit }: { property: PortfolioProperty; unit?: string }) {
  const all = useAllNotices(p, unit);
  const alerts = all.filter((a) => !isQuiet(a.quiet.now));
  return (
    <div className="hc-pav">
      {alerts.length === 0 ? (
        <p className="hc-medium hc-muted">{all.length ? 'Nothing needs you right now.' : `No notices. Everything at ${p.short} is on track.`}</p>
      ) : (
        // Review change: a table with a header row, like the Tenants and Jobs tabs
        // Review change: the table now uses the shared DataTable (search, sort, a Level filter, columns dragged into
        // another order)
        <DataTable<Notice>
          id="property-notices"
          label="lifecycle notices"
          rows={alerts}
          rowKey={(a) => a.id}
          searchText={(a) => a.detail}
          wrapClassName="hc-pav__table"
          tableClassName="hc-pav-dt hc-pav-dt--notice"
          columns={[
            // Review change: each column carries its width (its track in the row grid) and alignment, so both move with it
            { key: 'level', label: 'Level', width: '96px', filter: true, value: (a) => a.level, render: (a) => <StatusPill label={a.level} tone={a.tone} /> },
            {
              key: 'notice',
              label: 'Notice',
              width: 'minmax(0, 1fr)',
              className: 'hc-pav__text',
              value: (a) => a.title,
              render: (a) => (
                <>
                  <span className="hc-medium-semibold">{a.title}</span>
                  <span className="hc-small hc-muted">{a.detail}</span>
                  <span className="hc-need-foot">
                    <QuietButtons item={a.quiet} />
                  </span>
                </>
              ),
            },
            {
              key: 'next',
              label: 'Next step',
              fixed: true,
              width: '96px',
              className: 'hc-pav__col--end hc-pav__col--next',
              render: (a) =>
                a.action && (
                  <button type="button" className="hc-pav__action" onClick={a.action.onClick}>
                    <StatusPill label={a.action.label} tone="neutral" />
                  </button>
                ),
            },
          ]}
        />
      )}
      <QuietList key={`${p.id}:${unit}`} items={all.map((a) => a.quiet)} />
    </div>
  );
}

/** Trades and phones for the pros in the sample jobs (invented) */
/** Review change: exported, so the tenant Jobs page shows the same vendor details (trade, rating, phone) */
export const PRO_INFO: Record<string, { trade: string; rating?: number; phone: string }> = {
  'Sonoran Plumbing Co.': { trade: 'Plumbing', rating: 4.8, phone: '602-555-0118' },
  'Roadrunner Rooter': { trade: 'Plumbing', rating: 4.6, phone: '602-555-0163' },
  'Camelback Electric': { trade: 'Electrical', rating: 4.9, phone: '602-555-0177' },
  'Mesa Spark Electrical': { trade: 'Electrical', rating: 4.5, phone: '480-555-0129' },
  'Saguaro Appliance Repair': { trade: 'Appliances', rating: 4.7, phone: '520-555-0145' },
  'Valley Fix-It': { trade: 'Handyman', rating: 4.4, phone: '602-555-0190' },
  'Bluequail Air': { trade: 'HVAC', rating: 4.8, phone: '602-555-0152' },
  'Desert Roof Co.': { trade: 'Roofing', rating: 4.8, phone: '520-555-0104' },
  'Desert Air Co.': { trade: 'HVAC', rating: 4.6, phone: '602-555-0136' },
  // Review change: the pros on Clara Clayton's unit jobs (tenant Jobs page)
  'Bluequail Air Service': { trade: 'HVAC', rating: 4.8, phone: '602-555-0152' },
  'Copperwick Pipe Co.': { trade: 'Plumbing', rating: 4.7, phone: '602-555-0181' },
  'Desert Shield Pest Control': { trade: 'Pest control', rating: 4.6, phone: '602-555-0124' },
  // Review change: pros who bid on Clara's and Marvin's jobs (tenant job details page)
  'Copper State Locksmith': { trade: 'Locksmith', rating: 4.7, phone: '602-555-0138' },
  'Saguaro Lock & Key': { trade: 'Locksmith', rating: 4.5, phone: '602-555-0171' },
  'Valley Lock Co.': { trade: 'Locksmith', rating: 4.4, phone: '602-555-0109' },
  'Zephyrline HVAC': { trade: 'HVAC', rating: 4.5, phone: '602-555-0166' },
  // Review change: the pros on the homeowner's past jobs (_tenant-jobs.ts OWNER_PAST_JOBS, from the items' History tabs)
  'Summit Tile & Roof': { trade: 'Roofing', rating: 4.7, phone: '480-555-0172' },
  'Greenline Irrigation': { trade: 'Irrigation', rating: 4.6, phone: '602-555-0134' },
  'Ocotillo Garage Doors': { trade: 'Garage doors', rating: 4.8, phone: '602-555-0126' },
  'Fernhollow Pool Care': { trade: 'Pool', rating: 4.6, phone: '480-555-0193' },
  'Ironwood Plumbing': { trade: 'Plumbing', rating: 4.7, phone: '602-555-0108' },
  'Cactus Duct Pros': { trade: 'Duct cleaning', rating: 4.5, phone: '602-555-0141' },
  'Clearwater Soft Water': { trade: 'Water treatment', rating: 4.6, phone: '480-555-0115' },
  'Pinnacle Appliance Repair': { trade: 'Appliances', rating: 4.8, phone: '602-555-0186' },
  'Saguaro Electric': { trade: 'Electrical', rating: 4.6, phone: '520-555-0157' },
  'Desert Door & Glass': { trade: 'Doors and windows', rating: 4.5, phone: '602-555-0147' },
  'Saguaro Fence Co.': { trade: 'Fencing', rating: 4.6, phone: '520-555-0133' },
};

type VendorRow = { name: string; trade: string; rating?: number; phone: string; note: string; group: 'worked' | 'usual' };

/**
 * Review change: a property page's Vendors & Contractors (now a tab): the pros who've worked here (from its jobs and the vendors
 * saved in Property details), with their trade, rating, phone and what they did here, then your usual pros for the
 * kinds of jobs open here (from the known-vendor list) that haven't been here yet. Invented sample data.
 */
/** Review change: with `unit`, only that unit's jobs and the vendors saved in its own Details (a unit's page) */
export function useVendors(p: PortfolioProperty, unit?: string): VendorRow[] {
  const details = useDetails(unit ? `${p.id}:${unit}` : p.id);
  const here = (prop: string) => p.address.startsWith(jobPlace(prop).street) && (!unit || unit === '—' || jobPlace(prop).unit === unit);
  const rows = new Map<string, VendorRow>();
  for (const j of OTHER_JOBS.filter((x) => here(x.property))) {
    const pro = j.facts.find(([label]) => label === 'Pro')?.[1];
    if (!pro || rows.has(pro)) continue;
    const info = PRO_INFO[pro];
    rows.set(pro, { name: pro, trade: info?.trade ?? 'Contractor', rating: info?.rating, phone: info?.phone ?? '—', note: `${j.title} · ${j.when}`, group: 'worked' });
  }
  for (const v of details.vendors.filter((x) => x.name.trim())) {
    if (rows.has(v.name)) continue;
    const info = PRO_INFO[v.name];
    rows.set(v.name, { name: v.name, trade: v.trade || info?.trade || 'Contractor', rating: info?.rating, phone: v.phone || info?.phone || '—', note: 'From Property details', group: 'worked' });
  }
  // Your usual pros for the trades of this property's open tenant reports
  const trades = [...new Set(reports.filter((r) => here(r.property)).map((r) => r.trade))];
  for (const trade of trades) {
    for (const v of KNOWN_VENDORS[trade]) {
      if (rows.has(v.name)) continue;
      rows.set(v.name, { name: v.name, trade, rating: v.rating, phone: PRO_INFO[v.name]?.phone ?? '—', note: `${plural(v.jobs, 'project')} for you · usually ${v.usual}`, group: 'usual' });
    }
  }
  return [...rows.values()];
}

/** Review change: the Vendors & Contractors tab's content on a property's page */
export function VendorsList({ property: p, unit }: { property: PortfolioProperty; unit?: string }) {
  const list = useVendors(p, unit);
  const groupTitle: Record<VendorRow['group'], string> = { worked: 'Worked here', usual: 'Your usual pros for projects open here' };
  const groupLabel: Record<VendorRow['group'], string> = { worked: 'Worked here', usual: 'Usual pro' };
  return (
    <div className="hc-pav">
      {list.length === 0 ? (
        <p className="hc-medium hc-muted">No pros have worked at {p.short} yet. Vendors you add in Property details show here.</p>
      ) : (
        // Review change: one table with a header row
        // Review change: the table now uses the shared DataTable (search, sort, a Source and Trade filter, columns dragged
        // into another order). The two groups (Worked here, Your usual pros for projects open here) were tinted rows
        // inside the table; a row can't sit between DataTable rows, so each vendor's group is its Source column, worked
        // here first
        <DataTable<VendorRow>
          id="property-vendors"
          label="vendors"
          rows={list}
          rowKey={(v) => v.name}
          searchText={(v) => [v.note, groupTitle[v.group]].join(' ')}
          wrapClassName="hc-pav__table"
          tableClassName="hc-pav-dt hc-pav-dt--vendor"
          columns={[
            {
              key: 'vendor',
              label: 'Vendor',
              // Review change: each column carries its width (its track in the row grid) and alignment, so both move with it
              width: 'minmax(0, 1fr)',
              className: 'hc-pav__text',
              value: (v) => v.name,
              render: (v) => (
                <>
                  <span className="hc-medium-semibold">{v.name}</span>
                  <span className="hc-small hc-muted">{v.note}</span>
                </>
              ),
            },
            { key: 'source', label: 'Source', width: '88px', filter: true, value: (v) => groupLabel[v.group], render: (v) => <span className="hc-small hc-muted">{groupLabel[v.group]}</span> },
            { key: 'trade', label: 'Trade', width: '112px', className: 'hc-pav__col--wide', filter: true, value: (v) => v.trade, render: (v) => <StatusPill label={v.trade} tone="neutral" /> },
            { key: 'rating', label: 'Rating', width: '56px', className: 'hc-pav__col--wide', value: (v) => v.rating ?? null, render: (v) => <span className="hc-small hc-pav__meta">{v.rating ? `★ ${v.rating}` : '—'}</span> },
            { key: 'phone', label: 'Phone', width: '120px', className: 'hc-pav__col--wide hc-pav__col--end', value: (v) => v.phone, render: (v) => <span className="hc-small hc-pav__meta">{v.phone}</span> },
          ]}
        />
      )}
    </div>
  );
}
