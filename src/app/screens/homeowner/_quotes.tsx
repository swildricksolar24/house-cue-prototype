import { useEffect, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card } from '../../../components/Card/Card';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { QUOTE_REQUESTS, QUOTE_TONE } from '../../data/quotes';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { useOwnerJobs } from '../../prototype/ownerJobs';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { ownerJobHref, shortIso } from './_owner-jobs';
import { buildProject, findProjectBase, useProjectStates, type Project } from './_project-data';
import { useProjectEdits } from './_project-edits';
import { quoteAppliance, quotePath, withEdit } from './_project-parts';
import { quoteRefOf } from './_record-refs';
import { SummaryTiles } from '../../../components/SummaryTiles/SummaryTiles';
import { quoteSummaryGroups, useSummaryPick } from './_list-summary';
import { OWNER_DIY_JOBS, tenantJobList } from './_tenant-jobs';
import './_quotes.css';

/**
 * Review change (quotes and projects are separate): the homeowner's Quotes, every request they've made for prices
 * (Q-####): a draft, one waiting on their OK, one collecting quotes, one ready to compare, and one whose vendor was chosen
 * (it opens read-only; the work itself is in Projects). The list is C40 ?view=quotes, under the menu's Quotes and a
 * property's own Quotes; the Dashboard's Quotes to Review card and the menu's count are the ones waiting on you. Each opens
 * its page (_quote-page.tsx). A new homeowner has only their own.
 */

const money = (n: number) => `$${n.toLocaleString('en-US')}`;

export type QuoteRow = {
  id: string;
  ref: string;
  title: string;
  about: string;
  received: number;
  asked: number;
  low?: number;
  expires?: string;
  status: string;
  tone: StatusTone;
  /** Still being decided (not a chosen or closed one) */
  open: boolean;
  /** Waiting on the homeowner: their OK, or quotes to compare */
  review: boolean;
  /** A draft opens Request Quotes, filled in */
  href?: string;
};

const LABEL: Partial<Record<Project['stage'], { label: string; tone: StatusTone }>> = {
  approval: { label: 'Needs Your OK', tone: 'warning' },
  'waiting-tenant': { label: 'Needs Your OK', tone: 'warning' },
  quoting: { label: 'Waiting for Quotes', tone: 'info' },
  'quotes-ready': { label: 'Ready to Compare', tone: 'success' },
};

function rowOf(p: Project): QuoteRow {
  const received = p.quotes.filter((q) => q.price && q.status !== 'waiting');
  const live = received.filter((q) => q.status !== 'declined');
  // The sample requests keep their finer status (Expiring Soon, Negotiating) until something changes on their page
  const sample = QUOTE_REQUESTS.find((r) => r.id === p.id);
  const touched = !!(p.mine.requote || p.mine.arrived || p.mine.moreQuotes || p.mine.invited || p.mine.declinedQuotes?.length);
  const status = !p.isQuote ? { label: 'Vendor Chosen', tone: 'neutral' as const } : p.closed ? { label: p.status, tone: p.tone } : sample && !touched ? { label: sample.status, tone: QUOTE_TONE[sample.status] } : (LABEL[p.stage] ?? { label: p.status, tone: p.tone });
  const open = p.isQuote && !p.closed;
  return {
    id: p.id,
    ref: p.quoteRef!,
    title: p.title,
    about: p.isQuote ? quoteAppliance(p) || p.category : `${p.pro?.name ?? 'Vendor'} · now project ${p.ref}`,
    received: received.length,
    asked: Math.max(p.quotes.length, p.quotesAsked),
    low: live.length ? Math.min(...live.map((q) => q.price!)) : undefined,
    expires: open ? (sample?.expires ?? live.find((q) => q.validUntil)?.validUntil) : undefined,
    status: status.label,
    tone: status.tone,
    open,
    review: open && ['Needs Your OK', 'Ready to Compare', 'Expiring Soon'].includes(status.label),
  };
}

