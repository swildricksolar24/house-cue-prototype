import { useEffect, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card } from '../../../components/Card/Card';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { lowest, needsReview, QUOTE_REQUESTS, QUOTE_TONE, type QuoteRequest } from '../../data/quotes';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { createSignal, loadJson } from '../../prototype/store';
import { plural } from '../../format';
import { projectPath } from './_project-page';
import { useProjectStates } from './_project-data';
import './_quotes.css';

/**
 * Review change: the homeowner's quotes (data/quotes.ts), one shared record per request (Q-####). Projects (C40) has a
 * Projects / Quotes switch (?view=quotes), on the menu's Projects and on a property's Projects tab; the Dashboard has a
 * Quotes to Review card; the menu's Projects shows how many wait on you. A request opens in a pop-up (?quote=Q-3104):
 * every quote in, cheapest first, with the pro's tier, trade and earliest date, and what the agent is doing. The AC repair
 * opens its project's Quotes tab (_project-page.tsx): compare side by side, choose and book there. A new homeowner has none.
 */

const money = (n: number) => `$${n.toLocaleString('en-US')}`;

/** The requests booked from here this visit, and with whom */
type Booked = { id: string; pro: string; price: number; visit: string };
const BOOKED_KEY = 'hc-quote-booked';
const booked = createSignal();
const getBooked = () => loadJson<Booked[]>('session', BOOKED_KEY, []);

/** The homeowner's open quote requests (none for a new homeowner; booked ones leave the list) */
export function useQuoteRequests(): QuoteRequest[] {
  // Review change (project page): a request whose pro you chose on its project page is booked, so it leaves Quotes
  const chosen = useProjectStates();
  return useQuoteProjects().filter((r) => !chosen[r.id]?.chosen && !chosen[r.id]?.cancelled);
}

/** Every quote request the homeowner has, booked or not: each is a project (Projects lists them all) */
export function useQuoteProjects(): QuoteRequest[] {
  booked.useChanges();
  const done = getBooked().map((b) => b.id);
  return useNewUser() === 'homeowner' ? [] : QUOTE_REQUESTS.filter((r) => !done.includes(r.id));
}

/** How many quote requests wait on the homeowner (ready to compare or about to expire) */
export const useQuotesToReview = () => useQuoteRequests().filter(needsReview).length;

/** "5 quotes · from $165" */
export const quoteSummary = (r: QuoteRequest) => {
  const low = lowest(r);
  return r.quotes.length ? `${plural(r.quotes.length, 'quote')}${r.quotes.length < r.asked ? ` of ${r.asked}` : ''} · from ${money(low!)}` : 'No quotes yet';
};

/** Projects' address for its Quotes view, optionally with one request open */
export const quotesPath = (id?: string) => `${screenPath('C40', 'homeowner')}?view=quotes${id ? `&quote=${id}` : ''}`;

/** Open and close a request's pop-up from the address (?quote=) */
function useOpenQuote() {
  const [params, setParams] = useSearchParams();
  const set = (id: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id) next.set('quote', id);
        else next.delete('quote');
        return next;
      },
      { replace: true },
    );
  return { open: params.get('quote'), set };
}

