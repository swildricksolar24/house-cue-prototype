import { useState, type KeyboardEvent } from 'react';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input } from '../../../components/Input/Input';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import type { ScreenProps } from '../registry';
import { NEXT_BATCH, RowLink, SupportPage, supportPath, ticketPath } from './_console';
import { CUSTOMER, ticketById } from './_support-data';
import './SS06-customer-360.css';

export const TABS = ['Overview', 'Homes', 'Jobs', 'Payments and holds', 'Disputes', 'Agent history', 'Privacy and opt-outs'] as const;
export type Tab = (typeof TABS)[number];
/** Privacy and opt-outs is its own screen (SS22 Privacy and opt-out log): the tab opens it */
const NOT_YET: Tab[] = ['Privacy and opt-outs'];

/** Where the breadcrumb returns */
const FROM: Record<string, { label: string; to: (ticket: string) => string }> = {
  ticket: { label: 'Ticket detail', to: (t) => ticketPath(t, 'customer') },
  chat: { label: 'Live chat workspace', to: (t) => supportPath('SS05', `?ticket=${t}`) },
  people: { label: 'People', to: () => supportPath('SS06') },
};

type Person = {
  name: string;
  detail: string;
  type: 'Homeowner' | 'Pro';
  metro: 'Phoenix' | 'Tucson';
  plan: string;
  status: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral' | 'info';
  attention?: boolean;
  /** The page that holds their record */
  to: string;
};

/* Review change: everyone the console has a record for (Figma has no People list) */
const PEOPLE: Person[] = [
  {
    name: '2218 W Palm Ln',
    detail: 'Homeowner on #48213 · member since Mar 2026',
    type: 'Homeowner',
    metro: 'Phoenix',
    plan: 'Member · monthly',
    status: 'Active',
    tone: 'success',
    to: supportPath('SS06', '?person=palm&from=people'),
  },
  {
    name: 'Homeowner on #48190',
    detail: 'Lost email and phone · account recovery',
    type: 'Homeowner',
    metro: 'Phoenix',
    plan: 'Member · yearly',
    status: 'Locked',
    tone: 'danger',
    attention: true,
    to: supportPath('SS20', '?ticket=48190&from=people'),
  },
  {
    name: 'Copperwick Pipe Co.',
    detail: 'Plumbing · approved tier · on #48207',
    type: 'Pro',
    metro: 'Tucson',
    plan: 'Free plan',
    status: 'Clawback due',
    tone: 'warning',
    to: supportPath('SS07', '?from=people'),
  },
  {
    name: 'Saguaro Handyman Co.',
    detail: 'Handyman · trust and safety case',
    type: 'Pro',
    metro: 'Phoenix',
    plan: 'Pro · monthly',
    status: 'Under review',
    tone: 'warning',
    attention: true,
    to: supportPath('SS21', '?from=people'),
  },
];
const FILTERS = ['All', 'Homeowners', 'Pros', 'Needs attention'] as const;
type Filter = (typeof FILTERS)[number];
const matches = (p: Person, f: Filter) =>
  f === 'All' || (f === 'Homeowners' ? p.type === 'Homeowner' : f === 'Pros' ? p.type === 'Pro' : !!p.attention);

/**
 * People (the nav's People, no ?person=, ?ticket=, ?tab= or ?from=). Review change: a directory of the people the
 * console has a record for (Figma has none): search by name, address or ticket, filter chips with counts, and a
 * table like Jobs and Disputes. A row opens the page holding that person's record: Customer 360 (this page), Vendor 360
 * (SS07), Identity verification (SS20, the locked homeowner) or the suspension or removal proposal (SS21, the pro under
 * review). The record's breadcrumb is then People / Customer 360.
 */
