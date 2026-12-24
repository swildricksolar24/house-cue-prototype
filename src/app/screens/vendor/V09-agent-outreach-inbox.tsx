import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { ListRow } from '../../../components/ListRow/ListRow';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { NOT_BUILT } from '../../shells/navPaths';
import type { ScreenProps } from '../registry';
import { ProEmergencyCard } from './_pro-emergency';
import { standingViewForPlan, useProLink } from './_pro-standing';
import {
  inProSetup,
  ProAppMobilePage,
  ProAppWebPage,
  ProCard,
  ProChip,
  ProKeyValues,
  ProNotLivePage,
  useProFrom,
} from './_pro-signup';
import { FOLLOW_TONE, FOLLOW_UPS } from '../../data/quotes';
import { openConvoDock } from '../../messages/dockStore';
import { ensureQuoteConvo, PRO } from '../../messages/store';
import { waitingOnPro } from '../../questions/store';
import { interestOf, type InterestLevel } from '../../standing/interest';
import { InterestMeter } from '../../standing/parts';
import { PRO_NAME } from '../../standing/store';
import { liveRequest, passOn, useLiveRequests, type LiveRequest } from './_pro-live';
import { RequestFacts } from './_pro-live-parts';
import './V09-agent-outreach-inbox.css';

/** Review change: Follow Up (?tab=followup): quotes that need a nudge (data/quotes.ts) */
type Tab = 'new' | 'quoted' | 'followup' | 'expired';

type Request = {
  id: string;
  title: string;
  area: string;
  window: string;
  tone: StatusTone;
  match: string;
  emergency?: boolean;
  /** The agent's brief (web detail panel) */
  brief?: { key: string; value: string }[];
  photos?: number;
  /** Phone card lines */
  lines?: string[];
  /** Follow Up, a homeowner's questions: where they're answered */
  to?: string;
  /** One a homeowner really sent (_pro-live.ts): its brief is their request */
  live?: LiveRequest;
  /** Quoted: how interested the homeowner looks */
  interest?: InterestLevel;
};

/**
 * New requests. Water heater and the emergency as drawn; Figma draws no brief for Slow kitchen drain, so its brief is
 * invented in the same shape.
 */
const NEW: Request[] = [
  {
    id: 'water-heater',
    title: 'Water heater not heating',
    area: 'Phoenix 85016',
    window: '11 h left',
    tone: 'warning',
    match: 'Past customer',
    brief: [
      { key: 'Item', value: 'Rheem 50 gal electric · 9 yrs' },
      { key: 'Serial', value: 'RH50-0419-8841' },
      { key: 'Error code', value: 'F28' },
      { key: 'History', value: 'Flushed Mar 2025 (by you)' },
      { key: 'Room', value: 'Garage · concrete floor' },
      { key: 'Availability', value: 'Thu or Fri mornings' },
      { key: 'Matters most', value: '1 Quality of Work · 2 Warranty · 3 Timeline' },
      { key: 'Questions', value: '3 to answer with your quote' },
    ],
    photos: 3,
    lines: ['Water heaters · Phoenix 85016 · quality first', 'Rheem 50 gal · 9 yrs · error F28', 'Why you: you serviced this home in 2025'],
  },
  {
    id: 'drain',
    title: 'Slow kitchen drain',
    area: 'Marana',
    window: '2 days',
    tone: 'success',
    match: 'Trade + area',
    brief: [
      { key: 'Item', value: 'Kitchen sink drain · double basin' },
      { key: 'History', value: 'None with you' },
      { key: 'Room', value: 'Kitchen' },
      { key: 'Availability', value: 'Weekdays after 3 PM' },
      { key: 'Matters most', value: '1 Price · 2 Timeline · 3 Responsiveness' },
    ],
    photos: 1,
    lines: ['Drains · Marana · price first', 'Double-basin sink · drains slowly', 'Why you: your trade and area'],
  },
  { id: 'burst', title: 'Burst pipe (emergency)', area: 'Phoenix 85016', window: '12 min', tone: 'danger', match: '24/7 opt-in', emergency: true },
];