/** The Quotes view: a table on the web, rows on the phone */
export function QuotesView({ device, actions }: { device: 'web' | 'mobile'; /** Review change: at the end of the search line (New Project) */ actions?: ReactNode }) {
  const requests = useQuoteRequests();
  const { open } = useOpenQuote();
  const current = requests.find((r) => r.id === open);
  const flow = useFlow();
  // Review change (project page): quotes belong to a project, so a request opens its project's Quotes tab (compare side by
  // side, choose and book there); on a property's Projects tab it stays in that property. An old ?quote= link goes there too.
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const openProject = (id: string) => navigate(projectPath(id, query.get('tab') === 'jobs' ? 'property' : 'jobs', true));
  useEffect(() => {
    if (current) navigate(projectPath(current.id, query.get('tab') === 'jobs' ? 'property' : 'jobs', true), { replace: true });
  }, [current?.id]);
  const empty = (
    <StateBlock
      title="No quotes out right now"
      body="When your agent asks pros to quote a project, the quotes show up here."
      actionLabel="Request a service"
      onAction={() => flow.go('C13', '?from=jobs')}
    />
  );

  const title = (r: QuoteRequest) => (
    <button type="button" className="hc-quotes__open hc-focus-ring" onClick={() => openProject(r.id)}>
      <span className="hc-medium-semibold">{r.title}</span>
      <span className="hc-small hc-muted">
        {r.id} · {r.item}
      </span>
    </button>
  );
  const columns: DataTableColumn<QuoteRequest>[] = [
    { key: 'request', label: 'Request', rowHeader: true, value: (r) => r.title, render: title },
    { key: 'quotes', label: 'Quotes', value: (r) => r.quotes.length, render: (r) => `${r.quotes.length} of ${r.asked}` },
    { key: 'lowest', label: 'Lowest', value: (r) => lowest(r) ?? 0, render: (r) => (lowest(r) == null ? '—' : money(lowest(r)!)) },
    { key: 'expires', label: 'Expires', value: (r) => r.expires, render: (r) => r.expires },
    { key: 'status', label: 'Status', filter: true, value: (r) => r.status, render: (r) => <StatusPill label={r.status} tone={QUOTE_TONE[r.status]} /> },
  ];

  const list = (rows: QuoteRequest[]): ReactNode => (
    <ul className="hc-quotes__list hc-quotes__list--boxed">
      {rows.map((r) => (
        <li key={r.id}>
          <button type="button" className="hc-quotes__row hc-focus-ring" onClick={() => openProject(r.id)}>
            <span className="hc-quotes__row-text">
              <span className="hc-medium-semibold">{r.title}</span>
              <span className="hc-small hc-muted">
                {quoteSummary(r)} · expires {r.expires}
              </span>
            </span>
            <StatusPill label={r.status} tone={QUOTE_TONE[r.status]} />
          </button>
        </li>
      ))}
    </ul>
  );

  const body = requests.length ? (
    <DataTable<QuoteRequest>
      id="owner-quotes"
      label="quote requests"
      actions={actions}
      compactTools={!!actions}
      layout={device === 'mobile' ? 'list' : 'table'}
      renderList={device === 'mobile' ? list : undefined}
      rows={requests}
      rowKey={(r) => r.id}
      searchText={(r) => [r.id, r.item, ...r.quotes.map((q) => q.pro)].join(' ')}
      columns={columns}
      wrapClassName="hc-quotes__table"
    />
  ) : (
    empty
  );

  return (
    <>
      {device === 'mobile' ? (
        body
      ) : (
        <Card padding="large" gap={3} aria-label="Quotes">
          {body}
        </Card>
      )}
    </>
  );
}

/** Review change: the Dashboard's Quotes to Review card: the requests waiting on you, each opening its project's Quotes tab */
export function QuotesToReviewCard() {
  const navigate = useNavigate();
  const waiting = useQuoteRequests().filter(needsReview);
  if (!waiting.length) return null;
  return (
    <Card padding="large" gap={1} aria-labelledby="hc-quotes-review-title" className="hc-quotes-card">
      <div className="hc-quotes-card__head">
        <h2 className="hc-large-bold" id="hc-quotes-review-title">
          Quotes to Review
        </h2>
        <button type="button" className="hc-link hc-small hc-focus-ring hc-quotes-card__all" onClick={() => navigate(quotesPath())}>
          See All Quotes
        </button>
      </div>
      <ul className="hc-quotes__list">
        {waiting.map((r) => (
          <li key={r.id}>
            <button type="button" className="hc-quotes__row hc-focus-ring" onClick={() => navigate(projectPath(r.id, 'home', true))}>
              <span className="hc-quotes__row-text">
                <span className="hc-medium-semibold">{r.title}</span>
                <span className="hc-small hc-muted">
                  {quoteSummary(r)} · expires {r.expires}
                </span>
              </span>
              <StatusPill label={r.status} tone={QUOTE_TONE[r.status]} />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
