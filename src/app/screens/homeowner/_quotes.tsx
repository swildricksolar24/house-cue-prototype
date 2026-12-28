import { useEffect, useState, type ReactNode } from 'react';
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
import { kindsText, ownerJobHref, ownerJobIcon, shortIso } from './_owner-jobs';
import { buildProject, findProjectBase, setProjectState, useProjectStates, type Project } from './_project-data';
import { useProjectEdits } from './_project-edits';
import { quoteAppliance, quotePath, withEdit } from './_project-parts';
import { glanceNav } from './_glance';
import { QuoteGlance } from './_quote-flyout';
import { quoteRefOf } from './_record-refs';
import { SummaryTiles } from '../../../components/SummaryTiles/SummaryTiles';
import { daysLeft, EXPIRES_SOON, quoteSummaryGroups, useClosedView, useSummaryPick } from './_list-summary';
import { dateRanges } from '../../dateRanges';
import { plural } from '../../format';
import { quietWord, withQuiet, type Quiet } from './_quiet';
import { RecordCell, RecordRow, recordTable, TwoLines } from './_record-table';
import { jobIconKind, type TaskIconKind } from './_task-icon';
import { addDays, PRIORITY_RANK, toDate, TODAY, type TaskPriority } from './_tasks';
import { tenantJobList } from './_tenant-jobs';
import './_quotes.css';

/**
 * Review change (quotes and projects are separate): the homeowner's Quotes, every request they've made for prices
 * (Q-####): a draft, one waiting on their OK, one collecting quotes, one ready to compare, and one whose vendor was chosen
 * (it opens read-only; the work itself is in Projects). The list is C40 ?view=quotes, under the menu's Quotes and a
 * property's own Quotes; the Dashboard's Quotes to Review card and the menu's count are the ones waiting on you. A row
 * opens the request at a glance (_quote-flyout.tsx), with its page (_quote-page.tsx) one click away; the Dashboard's go straight to the page. A new homeowner has only their own.
 */

const money = (n: number) => `$${n.toLocaleString('en-US')}`;

/** Something a quote asks of you; its id changes with what it asks, so one you ignored comes back */
export type QuoteAsk = { id: string; kind: 'ok' | 'compare' | 'expires'; text: string; leave: string; now?: Quiet };

export type QuoteRow = {
  id: string;
  ref: string;
  title: string;
  icon: TaskIconKind;
  priority?: TaskPriority;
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
  /** What it asks of you, those you snoozed or ignored too (`now`) */
  asks: QuoteAsk[];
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
  const touched = !!(p.mine.requote || p.mine.came?.length || p.mine.invited || p.mine.recommended || p.mine.declinedQuotes?.length);
  const status = !p.isQuote ? { label: 'Vendor Chosen', tone: 'neutral' as const } : p.closed ? { label: p.status, tone: p.tone } : sample && !touched ? { label: sample.status, tone: QUOTE_TONE[sample.status] } : (LABEL[p.stage] ?? { label: p.status, tone: p.tone });
  const open = p.isQuote && !p.closed;
  const expires = open ? (sample?.expires ?? live.find((q) => q.validUntil)?.validUntil) : undefined;
  const left = daysLeft({ expires });
  const soon = live.length > 0 && left !== null && left >= 0 && left <= EXPIRES_SOON;
  const ask = (kind: QuoteAsk['kind'], about: string | number, text: string, leave: string): QuoteAsk => ({ id: `${kind}:${about}`, kind, text, leave, now: p.mine.quiet?.[`${kind}:${about}`] });
  const asks = !open
    ? []
    : [
        ...(status.label === 'Needs Your OK' ? [ask('ok', '', 'Approve it so your agent can get quotes', 'No one is asked for a price until you approve it.')] : []),
        ...(status.label === 'Ready to Compare' ? [ask('compare', live.length, `${plural(live.length, 'quote')} to compare`, 'No one is booked until you choose.')] : []),
        ...(soon || status.label === 'Expiring Soon' ? [ask('expires', expires ?? '', `Expires ${left === 0 ? 'today' : left === 1 ? 'tomorrow' : left === null ? 'soon' : `in ${left} days`}`, `The price${live.length > 1 ? 's' : ''} may change${expires ? ` after ${expires}` : ''}.`)] : []),
      ];
  const waitsOnYou = open && ['Needs Your OK', 'Ready to Compare', 'Expiring Soon'].includes(status.label);
  // Nothing left asking: it says so in place of what it asked
  const quiet = waitsOnYou ? quietWord(asks.map((a) => a.now)) : undefined;
  return {
    id: p.id,
    ref: p.quoteRef!,
    title: p.title,
    icon: jobIconKind(p.title),
    priority: p.priority,
    about: p.isQuote ? quoteAppliance(p) || p.category : `${p.pro?.name ?? 'Vendor'} · now project ${p.ref}`,
    received: received.length,
    asked: Math.max(p.quotes.length, p.quotesAsked),
    low: live.length ? Math.min(...live.map((q) => q.price!)) : undefined,
    expires,
    status: quiet ?? status.label,
    tone: quiet ? 'neutral' : status.tone,
    open,
    review: waitsOnYou && !quiet,
    asks,
  };
}