/** Every quote request the homeowner has: the open ones first (those waiting on them at the top), then the decided ones */
export function useQuoteRows(): QuoteRow[] {
  const states = useProjectStates();
  const edits = useProjectEdits();
  const { persona } = useTenantInvite();
  const { jobs: saved } = useOwnerJobs();
  const fresh = useNewUser() === 'homeowner';
  const list = tenantJobList(persona);
  const ids = [...saved.filter((j) => j.stage !== 'draft').map((j) => j.id), ...(fresh ? [] : [...QUOTE_REQUESTS.map((r) => r.id), ...list.filter((j) => !OWNER_DIY_JOBS.some((d) => d.id === j.id)).map((j) => j.id)])];
  const rows = [...new Set(ids)].flatMap((id): QuoteRow[] => {
    const base = findProjectBase(id, list);
    if (!base) return [];
    const p = withEdit(buildProject(base, states[id] ?? {}), edits[id]);
    // Work that's finished is history: its quote is read from the project
    return p.quoteRef && p.stage !== 'done' ? [rowOf(p)] : [];
  });
  const drafts = saved
    .filter((j) => j.stage === 'draft')
    .map(
      (j): QuoteRow => ({ id: j.id, ref: quoteRefOf(j.id), title: j.title, about: [j.item || j.category, j.needBy && `needed by ${shortIso(j.needBy)}`].filter(Boolean).join(' · ') || 'Not sent yet', received: 0, asked: 0, status: 'Draft', tone: 'neutral', open: true, review: false, href: ownerJobHref(j, 'jobs') }),
    );
  const rank = (r: QuoteRow) => (r.review ? 0 : r.open ? 1 : 2);
  return [...drafts, ...rows].sort((a, b) => rank(a) - rank(b));
}

/** How many quote requests wait on the homeowner (their OK, or quotes to compare) */
export const useQuotesToReview = () => useQuoteRows().filter((r) => r.review).length;

/** "5 quotes · from $165" */
const quoteSummary = (r: QuoteRow) =>
  r.status === 'Draft' ? r.about : r.status === 'Needs Your OK' ? 'Approve it to get quotes' : r.received ? `${r.received} of ${r.asked} quotes${r.low != null ? ` · from ${money(r.low)}` : ''}` : 'No quotes yet';

/** The Quotes page's address */
export const quotesPath = () => `${screenPath('C40', 'homeowner')}?view=quotes`;

/** Opens on Compare once there's something to compare, else on Your Request */
const openTab = (r: QuoteRow) => (r.open && r.received ? 'compare' : undefined);