function PeopleList() {
  const [filter, setFilter] = useState<Filter>('All');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const found = PEOPLE.filter((p) => !q || `${p.name} ${p.detail}`.toLowerCase().includes(q));
  const shown = found.filter((p) => matches(p, filter));

  return (
    <SupportPage
      active="people"
      breadcrumb={<ConsoleBreadcrumb parent="Support" parentTo={supportPath('SS02')} current="People" />}
      title="People"
      subtitle="Homeowners and pros · read-only records"
    >
      <div className="hc-ss06-find">
        <Input label="Search" hideLabel placeholder="Search by name, address or ticket" value={query} onValueChange={setQuery} />
        <ChipGroup aria-label="Filter people">
          {FILTERS.map((f) => (
            <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>
              {f} · {found.filter((p) => matches(p, f)).length}
            </Chip>
          ))}
        </ChipGroup>
      </div>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-ss06-table">
          <thead>
            <tr>
              <th scope="col">Person</th>
              <th scope="col">Type</th>
              <th scope="col">Metro</th>
              <th scope="col">Plan</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.name}>
                <th scope="row">
                  <RowLink to={p.to}>
                    <span className="hc-ss06-person">
                      <span className="hc-ss06-person__avatar" aria-hidden>
                        {p.type === 'Pro' ? p.name.split(' ').slice(0, 2).map((w) => w[0]).join('') : 'H'}
                      </span>
                      <span className="hc-ss06-person__text">
                        <span>{p.name}</span>
                        <span className="hc-small hc-muted">{p.detail}</span>
                      </span>
                    </span>
                  </RowLink>
                </th>
                <td>{p.type}</td>
                <td>{p.metro}</td>
                <td>{p.plan}</td>
                <td>
                  <StatusPill label={p.status} tone={p.tone} />
                </td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={5} className="hc-muted">
                  No one matches. Try a name, an address or a ticket number.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </SupportPage>
  );
}

/**
 * SS06 Customer 360 · Homeowner — Figma web 214:1703 (J3 Support, SW3). A read-only record of the homeowner on
 * #48213: tiles, the account and the jobs (Overview, as drawn), then a tab each for homes, jobs, payments and holds,
 * disputes and what the agent did. A job opens its timeline (SS08). Open ticket opens #48213. The Privacy and opt-outs
 * tab opens its own page (SS22); ?tab= opens a tab (SS22's tabs come back here). View as user isn't in the prototype.
 * Breadcrumb: the page it was opened from (Figma: Live chat workspace / Customer 360; People when opened from the
 * People list), else Support / Customer 360.
 * Review change: People in the nav opens the People list (PeopleList, above); a record opens with ?person= or the
 * ticket it was opened from.
 */
export default function Customer360(props: ScreenProps) {
  const [params] = useSearchParams();
  const isList = !['person', 'ticket', 'tab', 'from'].some((k) => params.has(k));
  return isList ? <PeopleList /> : <CustomerRecord {...props} />;
}