/** Snooze or ignore what a quote asks of you, or bring it back (null) */
export const quietQuote = (id: string, asks: QuoteAsk[], q: Quiet | null) => setProjectState(id, (s) => ({ ...s, quiet: asks.reduce((all, a) => withQuiet(all, a.id, q), s.quiet), ...(q ? {} : { nextClosed: undefined }) }));

/** Every quote request the homeowner has: the open ones first (those waiting on them at the top), then the decided ones */
export function useQuoteRows(): QuoteRow[] {
  const states = useProjectStates();
  const edits = useProjectEdits();
  const { persona } = useTenantInvite();
  const { jobs: saved } = useOwnerJobs();
  const fresh = useNewUser() === 'homeowner';
  const list = tenantJobList(persona);
  const ids = [...saved.filter((j) => j.stage !== 'draft').map((j) => j.id), ...(fresh ? [] : [...QUOTE_REQUESTS.map((r) => r.id), ...list.map((j) => j.id)])];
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
      (j): QuoteRow => ({ id: j.id, ref: quoteRefOf(j.id), title: j.title, icon: ownerJobIcon(j), priority: j.priority, about: [j.item || kindsText(j), j.needBy && `finish by ${shortIso(j.needBy)}`].filter(Boolean).join(' · ') || 'Not sent yet', received: 0, asked: 0, status: 'Draft', tone: 'neutral', open: true, review: false, asks: [], href: ownerJobHref(j, 'jobs') }),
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

/** Opens on Quotes once there's something to compare, else on Details */
const openTab = (r: QuoteRow) => (r.open && r.received ? 'compare' : undefined);

/** The Quotes list: a table on the web, rows on the phone */
export function QuotesView({ device, actions }: { device: 'web' | 'mobile'; /** Review change: at the end of the search line (Request Quotes) */ actions?: ReactNode }) {
  const rows = useQuoteRows();
  // Review change (summary boxes): what needs doing, over the list; picking one shows only those
  const groups = quoteSummaryGroups(rows);
  const { picked, pick } = useSummaryPick(groups);
  // Review change: Active (the default), Closed or All, in Filter: a chosen, declined or cancelled one is closed
  const closed = useClosedView<QuoteRow>((r) => !r.open);
  // Closed ones are faded beside the active ones, not on their own
  const faded = (r: QuoteRow) => !r.open && closed.view !== 'closed';
  const summary = rows.length > 0 && <SummaryTiles label="Quote summary" tiles={groups} selected={picked?.key} onSelect={pick} />;
  const flow = useFlow();
  const navigate = useNavigate();
  const [query] = useSearchParams();
  // On a property's Quotes the request stays in that property
  const from = query.get('tab') === 'jobs' ? 'property' : 'jobs';
  // Review change: a request opens in a flyout over the list; its arrows go through the ones found, in the list's order.
  // A draft opens Request Quotes instead
  const [flyId, setFlyId] = useState<string | null>(null);
  const [shownIds, setShownIds] = useState<string[]>([]);
  const flyRow = rows.find((r) => r.id === flyId && !r.href);
  const flyout = flyRow && <QuoteGlance row={flyRow} from={from} nav={glanceNav('quote', flyRow.id, shownIds, setFlyId)} onPage={(tab) => navigate(quotePath(flyRow.id, from, tab ?? openTab(flyRow)))} onClose={() => setFlyId(null)} />;
  const open = (r: QuoteRow) => (r.href ? flow.go('C13', `?from=${from}&job=${r.id}`) : setFlyId(r.id));
  // An old ?quote= link goes to the request's page
  const linked = rows.find((r) => r.id === query.get('quote'));
  useEffect(() => {
    if (linked) navigate(quotePath(linked.id, from, 'compare'), { replace: true });
  }, [linked?.id]);

  // Review change (one look for Tasks, Quotes and Projects): laid out like the Tasks table (_record-table.tsx), its search
  // line pinned; Priority is a dot in the first cell, in Filter and Sort
  const none = <span className="hc-muted">—</span>;
  const pill = (r: QuoteRow) => <StatusPill label={r.status} tone={r.tone} />;
  const expiry = (r: QuoteRow) => {
    const n = daysLeft(r);
    return n === null ? null : addDays(TODAY, n);
  };
  const columns: DataTableColumn<QuoteRow>[] = [
    {
      key: 'request',
      label: 'Quote',
      className: 'hc-c11-col--task',
      rowHeader: true,
      value: (r) => r.title,
      render: (r) => <RecordCell icon={r.icon} title={r.title} priority={r.priority} line={`${r.ref} · ${r.about}`} />,
    },
    { key: 'priority', label: 'Priority', hidden: true, filter: true, value: (r) => r.priority, sortValue: (r) => (r.priority ? PRIORITY_RANK[r.priority] : null), render: () => null },
    {
      key: 'quotes',
      label: 'Received',
      className: 'hc-c11-col--received',
      value: (r) => r.received,
      render: (r) => (r.asked ? <TwoLines first={`${r.received} of ${r.asked}`} second={r.open && r.asked > r.received && r.status !== 'Needs Your OK' ? `${r.asked - r.received} to come` : undefined} /> : none),
    },
    { key: 'lowest', label: 'Lowest', className: 'hc-c11-col--lowest', value: (r) => r.low, render: (r) => (r.low == null ? none : money(r.low)) },
    {
      key: 'expires',
      label: 'Expires',
      className: 'hc-c11-col--due',
      filter: true,
      ranges: dateRanges<QuoteRow>((r) => (expiry(r) ? toDate(expiry(r)!) : null), toDate(TODAY)),
      value: expiry,
      orderLabels: ['Soonest first', 'Latest first'],
      render: (r) => {
        const n = daysLeft(r);
        return r.expires ? <TwoLines first={r.expires} second={n === null || n < 0 ? undefined : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`} /> : none;
      },
    },
    { key: 'status', label: 'Status', filter: true, value: (r) => r.status, render: pill },
  ];
  const list = (found: QuoteRow[]): ReactNode => (
    <div className="hc-c40-tenant-list">
      {found.map((r) => (
        <RecordRow key={r.id} icon={r.icon} title={r.title} priority={r.priority} line={r.open ? `${quoteSummary(r)}${r.expires ? ` · expires ${r.expires}` : ''}` : r.about} pill={pill(r)} done={faded(r)} onOpen={() => open(r)} />
      ))}
    </div>
  );

  const body = rows.length ? (
    <DataTable<QuoteRow>
      {...recordTable}
      id="quotes-all"
      label="quotes"
      actions={actions}
      layout={device === 'mobile' ? 'list' : 'table'}
      renderList={device === 'mobile' ? list : undefined}
      rows={picked?.rows ?? rows}
      closed={picked ? undefined : closed}
      rowClassName={(r) => (faded(r) ? 'hc-c40-row--done' : undefined)}
      rowKey={(r) => r.id}
      // Review change: a click anywhere on the row opens the quote (was its name only)
      onRowClick={open}
      onShownChange={(found) => setShownIds(found.filter((r) => !r.href).map((r) => r.id))}
      searchText={(r) => [r.ref, r.about].join(' ')}
      columns={columns}
    />
  ) : (
    <StateBlock title="No quotes yet" body="Say what needs doing and who to ask. Their prices show up here to compare." actionLabel="Request Quotes" onAction={() => flow.go('C13', from === 'property' ? '?from=jobs&prop=jobs' : '?from=jobs')} />
  );
  // Only the empty state sits in a card on the web
  return (
    <>
      {summary}
      {device === 'mobile' || rows.length ? (
        body
      ) : (
        <Card padding="large" gap={3} aria-label="Quotes">
          {body}
        </Card>
      )}
      {flyout}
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
