import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { lowest, needsReview, QUOTE_REQUESTS, QUOTE_TONE, type QuoteRequest, type QuoteTier } from '../../data/quotes';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { saveBookedJob } from '../../prototype/ownerJobs';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { FormDialog } from '../../shells/EditDialog';
import { plural } from '../../format';
import './_quotes.css';

/**
 * Review change: the homeowner's quotes (data/quotes.ts), one shared record per request (Q-####). Projects (C40) has a
 * Projects / Quotes switch (?view=quotes), on the menu's Projects and on a property's Projects tab; the Dashboard has a
 * Quotes to Review card; the menu's Projects shows how many wait on you. A request opens in a pop-up (?quote=Q-3104):
 * every quote in, cheapest first, with the pro's tier, trade and earliest date, and what the agent is doing. The AC repair
 * opens the full comparison (C14); the others have Choose on each quote, which books that pro: the request leaves Quotes
 * and is saved as a booked project (ownerJobs saveBookedJob), kept for the visit. A new homeowner has none.
 */

const money = (n: number) => `$${n.toLocaleString('en-US')}`;
const TIER_TONE: Record<QuoteTier, 'success' | 'info' | 'neutral'> = { Preferred: 'success', Approved: 'info', Provisional: 'neutral' };

/** The requests booked from here this visit, and with whom */
type Booked = { id: string; pro: string; price: number; visit: string };
const BOOKED_KEY = 'hc-quote-booked';
const booked = createSignal();
const getBooked = () => loadJson<Booked[]>('session', BOOKED_KEY, []);

function bookQuote(r: QuoteRequest, q: { pro: string; price: number; earliest: string }) {
  saveBookedJob({ title: r.title, item: r.item.split(' · ')[0], proId: q.pro.toLowerCase().replace(/[^a-z0-9]+/g, '-'), proName: q.pro, visit: q.earliest });
  saveJson('session', BOOKED_KEY, [...getBooked(), { id: r.id, pro: q.pro, price: q.price, visit: q.earliest }]);
  booked.emit();
}

/** The homeowner's open quote requests (none for a new homeowner; booked ones leave the list) */
export function useQuoteRequests(): QuoteRequest[] {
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
  const { open, set } = useOpenQuote();
  const current = requests.find((r) => r.id === open);
  const flow = useFlow();
  const [, setParams] = useSearchParams();
  // The one just booked, for the note above the list
  const [justBooked, setJustBooked] = useState<(Booked & { title: string }) | null>(null);
  const bookedNote = justBooked && (
    <Banner tone="success" title={`Booked: ${justBooked.title}`}>
      {justBooked.pro} · {money(justBooked.price)} · {justBooked.visit}. It’s in your projects now.{' '}
      <Button
        variant="link"
        onClick={() =>
          setParams(
            (prev) => {
              const next = new URLSearchParams(prev);
              next.delete('view');
              return next;
            },
            { replace: true },
          )
        }
      >
        See Projects
      </Button>
    </Banner>
  );

  const empty = (
    <StateBlock
      title="No quotes out right now"
      body="When your agent asks pros to quote a project, the quotes show up here."
      actionLabel="Request a service"
      onAction={() => flow.go('C13', '?from=jobs')}
    />
  );

  const title = (r: QuoteRequest) => (
    <button type="button" className="hc-quotes__open hc-focus-ring" onClick={() => set(r.id)}>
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
          <button type="button" className="hc-quotes__row hc-focus-ring" onClick={() => set(r.id)}>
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
      {bookedNote}
      {device === 'mobile' ? (
        body
      ) : (
        <Card padding="large" gap={3} aria-label="Quotes">
          {body}
        </Card>
      )}
      {current && (
        <QuoteDialog
          r={current}
          onClose={() => set(null)}
          onCompare={() => flow.go('C14')}
          onBook={(q) => {
            bookQuote(current, q);
            setJustBooked({ id: current.id, title: current.title, pro: q.pro, price: q.price, visit: q.earliest });
            set(null);
          }}
        />
      )}
    </>
  );
}