function CustomerRecord(_: ScreenProps) {
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(TABS.find((t) => t === params.get('tab')) ?? 'Overview');
  const navigate = useNavigate();
  const from = FROM[params.get('from') ?? ''];
  const ticket = ticketById(params.get('ticket'))?.id ?? '48213';
  const jobPath = (id: string) => supportPath('SS08', `?job=${id}&from=customer`);

  const onTabKey = (e: KeyboardEvent) => {
    const open = TABS.filter((t) => !NOT_YET.includes(t));
    const i = open.indexOf(tab);
    const next = e.key === 'ArrowRight' ? open[(i + 1) % open.length] : e.key === 'ArrowLeft' ? open[(i - 1 + open.length) % open.length] : null;
    if (!next) return;
    e.preventDefault();
    setTab(next);
    document.getElementById(`hc-ss06-tab-${TABS.indexOf(next)}`)?.focus();
  };

  const jobsTable = (
    <div className="hc-support-table-wrap">
      <table className="hc-support-table">
        <thead>
          <tr>
            <th scope="col">Job</th>
            <th scope="col">Home</th>
            <th scope="col">Status</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          {CUSTOMER.jobs.map((j) => (
            <tr key={j.id}>
              <th scope="row">
                <RowLink to={jobPath(j.id)}>{j.job}</RowLink>
              </th>
              <td>{j.home}</td>
              <td>
                <StatusPill label={j.status} tone={j.tone} />
              </td>
              <td>{j.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const account = (
    <Card gap={3}>
      <h2 className="hc-large-bold">Account</h2>
      <dl className="hc-support-kv">
        {CUSTOMER.account.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{k === 'Status' ? <StatusPill label={v} tone="success" /> : v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );

  return (
    <SupportPage
      active="people"
      breadcrumb={
        from ? (
          <ConsoleBreadcrumb parent={from.label} parentTo={from.to(ticket)} current="Customer 360" />
        ) : (
          <ConsoleBreadcrumb parent="Support" parentTo={supportPath('SS02')} current="Customer 360" />
        )
      }
      title="Customer 360 · Homeowner"
      subtitle={CUSTOMER.since}
      actions={
        <>
          <Button variant="secondary" disabled title={NEXT_BATCH}>
            View as user
          </Button>
          <Button to={ticketPath(ticket, 'customer')}>Open ticket</Button>
        </>
      }
    >
      <div className="hc-support-tabs" role="tablist" aria-label="Record sections" onKeyDown={onTabKey}>
        {TABS.map((t, i) => {
          const off = NOT_YET.includes(t);
          return (
            <button
              key={t}
              id={`hc-ss06-tab-${i}`}
              type="button"
              role="tab"
              className="hc-support-tabs__tab hc-focus-ring"
              aria-selected={tab === t}
              aria-controls="hc-ss06-panel"
              tabIndex={tab === t ? 0 : -1}
              onClick={() => (off ? navigate(supportPath('SS22', '?from=customer')) : setTab(t))}
            >
              {t}
            </button>
          );
        })}
      </div>

      <div id="hc-ss06-panel" role="tabpanel" aria-labelledby={`hc-ss06-tab-${TABS.indexOf(tab)}`} className="hc-support__stack">
        {tab === 'Overview' && (
          <>
            <div className="hc-support__tiles">
              {CUSTOMER.tiles.map((t) => (
                <StatTile key={t.label} label={t.label} value={t.value} meta={t.meta || undefined} />
              ))}
            </div>
            <div className="hc-support__cols">
              <div className="hc-support__side">{account}</div>
              <div className="hc-support__col">{jobsTable}</div>
            </div>
          </>
        )}

        {tab === 'Homes' && (
          <div className="hc-support__grid2">
            {CUSTOMER.homes.map((h) => (
              <Card key={h.address} gap={2}>
                <h2 className="hc-large-bold">{h.address}</h2>
                <p className="hc-medium hc-muted">{h.city}</p>
                <dl className="hc-support-kv">
                  <div>
                    <dt>Role</dt>
                    <dd>{h.role}</dd>
                  </div>
                  <div>
                    <dt>Home record</dt>
                    <dd>{h.systems}</dd>
                  </div>
                </dl>
              </Card>
            ))}
          </div>
        )}

        {tab === 'Jobs' && jobsTable}

        {tab === 'Payments and holds' && (
          <div className="hc-support-table-wrap">
            <table className="hc-support-table">
              <thead>
                <tr>
                  <th scope="col">Payment</th>
                  <th scope="col">Date</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {CUSTOMER.payments.map((p) => (
                  <tr key={p.what}>
                    <th scope="row">{p.what}</th>
                    <td>{p.when}</td>
                    <td>{p.amount}</td>
                    <td>
                      <StatusPill label={p.status} tone={p.tone} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'Disputes' && (
          <Card>
            <StateBlock kind="empty" icon="check" title="No disputes" body="This homeowner has never opened a dispute or a claim." />
          </Card>
        )}

        {tab === 'Agent history' && (
          <div className="hc-support-table-wrap">
            <table className="hc-support-table">
              <thead>
                <tr>
                  <th scope="col">What the agent did</th>
                  <th scope="col">When</th>
                  <th scope="col">Result</th>
                </tr>
              </thead>
              <tbody>
                {CUSTOMER.agent.map((a) => (
                  <tr key={a.what}>
                    <th scope="row">{a.what}</th>
                    <td>{a.when}</td>
                    <td>{a.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SupportPage>
  );
}