/** The Quotes list: a table on the web, rows on the phone */
export function QuotesView({ device, actions }: { device: 'web' | 'mobile'; /** Review change: at the end of the search line (Request Quotes) */ actions?: ReactNode }) {
  const rows = useQuoteRows();
  // Review change (summary boxes): what needs doing, over the list; picking one shows only those
  const groups = quoteSummaryGroups(rows);
  const { picked, pick } = useSummaryPick(groups);
  const summary = rows.length > 0 && <SummaryTiles label="Quote summary" tiles={groups} selected={picked?.key} onSelect={pick} />;
  const flow = useFlow();
  const navigate = useNavigate();
  const [query] = useSearchParams();
  // On a property's Quotes the request stays in that property
  const from = query.get('tab') === 'jobs' ? 'property' : 'jobs';
  // A draft opens Request Quotes over this list
  const open = (r: QuoteRow) => (r.href ? flow.go('C13', `?from=${from}&job=${r.id}`) : navigate(quotePath(r.id, from, openTab(r))));
  // An old ?quote= link goes to the request's page
  const linked = rows.find((r) => r.id === query.get('quote'));
  useEffect(() => {
    if (linked) navigate(quotePath(linked.id, from, 'compare'), { replace: true });
  }, [linked?.id]);

  const title = (r: QuoteRow) => (
    <span className="hc-quotes__open">
      <span className="hc-medium-semibold">{r.title}</span>
      <span className="hc-small hc-muted">
        {r.ref} · {r.about}
      </span>
    </span>
  );
  const columns: DataTableColumn<QuoteRow>[] = [
    { key: 'request', label: 'Request', rowHeader: true, value: (r) => r.title, render: title },
    { key: 'quotes', label: 'Quotes', value: (r) => r.received, render: (r) => (r.asked ? `${r.received} of ${r.asked}` : '—') },
    { key: 'lowest', label: 'Lowest', value: (r) => r.low ?? 0, render: (r) => (r.low == null ? '—' : money(r.low)) },
    { key: 'expires', label: 'Expires', value: (r) => r.expires ?? '', render: (r) => r.expires ?? '—' },
    { key: 'status', label: 'Status', filter: true, value: (r) => r.status, render: (r) => <StatusPill label={r.status} tone={r.tone} /> },
  ];
  const list = (found: QuoteRow[]): ReactNode => (
    <ul className="hc-quotes__list hc-quotes__list--boxed">
      {found.map((r) => (
        <li key={r.id}>
          <button type="button" className="hc-quotes__row hc-focus-ring" onClick={() => open(r)}>
            <span className="hc-quotes__row-text">
              <span className="hc-medium-semibold">{r.title}</span>
              <span className="hc-small hc-muted">
                {r.open ? `${quoteSummary(r)}${r.expires ? ` · expires ${r.expires}` : ''}` : r.about}
              </span>
            </span>
            <StatusPill label={r.status} tone={r.tone} />
          </button>
        </li>
      ))}
    </ul>
  );

  const body = rows.length ? (
    <DataTable<QuoteRow>
      id="owner-quotes"
      label="quotes"
      actions={actions}
      compactTools={!!actions}
      layout={device === 'mobile' ? 'list' : 'table'}
      renderList={device === 'mobile' ? list : undefined}
      rows={picked?.rows ?? rows}
      rowKey={(r) => r.id}
      // Review change: a click anywhere on the row opens the quote (was its name only)
      onRowClick={open}
      searchText={(r) => [r.ref, r.about].join(' ')}
      columns={columns}
      wrapClassName="hc-quotes__table"
    />
  ) : (
    <StateBlock title="No quotes yet" body="Say what needs doing and who to ask. Their prices show up here to compare." actionLabel="Request Quotes" onAction={() => flow.go('C13', from === 'property' ? '?from=jobs&prop=jobs' : '?from=jobs')} />
  );
  return device === 'mobile' ? (
    <>
      {summary}
      {body}
    </>
  ) : (
    <>
      {summary}
      <Card padding="large" gap={3} aria-label="Quotes">
        {body}
      </Card>
    </>
  );
}

/** Review change: the Dashboard's Quotes to Review card: the requests waiting on you, each opening its page */
export function QuotesToReviewCard() {
  const navigate = useNavigate();
  const waiting = useQuoteRows().filter((r) => r.review);
  if (!waiting.length) return null;
  const shown = waiting.slice(0, 4);
  return (
    <Card padding="large" gap={1} aria-labelledby="hc-quotes-review-title" className="hc-quotes-card">
      <div className="hc-quotes-card__head">
        <h2 className="hc-large-bold" id="hc-quotes-review-title">
          Quotes to Review
        </h2>
        <button type="button" className="hc-link hc-small hc-focus-ring hc-quotes-card__all" onClick={() => navigate(quotesPath())}>
          {waiting.length > shown.length ? `See All ${waiting.length}` : 'See All Quotes'}
        </button>
      </div>
      <ul className="hc-quotes__list">
        {shown.map((r) => (
          <li key={r.id}>
            <button type="button" className="hc-quotes__row hc-focus-ring" onClick={() => navigate(quotePath(r.id, 'home', openTab(r)))}>
              <span className="hc-quotes__row-text">
                <span className="hc-medium-semibold">{r.title}</span>
                <span className="hc-small hc-muted">
                  {quoteSummary(r)}
                  {r.expires ? ` · expires ${r.expires}` : ''}
                </span>
              </span>
              <StatusPill label={r.status} tone={r.tone} />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