/** One request's quotes, cheapest first */
function QuoteDialog({ r, onClose, onCompare, onBook }: { r: QuoteRequest; onClose: () => void; onCompare: () => void; onBook: (q: QuoteRequest['quotes'][number]) => void }) {
  const quotes = [...r.quotes].sort((a, b) => a.price - b.price);
  // The quote picked with Choose, waiting for Book
  const [choosing, setChoosing] = useState<string | null>(null);
  return (
    <FormDialog
      title={r.title}
      description={`${r.id} · ${r.item}`}
      titleAside={<StatusPill label={r.status} tone={QUOTE_TONE[r.status]} />}
      fields={[]}
      values={{}}
      width="wide"
      countsAsEdit={false}
      submitLabel={r.compare ? 'Compare and Choose' : 'Done'}
      cancelLabel={r.compare ? 'Close' : null}
      onSave={() => (r.compare ? onCompare() : onClose())}
      onCancel={onClose}
    >
      <dl className="hc-quotes__facts">
        <div>
          <dt className="hc-small hc-muted">Sent</dt>
          <dd className="hc-medium-semibold">{r.sent}</dd>
        </div>
        <div>
          <dt className="hc-small hc-muted">Quotes in</dt>
          <dd className="hc-medium-semibold">
            {r.quotes.length} of {r.asked}
          </dd>
        </div>
        <div>
          <dt className="hc-small hc-muted">Lowest</dt>
          <dd className="hc-medium-semibold">{lowest(r) == null ? '—' : money(lowest(r)!)}</dd>
        </div>
        <div>
          <dt className="hc-small hc-muted">Expires</dt>
          <dd className="hc-medium-semibold">{r.expires}</dd>
        </div>
      </dl>
      <p className="hc-quotes__agent hc-small">
        <Icon name="agent" size={16} />
        <span>{r.agent}</span>
      </p>
      <ul className="hc-quotes__quotes" aria-label="Quotes, cheapest first">
        {quotes.map((q) => (
          <li key={q.pro}>
            <span className="hc-quotes__pro">
              <span className="hc-quotes__pro-name">
                <span className="hc-medium-semibold">{q.pro}</span>
                <StatusPill label={q.tier} tone={TIER_TONE[q.tier]} />
              </span>
              <span className="hc-small hc-muted">
                {q.trade} · earliest {q.earliest}
                {q.note ? ` · ${q.note}` : ''}
              </span>
            </span>
            <span className="hc-large-bold">{money(q.price)}</span>
            {!r.compare && choosing !== q.pro && (
              <Button variant="secondary" size="small" onClick={() => setChoosing(q.pro)} aria-label={`Choose ${q.pro}, ${money(q.price)}`}>
                Choose
              </Button>
            )}
            {choosing === q.pro && (
              <div className="hc-quotes__confirm" role="group" aria-label={`Book ${q.pro}`}>
                <p className="hc-small">
                  Book {q.pro} for {money(q.price)}? The earliest visit is {q.earliest}. Nothing is charged until the work is done.
                </p>
                <span className="hc-quotes__confirm-buttons">
                  <Button size="small" onClick={() => onBook(q)}>
                    Book
                  </Button>
                  <Button variant="secondary" size="small" onClick={() => setChoosing(null)}>
                    Cancel
                  </Button>
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
      {r.quotes.length < r.asked && (
        <p className="hc-small hc-muted">
          Waiting on {plural(r.asked - r.quotes.length, 'more pro')}. New quotes show up here as they come in.
        </p>
      )}
    </FormDialog>
  );
}

/** Review change: the Dashboard's Quotes to Review card: the requests waiting on you, each opening its pop-up on Projects */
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
            <button type="button" className="hc-quotes__row hc-focus-ring" onClick={() => navigate(quotesPath(r.id))}>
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