/** Quoted (what the pro sent on the homeowner's requests comes first, _pro-live.ts) and Expired: Figma draws no rows for these tabs */
const QUOTED: Request[] = [
  { id: 'toilet', title: 'Toilet keeps running', area: 'Tempe', window: 'Deciding', tone: 'info', match: 'Trade + area', interest: 1 },
  { id: 'disposal', title: 'Garbage disposal swap', area: 'Mesa', window: 'Deciding', tone: 'info', match: 'Past customer', interest: 2 },
  // Review change: a decided quote, so the post-decision standing (V61) has a way in
  { id: 'water-heater-decided', title: 'Water heater not heating', area: 'Mesa', window: 'Lost', tone: 'danger', match: 'Trade + area' },
];
const EXPIRED: Request[] = [{ id: 'hose-bib', title: 'Hose bib leak', area: 'Chandler', window: 'Closed Nov 14', tone: 'neutral', match: 'Trade + area' }];

const DECLINE_REASONS = ['Too busy', 'Out of scope', 'Too far', 'Other'];

/** A quote window's time left in minutes ("12 min", "11 h left", "2 days"), for sorting; null for other labels */
const windowMinutes = (w: string): number | null => {
  const m = /^(\d+)\s*(min|h|day)/.exec(w);
  if (!m) return null;
  return Number(m[1]) * (m[2] === 'min' ? 1 : m[2] === 'h' ? 60 : 60 * 24);
};

/** Rental request, access via tenant (state frames 270:7804 web / 270:7439 phone) */
const RENTAL_LIST = [
  { title: 'Kitchen sink leaking · Phoenix', description: 'Rental · access via tenant · quote by Nov 10, 6 PM' },
  { title: 'Water heater no hot water · Mesa', description: 'Homeowner · emergency' },
  { title: 'Ceiling fan install · Tempe', description: 'Homeowner · quote by Nov 12' },
];
const RENTAL_WEB = [
  { key: 'Contact (access)', value: 'Marisol · tenant · phone shared after booking' },
  { key: 'Payer', value: 'Mesa Verde Holdings · Corinne Vasquez (manager)' },
  { key: 'Cost visibility', value: 'Status only: price, quotes and change orders go to the payer' },
  { key: 'Access windows', value: 'Weekdays 7–9 AM · entry when out allowed' },
  { key: 'Customer score', value: 'Landlord account · 92 (#187)' },
];
const RENTAL_PHONE = [
  { key: 'Contact (access)', value: 'Marisol · tenant · phone after booking' },
  { key: 'Payer', value: 'Mesa Verde Holdings · approves and pays' },
  { key: 'Cost visibility', value: 'Status only: discuss price with the payer' },
  { key: 'Access windows', value: 'Weekdays 7–9 AM · entry when out OK' },
  { key: 'Customer score', value: 'Landlord account · 92 (#187)' },
];

/**
 * V09 Agent outreach inbox — Figma J2 mobile 216:3952, web 216:5188 (B7 masters 211:24523 / 211:24524; Empty / Loading /
 * Error 110:15930… / 110:16134…; rental state 270:7439 / 270:7804). P0, the Requests tab's main page: the side nav's /
 * tab bar's Requests opens it, and Today's new requests open it with that request selected (?request=).
 * Web: "Requests" with the address note, New · 3 / Quoted · 5 / Expired chips, a Request / Area / Window / Match table
 * (rows select a request) and the request's brief: details, photos and video, Quote / Ask a question / Request a site
 * visit / Decline. Signed-in web pages stack their columns, so the brief sits under the table. The emergency's brief is
 * the emergency card (shared with V08). Phone: the chips, the emergency card, then a card per request.
 * Quote opens V10 for that request (?request=), Ask a question V31 and Request a site visit V32 (?via=requests).
 * Review change: Follow Up (?tab=followup; data/quotes.ts): quotes about to expire, with a question waiting or no answer,
 * each with a next step (Extend 7 Days, Reply → V31, Send Reminder); a step done here takes it off the list with a note.
 * Quoted rows open V59 / V60 (by plan) or V61 once decided; Expired rows V61 "No winner"; Neighborhood deals → V44;
 * the water heater's brief links its customer score (V58). Decline offers an optional reason (the note: too busy, out of scope, too far, other; review change: was required) and takes the request off the list with a banner.
 * Figma draws rows for New only: Quoted (latest 2 of 5) and Expired are invented, the same shape.
 * States: ?state=rental (rental request, access via tenant; Send quote / Ask the payer disabled), empty ("No requests
 * right now"), loading, error. Not drawn: Filled emergency, over daily limit, callback on own past work (V20).
 */
/** Review change: a new pro who isn't live yet sees the tab empty (ProNotLivePage) instead of the sample data */
export default function AgentOutreachInboxScreen(props: ScreenProps) {
  return inProSetup() ? <ProNotLivePage active="requests" title="Requests" subtitle="Not live yet" emptyTitle="No requests yet" body="Once you go live, quote requests from homeowners’ agents show up here." /> : <AgentOutreachInbox {...props} />;
}

function AgentOutreachInbox(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const from = useProFrom();
  const quote = (id: string) => navigate(`${screenPath('V10', 'pro')}?${from ? `from=${from}&` : ''}request=${id}`);
  const link = useProLink();
  // Review change: Quoted rows open where the quote stands (V59 on Pro, the locked preview V60 on Free) or, once
  // decided, the post-decision standing (V61); Expired rows open V61's "No winner"
  const rowTo = (r: Request) =>
    r.to
      ? r.to
      : tab === 'followup'
      ? r.window === 'Question waiting'
        ? link('V31', `request=${r.id}`)
        : liveRequest(r.id)
          ? link('V10', `request=${r.id}`)
          : link(standingViewForPlan() === 'locked' ? 'V60' : 'V59', `request=${r.id}`)
      : tab === 'quoted'
      ? r.window === 'Lost'
        ? link('V61', 'request=water-heater')
        : link(standingViewForPlan() === 'locked' ? 'V60' : 'V59', `request=${r.id}`)
      : link('V61', `request=${r.id}&state=no-winner`);
  const mobile = device === 'mobile';
  const state = screenState as string;
  const [tab, setTab] = useState<Tab>(params.get('tab') === 'followup' ? 'followup' : 'new');
  // Review change: follow-ups done here (extended, reminded) leave the list, with a note
  const [handled, setHandled] = useState<{ id: string; title: string; what: string }[]>([]);
  // Review change (Your Questions): what homeowners asked on your quotes, answered on the quote (the flush, V10) or in Messages
  // Review change: and the requests homeowners really sent (_pro-live.ts): to quote, quoted, and asked to improve
  const live = useLiveRequests();
  const liveRow = (r: LiveRequest): Request => {
    const first = r.state === 'new';
    const [label, tone]: [string, StatusTone] = first ? [r.p.quotesDue ? `Due ${r.p.quotesDue}` : 'New', 'warning'] : r.behind ? ['Asked to improve', 'warning'] : ({ quoted: ['Deciding', 'info'], declined: ['Declined', 'neutral'], won: ['Won', 'success'], lost: ['Lost', 'danger'], closed: ['Closed', 'neutral'], new: ['New', 'warning'] } as Record<LiveRequest['state'], [string, StatusTone]>)[r.state];
    const facts = [r.p.priorities[0] && `${r.p.priorities[0]} matters most`, r.toAnswer && `${r.toAnswer} ${r.toAnswer === 1 ? 'question' : 'questions'} to answer`].filter(Boolean).join(' · ');
    return { id: r.id, title: r.p.title, area: r.area, window: label, tone, match: `${r.ref}${r.mine.price ? ` · $${r.mine.price.toLocaleString('en-US')}` : ''}`, lines: [r.p.description, facts].filter(Boolean), live: r, to: link('V10', `request=${r.id}`), interest: r.state === 'quoted' ? interestOf(r.p, PRO_NAME).level : undefined };
  };
  const behindRows = live.filter((r) => r.behind).map((r): Request => ({ ...liveRow(r), id: `behind-${r.id}`, lines: ['They said your quote is behind. See why, and change it.'] }));
  const liveNew = live.filter((r) => r.state === 'new').map(liveRow);
  const quotedRows = [...live.filter((r) => r.state !== 'new').map(liveRow), ...QUOTED];
  const asked: Request[] = waitingOnPro().filter((w) => !liveNew.some((r) => r.live!.ref === w.ref)).map(({ ref, convo, questions }) => ({
    id: `ask-${ref}`,
    title: convo.title,
    area: 'Phoenix 85015',
    window: 'Question waiting',
    tone: FOLLOW_TONE['Question waiting'],
    match: `${ref}${convo.price ? ` · $${convo.price.toLocaleString('en-US')}` : ''}`,
    lines: [`“${questions[0].text}”${questions.length > 1 ? ` and ${questions.length - 1} more` : ''}`],
    to: live.some((r) => r.ref === ref) ? link('V10', `request=${live.find((r) => r.ref === ref)!.id}`) : link('V15', `chat=${convo.chatId}&c=${convo.id}`),
  }));
  const followRows: Request[] = [...behindRows, ...asked, ...FOLLOW_UPS.filter((x) => !handled.some((h) => h.id === x.request) && (liveRequest(x.request)?.state ?? 'quoted') === 'quoted').map((x) => ({
    id: x.request,
    title: x.title,
    area: x.area,
    window: x.reason,
    tone: FOLLOW_TONE[x.reason],
    match: `${x.quote} · $${x.price}`,
    lines: [x.detail],
  }))];
  // The next step for a follow-up: extend an expiring quote, remind a quiet homeowner, or answer their question
  const followAction = (r: Request) =>
    r.to
      ? { label: r.live ? 'Improve Quote' : 'Answer', to: r.to }
      : r.window === 'Expires tomorrow'
      ? { label: 'Extend 7 Days', done: 'Quote extended to Nov 26' }
      : r.window === 'Question waiting'
        ? { label: 'Reply', to: link('V31', `request=${r.id}`) }
        : { label: 'Send Reminder', done: 'Reminder sent' };
  const followButton = (r: Request) => {
    const a = followAction(r);
    return (
      <Button
        variant="secondary"
        size="small"
        aria-label={`${a.label}: ${r.title}`}
        onClick={() => ('to' in a && a.to ? navigate(a.to) : setHandled((h) => [...h, { id: r.id, title: r.title, what: (a as { done: string }).done }]))}
      >
        {a.label}
      </Button>
    );
  };
  const lastHandled = handled[handled.length - 1];
  const handledBanner = lastHandled && tab === 'followup' && (
    <Banner tone="success" title={`${lastHandled.what}: ${lastHandled.title}`}>
      The homeowner’s agent passes it on. It’s off your follow-ups.
    </Banner>
  );
  const [selected, setSelected] = useState(() => params.get('request') ?? liveNew[0]?.id ?? NEW[0].id);
  const [declined, setDeclined] = useState<{ id: string; title: string; reason: string | null; live?: boolean }[]>([]);
  const [declining, setDeclining] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);

  const open = [...liveNew, ...NEW].filter((r) => !declined.some((d) => d.id === r.id));
  const current = open.find((r) => r.id === selected) ?? open[0];
  const rows = tab === 'new' ? open : tab === 'quoted' ? quotedRows : tab === 'followup' ? followRows : EXPIRED;

  const decline = (id: string) => {
    const r = open.find((x) => x.id === id);
    if (r?.live) passOn(r.live);
    setDeclined((d) => [...d, { id, title: r?.title ?? '', reason, live: !!r?.live }]);
    setDeclining(null);
    setReason(null);
  };
  const lastDeclined = declined[declined.length - 1];
  const declinedBanner = lastDeclined && tab === 'new' && (
    <Banner tone="info" title={`Declined: ${lastDeclined.title}`}>
      {lastDeclined.reason && `Reason: ${lastDeclined.reason.toLowerCase()}. `}{lastDeclined.live ? 'The homeowner is told you can’t take it, not why.' : 'The homeowner’s agent asks another pro.'}
    </Banner>
  );

  const chips = (
    <div className="hc-pro-chips" role="group" aria-label="Show requests">
      <ProChip label={`New · ${open.length}`} selected={tab === 'new'} onClick={() => setTab('new')} />
      <ProChip label={`Quoted · ${quotedRows.length}`} selected={tab === 'quoted'} onClick={() => setTab('quoted')} />
      <ProChip label={`Follow Up · ${followRows.length}`} selected={tab === 'followup'} onClick={() => setTab('followup')} />
      <ProChip label="Expired" selected={tab === 'expired'} onClick={() => setTab('expired')} />
    </div>
  );

  const stateContent =
    screenState === 'empty' ? (
      <StateBlock title="No requests right now" body="New quote requests from HouseCue’s agent show up here." />
    ) : screenState === 'error' ? (
      <StateBlock
        kind="error"
        title="Couldn’t load requests"
        body="Check your connection and try again. Nothing was lost."
        actionLabel="Try again"
        onAction={() => setScreenState('default')}
      />
    ) : screenState === 'loading' ? (
      <>
        <SkeletonCard label="Loading requests" />
        <SkeletonCard label="Loading requests" />
      </>
    ) : null;

  // Review change: the requests (the web table and the phone's cards / rows) go through the shared DataTable: search,
  // sort by a column, filter by Area and Match, and drag the web columns into another order. The New / Quoted / Expired
  // chips stay (they switch lists). The Request names still select a request (New) or open where it stands.
  const pickRequest = (id: string) => {
    setSelected(id);
    setDeclining(null);
    setReason(null);
  };
  const requestColumns: DataTableColumn<Request>[] = [
    {
      key: 'request',
      label: 'Request',
      className: 'hc-medium-semibold',
      value: (r) => r.title,
      render: (r) =>
        tab === 'new' ? (
          <button type="button" className="hc-v09-pick hc-focus-ring" aria-pressed={current?.id === r.id} onClick={() => pickRequest(r.id)}>
            {r.title}
          </button>
        ) : tab === 'followup' ? (
          <span className="hc-v09-follow">
            <Link className="hc-v09-pick hc-focus-ring" to={rowTo(r)}>
              {r.title}
            </Link>
            <span className="hc-small hc-muted">{r.lines?.[0]}</span>
          </span>
        ) : (
          <Link className="hc-v09-pick hc-focus-ring" to={rowTo(r)}>
            {r.title}
          </Link>
        ),
    },
    { key: 'area', label: 'Area', className: 'hc-medium', filter: true, value: (r) => r.area, render: (r) => r.area },
    {
      key: 'window',
      label: tab === 'followup' ? 'Follow up' : 'Window',
      className: 'hc-medium',
      // Time left sorts by minutes ("12 min" before "11 h left"); the other tabs' labels sort as text
      value: (r) => windowMinutes(r.window) ?? r.window,
      render: (r) => <StatusPill label={r.window} tone={r.tone} />,
    },
    { key: 'match', label: tab === 'followup' ? 'Quote' : 'Match', className: 'hc-medium', filter: tab !== 'followup', value: (r) => r.match, render: (r) => r.match },
    ...(tab === 'quoted'
      ? [{ key: 'interest', label: 'Homeowner interest', value: (r: Request) => r.interest ?? -1, render: (r: Request) => (r.interest === undefined ? <span className="hc-muted">—</span> : <InterestMeter level={r.interest} />) } as DataTableColumn<Request>]
      : []),
    ...(tab === 'followup'
      ? [{ key: 'next', label: 'Next step', sortable: false, value: (r: Request) => followAction(r).label, render: followButton } as DataTableColumn<Request>]
      : []),
  ];
  const requestTable = (list: Request[], renderList?: (shown: Request[]) => ReactNode) => (
    <DataTable<Request>
      key={tab}
      id="pro-requests"
      label="requests"
      layout={renderList ? 'list' : 'table'}
      renderList={renderList}
      rows={list}
      rowKey={(r) => r.id}
      rowClassName={(r) => (tab === 'new' && current?.id === r.id ? 'is-selected' : undefined)}
      searchText={(r) => [r.window, ...(r.lines ?? [])].join(' ')}
      wrapClassName="hc-pro-table hc-v09-table"
      columns={requestColumns}
    />
  );

  const tabNote =
    tab === 'followup' ? (
      <p className="hc-small hc-muted">
        {followRows.length ? 'Quotes that need a nudge: about to expire, a question waiting, or no answer after 3 days.' : 'You’re all caught up. Nothing needs a follow-up.'}
      </p>
    ) : tab === 'quoted' ? (
      <p className="hc-small hc-muted">Open one to see where it stands. Interest shows how much they’ve looked, written and turned others down.</p>
    ) : tab === 'expired' ? (
      <p className="hc-small hc-muted">When a quote window closes the request expires. There’s no penalty.</p>
    ) : null;

  // Decline: optionally pick a reason (tap again to clear it), then confirm (the request leaves the list).
  // Review change: the reason is optional and never shared with the homeowner (V58's note); it was required.
  const openLive = (r: LiveRequest) => {
    const { chatId, convoId } = ensureQuoteConvo(PRO, r.ref, r.p.title, []);
    openConvoDock(chatId, convoId, 'pro');
  };
  const declineFlow = (r: Request, compact?: boolean) =>
    declining === r.id ? (
      <div className="hc-v09-decline">
        <p className="hc-medium-semibold">Why are you declining?</p>
        <p className="hc-small hc-muted">Only HouseCue sees this. It’s never shared with the homeowner.</p>
        <div className="hc-pro-chips" role="group" aria-label="Reason">
          {DECLINE_REASONS.map((d) => (
            <ProChip key={d} label={d} selected={reason === d} onClick={() => setReason(reason === d ? null : d)} />
          ))}
        </div>
        <div className="hc-pro-buttons">
          <Button onClick={() => decline(r.id)}>
            Decline request
          </Button>
          <Button variant="secondary" onClick={() => { setDeclining(null); setReason(null); }}>
            Cancel
          </Button>
        </div>
      </div>
    ) : (
      <div className="hc-pro-buttons">
        <Button onClick={() => quote(r.id)}>Quote</Button>
        <Button variant="secondary" onClick={() => (r.live ? openLive(r.live) : navigate(link('V31', `request=${r.id}`)))}>
          {compact ? 'Ask' : 'Ask a question'}
        </Button>
        {!compact && !r.live && (
          <Button variant="secondary" onClick={() => navigate(link('V32', `via=requests&request=${r.id}`))}>
            Request a site visit
          </Button>
        )}
        <Button variant="secondary" onClick={() => setDeclining(r.id)}>
          Decline
        </Button>
      </div>
    );

  /* ---------------- Rental request, access via tenant ---------------- */
  if (state === 'rental') {
    const pills = (
      <div className="hc-v09-pills">
        <StatusPill label="Rental" tone="info" />
        {!mobile && <StatusPill label="Access via tenant" tone="neutral" />}
      </div>
    );
    const rentalButtons = (
      <div className="hc-pro-buttons">
        <Button disabled title={NOT_BUILT}>
          Send quote
        </Button>
        <Button variant="secondary" disabled title={NOT_BUILT}>
          Ask the payer
        </Button>
      </div>
    );
    if (mobile) {
      return (
        <ProAppMobilePage active="requests" appTitle="Requests">
          <h1 className="hc-visually-hidden">Requests</h1>
          <ProCard title="Kitchen sink leaking · Phoenix">
            {pills}
            <ProKeyValues rows={RENTAL_PHONE} />
            {rentalButtons}
          </ProCard>
        </ProAppMobilePage>
      );
    }
    return (
      <ProAppWebPage
        active="requests"
        title="Requests"
        subtitle="Pre-briefed by each homeowner’s agent. Street addresses show after booking."
        breadcrumb={<ConsoleBreadcrumb parent="Requests" current={null} />}
      >
        <div className="hc-v09-list">
          {RENTAL_LIST.map((r) => (
            <ListRow key={r.title} title={r.title} description={r.description} />
          ))}
        </div>
        <ProCard title="Kitchen sink leaking">
          {pills}
          <dl className="hc-v09-facts">
            {RENTAL_WEB.map((f) => (
              <div key={f.key} className="hc-v09-facts__row">
                <dt className="hc-small hc-muted">{f.key}</dt>
                <dd className="hc-medium">{f.value}</dd>
              </div>
            ))}
          </dl>
          {rentalButtons}
        </ProCard>
      </ProAppWebPage>
    );
  }

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active="requests" appTitle="Requests">
        <h1 className="hc-visually-hidden">Requests</h1>
        {chips}
        {stateContent ??
          (tab === 'new' ? (
            <>
              {declinedBanner}
              {/* The emergency card first, as drawn (until another sort is picked) */}
              {requestTable([...open].sort((a, b) => Number(!!b.emergency) - Number(!!a.emergency)), (shown) =>
                shown.map((r) =>
                  r.emergency ? (
                    <ProEmergencyCard key={r.id} />
                  ) : (
                    <ProCard key={r.id} title={r.title} aside={<StatusPill label={r.window} tone={r.tone} />}>
                      {r.lines?.map((l) => (
                        <p key={l} className="hc-small hc-muted">
                          {l}
                        </p>
                      ))}
                      {declineFlow(r, true)}
                    </ProCard>
                  ),
                ),
              )}
            </>
          ) : (
            <>
              {handledBanner}
              {tab === 'followup' ? (
                requestTable(rows, (shown) =>
                  shown.map((r) => (
                    <ProCard key={r.id} title={r.title} aside={<StatusPill label={r.window} tone={r.tone} />}>
                      <p className="hc-small hc-muted">
                        {r.area} · {r.match}
                      </p>
                      {r.lines?.map((l) => (
                        <p key={l} className="hc-small">
                          {l}
                        </p>
                      ))}
                      <div className="hc-pro-buttons">
                        {followButton(r)}
                        <Button variant="secondary" size="small" onClick={() => navigate(rowTo(r))}>
                          Open
                        </Button>
                      </div>
                    </ProCard>
                  )),
                )
              ) : requestTable(rows, (shown) => (
                <div className="hc-v09-rows">
                  {shown.map((r) => (
                    <div key={r.id} className="hc-v09-row">
                      <TaskRow icon="email" title={r.title} meta={`${r.area} · ${r.window}`} to={rowTo(r)} />
                      {r.interest !== undefined && <InterestMeter level={r.interest} />}
                    </div>
                  ))}
                </div>
              ))}
              {tabNote}
            </>
          ))}
        <Link className="hc-pro-row-link" to={link('V44')}>
          <ListRow icon="users" title="Neighborhood deals" description="Book several homes on one street together" />
        </Link>
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="requests"
      title="Requests"
      subtitle="Pre-briefed by each homeowner’s agent. Street addresses show after booking."
      breadcrumb={<ConsoleBreadcrumb parent="Requests" current={null} />}
      // Review change: Neighborhood deals (V44) opens from Requests
      actions={
        <Button variant="secondary" onClick={() => navigate(link('V44'))}>
          Neighborhood deals
        </Button>
      }
    >
      {chips}
      {stateContent ?? (
        <>
          {declinedBanner}
          {handledBanner}
          {requestTable(rows)}
          {tabNote}
          {tab === 'new' &&
            current &&
            (current.emergency ? (
              <ProEmergencyCard />
            ) : (
              <ProCard title={current.title} aside={<StatusPill label={current.window} tone={current.tone} />}>
                {current.live ? (
                  <>
                    <RequestFacts r={current.live} />
                    {current.live.toAnswer > 0 && <p className="hc-medium-semibold">{current.live.toAnswer} {current.live.toAnswer === 1 ? 'question' : 'questions'} to answer with your quote</p>}
                  </>
                ) : (
                  <>
                    <ProKeyValues rows={current.brief ?? []} />
                    <ImagePlaceholder label={`Photos and video (${current.photos ?? 0})`} height={110} />
                  </>
                )}
                {/* Review change: the customer score panel (V58) opens from the water heater's brief */}
                {current.id === 'water-heater' && (
                  <Link className="hc-small" to={link('V58', 'request=water-heater')}>
                    See this customer’s score
                  </Link>
                )}
                {declineFlow(current)}
              </ProCard>
            ))}
        </>
      )}
    </ProAppWebPage>
  );
}
