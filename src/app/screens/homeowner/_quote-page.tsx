import { Fragment, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { choosePro, convosForProject, ensureQuoteConvo, useMessagesChanged } from '../../messages/store';
import { ConversationsList } from '../../messages/ConversationsList';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUser } from '../../prototype/newUser';
import { getOwnerJob, updateOwnerJob } from '../../prototype/ownerJobs';
import { usePrototype } from '../../prototype/PrototypeContext';
import { openRequestQuotes } from '../../prototype/requestQuotes';
import { FormDialog } from '../../shells/EditDialog';
import { ExplainedTitle } from '../../shells/Explainer';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { plural } from '../../format';
import { PageTabs, type PageTab } from './_page-tabs';
import { proDetails, projectMoney as money, QUOTE_PHASES, setProjectState, type Project, type ProjectQuote } from './_project-data';
import { EditProjectDialog } from './_project-dialog';
import { useProjectEdits } from './_project-edits';
import {
  AboutCard,
  ActionsCard,
  agentPick,
  checksFor,
  Field,
  HistoryCard,
  initials,
  messagePro,
  NextCard,
  partyFor,
  recordOrigin,
  slotsFor,
  Steps,
  Strip,
  switchTo,
  TrustRow,
  whenRank,
  withEdit,
  type ActionRow,
  type Next,
} from './_project-parts';
import { withLog } from './_project-state';
import { adviceFor } from './_quote-advice';
import { NotesPopup, RecordNotes } from './_record-notes';
import { dayLabel, useTasks } from './_tasks';
import './C79-portfolio-dashboard.css';

/*
 * Review change (quotes and projects are separate): a quote request's own page (C18 ?job=<id> while no vendor is chosen;
 * ?view=quote after, read-only). It's about deciding: Your Request (the problem, photos, when and budget, and which vendors
 * were asked), Compare (every quote side by side), Agent's Advice (its pick, what's fair, what to ask, what could raise the
 * price, repair or replace), Messages (one conversation per vendor) and Confirmations (what you approved, and when).
 * Choosing a vendor asks once, with the price, what's included, the visit and the card hold; that makes the project
 * (PR-####, _project-page.tsx), which takes it from there: the visit, the work, the checks and the payment.
 */

const CARD = 'Visa ending 4242';
type Dialog = null | 'edit' | 'decline' | 'choose' | 'estimate' | 'invite' | 'cancel';

export function QuotePage({ project: raw }: { project: Project }) {
  const mobile = usePrototype().device === 'mobile';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const taskTitle = useTasks().all.find((t) => t.id === params.get('task'))?.title;
  const origin = recordOrigin(params, taskTitle, true);
  const fresh = useNewUser() === 'homeowner';
  useMessagesChanged();
  const edit = useProjectEdits()[raw.id];
  const p = withEdit(raw, edit);
  const ref = p.quoteRef!;
  const set = (change: Parameters<typeof setProjectState>[1]) => setProjectState(p.id, change);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [picked, setPicked] = useState<ProjectQuote | null>(null);
  const [toast, say] = useState('');
  const goTab = (tab: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', tab);
        return next;
      },
      { replace: true },
    );

  /** Still being decided: it can be changed. Once a vendor is chosen (or it's closed) the quote is a record to read. */
  const open = p.isQuote && !p.closed;
  const chosen = p.isQuote ? undefined : p.quotes.find((q) => q.status === 'chosen');
  const received = p.quotes.filter((q) => q.price && q.status !== 'waiting');
  const inQuotes = received.filter((q) => q.status !== 'declined');
  const waiting = p.quotes.filter((q) => q.status === 'waiting');
  // Handled by you (Request Quotes, Who Gets It): the agent stays out, so no pick and no advice
  const self = p.selfRun;
  const pick = self ? null : agentPick(p.quotes, p.priorities);
  const job = getOwnerJob(p.id);
  const estimates = p.mine.estimates ?? {};
  const phase = p.isQuote ? (inQuotes.length ? 1 : 0) : 2;
  const asked = p.phase >= 1 || !p.isQuote;
  const lowest = inQuotes.length ? Math.min(...inQuotes.map((q) => q.price!)) : 0;
  const highest = inQuotes.length ? Math.max(...inQuotes.map((q) => q.price!)) : 0;
  const openProject = () => navigate(switchTo(params, 'project'));

  useDemoActions(open && waiting.length ? [{ label: 'Quotes Arrive', onClick: () => (set((s) => ({ ...s, arrived: true })), say(`${plural(waiting.length, 'more quote')} came in.`)) }] : []);

  /* ---- What you can do ---- */
  // One you made opens in the form it was made with; a sample one (or one already changed the old way) in Edit Request
  const editRequest = () => (job?.howMany && !edit ? openRequestQuotes(`job=${p.id}`) : setDialog('edit'));
  const startChoose = (q: ProjectQuote) => (setPicked(q), setDialog('choose'));
  const getMore = () => (set((s) => ({ ...s, arrived: false, moreQuotes: Math.min(3, (s.moreQuotes ?? 0) + 1) })), say('Asked one more pro to quote.'));
  const declineQuote = (q: ProjectQuote) => (set((s) => withLog({ ...s, declinedQuotes: [...(s.declinedQuotes ?? []), q.pro] }, `You declined ${q.pro}’s quote`, money(q.price!))), say(`Declined ${q.pro}’s quote. We’ll let them know.`));
  const undoDecline = (q: ProjectQuote) => (set((s) => withLog({ ...s, declinedQuotes: (s.declinedQuotes ?? []).filter((n) => n !== q.pro) }, `You took back declining ${q.pro}’s quote`)), say(`${q.pro}’s quote is open again.`));
  const approve = () => (
    set((s) => withLog({ ...s, approved: true, declined: false }, 'You approved getting quotes', 'Your request goes to 3 pros: what’s wrong, your photos and when you’re home. Not your phone number, gate code or full address.')),
    say('Approved. Your agent is asking 3 pros for quotes.')
  );
  /** The one confirmation: the vendor is booked, the quote closes and the project starts, with everything carried over */
  const choose = (q: ProjectQuote, when: string) => {
    set((s) => withLog({ ...s, chosen: q.pro, booked: { when, method: CARD }, cancelled: undefined }, `You chose ${q.pro}`, `${money(q.price!)} · visit ${when} · held on your ${CARD}`));
    if (getOwnerJob(p.id)) updateOwnerJob(p.id, { stage: 'booked', proName: q.pro, visit: when });
    const party = partyFor(q.pro, q.trade);
    ensureQuoteConvo(party, ref, p.title, []);
    choosePro(ref, party, {}, p.ref);
    navigate(switchTo(params, 'project', { booked: '1' }));
  };

  /* ---- What's next ---- */
  const next: Next = (() => {
    if (chosen)
      return {
        icon: 'success',
        tone: 'done',
        title: `You chose ${chosen.pro}, ${money(chosen.price ?? 0)}`,
        body: <>It’s now project {p.ref}. This quote stays here to look back on.</>,
        main: { label: `Open Project ${p.ref}`, onClick: openProject },
      };
    if (p.closed)
      return {
        icon: 'close',
        tone: 'done',
        title: p.mine.cancelled ? 'Request cancelled' : 'Request declined',
        body: p.declineReason ?? 'Nothing was booked or paid.',
        main: { label: 'Reopen Request', onClick: () => set((s) => withLog({ ...s, declined: false, reopened: true, cancelled: false }, 'You reopened the request')) },
      };
    if (p.phase === 0)
      return {
        icon: 'checklist',
        tone: 'action',
        title: 'Approve it so your agent can get quotes',
        body: <>Your agent will ask 3 trusted pros near you. {p.budget ? `${p.budget}. ` : ''}Nothing is booked or paid until you choose.</>,
        main: { label: 'Approve and Get Quotes', onClick: approve },
        second: { label: 'Decline', onClick: () => setDialog('decline') },
      };
    if (!inQuotes.length)
      return {
        icon: 'quote',
        tone: 'wait',
        title: waiting.length ? `${self ? 'You' : 'Your agent'} asked ${plural(waiting.length, 'pro')} for quotes` : 'No quotes left to choose from',
        body: waiting.length ? <>Quotes usually come in within a day. We’ll tell you when they do.</> : <>Ask more pros, or add one you know.</>,
        main: { label: 'Add a Pro You Know', onClick: () => setDialog('invite') },
        second: self ? undefined : { label: 'Get More Quotes', onClick: getMore },
      };
    return {
      icon: 'quote',
      tone: 'action',
      title: p.stage === 'quoting' && waiting.length ? `${inQuotes.length} of ${inQuotes.length + waiting.length} quotes are in` : `${plural(inQuotes.length, 'quote')} ready to compare`,
      body: pick ? (
        <>
          Your agent recommends <strong>{pick.pick.pro}</strong> at {money(pick.pick.price!)}: {pick.why[0]}.{waiting.length > 0 && ` Still waiting on ${waiting.length}${p.quotesDue ? `, due ${p.quotesDue}` : ''}.`}
        </>
      ) : (
        <>Compare them side by side and choose one.{waiting.length > 0 && ` Still waiting on ${waiting.length}${p.quotesDue ? `, due ${p.quotesDue}` : ''}.`}</>
      ),
      main: { label: 'Compare Quotes', onClick: () => goTab('compare') },
      second: pick && pick.pick.trust.background !== 'running' ? { label: `Choose ${pick.pick.pro}`, onClick: () => startChoose(pick.pick) } : undefined,
    };
  })();
  const opensHere = params.get('tab') === 'compare' && next.main?.label === 'Compare Quotes';
  const bottomMain = opensHere ? next.second : next.main;

  /* ---- Top ---- */
  const status = chosen ? { label: 'Vendor Chosen', tone: 'success' as const } : { label: p.status, tone: p.tone };
  const pill = <StatusPill label={status.label} tone={status.tone} />;
  const pencil = open && <Button variant="tertiary" size="small" icon="edit" aria-label="Edit request" title="Edit request" className="hc-proj-pencil" onClick={editRequest} />;
  const strip = (
    <Strip
      mobile={mobile}
      items={[
        ['quote', 'Quotes', asked ? `${received.length} of ${Math.max(p.quotes.length, p.quotesAsked)} in` : 'Not asked yet', waiting.length && open && asked ? `Waiting on ${waiting.length}` : undefined],
        ['dollar-sign', chosen ? 'Price' : 'Prices', chosen ? money(chosen.price ?? 0) : inQuotes.length ? (lowest === highest ? money(lowest) : `${money(lowest)}–${money(highest)}`) : '—', p.budget ? `Budget: ${p.budget.charAt(0).toLowerCase()}${p.budget.slice(1)}` : undefined],
        chosen ? ['account', 'Vendor', chosen.pro, [chosen.rating && `★ ${chosen.rating}`, chosen.trade].filter(Boolean).join(' · ')] : self ? ['account', 'Handled By', 'You', 'You answer and follow up'] : ['agent', 'Agent’s Pick', pick?.pick.pro ?? 'When quotes are in', pick ? money(pick.pick.price!) : undefined],
        ['clock', p.needBy ? 'Finish By' : 'Requested', p.needBy ? dayLabel(p.needBy, true) : p.reported, p.priority === 'High' ? 'High priority' : undefined],
      ]}
    />
  );
  const steps = !p.closed || chosen ? (
    <Steps
      mobile={mobile}
      label="Where this quote is"
      at={phase}
      finished={phase === 2}
      steps={QUOTE_PHASES.map((name, i) => ({ name, sub: [p.reported, asked ? `${received.length} of ${Math.max(p.quotes.length, p.quotesAsked)}` : '', chosen ? chosen.pro : 'Becomes a project'][i] }))}
    />
  ) : null;
  const toastEl = toast && (
    <Banner tone="success" title={toast} onClose={() => say('')}>
      {null}
    </Banner>
  );

  /* ---- Your Request ---- */
  const QUOTE_WORD: Record<ProjectQuote['status'], { label: string; tone: 'success' | 'info' | 'neutral' }> = {
    in: { label: 'Quoted', tone: 'info' },
    waiting: { label: chosen || p.closed ? 'Didn’t quote' : 'Waiting', tone: 'neutral' },
    chosen: { label: 'Chosen', tone: 'success' },
    'not-chosen': { label: 'Not chosen', tone: 'neutral' },
    declined: { label: 'Declined', tone: 'neutral' },
  };
  const requestCard = (
    <AboutCard p={p} quote title="Your Request" explainer="quote-about" number={ref} extras={edit?.extras} mobile={mobile}>
      <Field label="Want Project Completed By" value={p.needBy ? dayLabel(p.needBy, true) : 'No date set'} />
      <Field label="Budget" value={p.budget ?? 'Not set'} />
      {job && <Field label="Handled By" value={self ? 'You' : 'Your agent'} />}
    </AboutCard>
  );
  const vendorsCard = (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-quote-vendors">
      <div className="hc-proj-card-head">
        <ExplainedTitle k="quote-vendors">
          <h2 id="hc-quote-vendors" className="hc-large-bold">
            Who Was Asked
          </h2>
        </ExplainedTitle>
        {open && asked && (
          <div className="hc-proj-row">
            {!self && (
              <Button variant="tertiary" size="small" leadingIcon="plus" onClick={getMore}>
                Get More Quotes
              </Button>
            )}
            <Button variant="tertiary" size="small" leadingIcon="account" onClick={() => setDialog('invite')}>
              Add a Pro You Know
            </Button>
          </div>
        )}
      </div>
      {asked && p.quotes.length ? (
        <ul className="hc-proj-waitlist">
          {p.quotes.map((q) => (
            <li key={q.id}>
              <span className="hc-proj-avatar hc-proj-avatar--small" aria-hidden>
                {initials(q.pro)}
              </span>
              <span className="hc-proj-waitlist__text">
                <span className="hc-medium-semibold">
                  {q.pro}
                  {q.price && q.status !== 'waiting' ? ` · ${money(q.price)}` : ''}
                </span>
                <span className="hc-small hc-muted">
                  {q.trade}
                  {q.rating ? ` · ★ ${q.rating}` : ''}
                  {estimates[q.pro] ? ` · Estimate visit ${estimates[q.pro]}` : q.status === 'waiting' && open && p.quotesDue ? ` · due ${p.quotesDue}` : ''}
                </span>
              </span>
              <StatusPill label={QUOTE_WORD[q.status].label} tone={QUOTE_WORD[q.status].tone} />
              {q.status === 'waiting' && open ? (
                <Button variant="tertiary" size="small" onClick={() => say(`Nudged ${q.pro}.${self ? '' : ' Your agent will follow up too.'}`)}>
                  Nudge
                </Button>
              ) : (
                <Button variant="tertiary" size="small" icon="chat" aria-label={`Message ${q.pro}`} title={`Message ${q.pro}`} onClick={() => messagePro(p, q.pro, q.trade, 'question')} />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="hc-medium hc-muted">{open ? 'No one yet. Approve the request and your agent asks 3 trusted pros near you.' : 'No pros were asked.'}</p>
      )}
    </Card>
  );
  const noteTarget = { kind: 'project' as const, id: p.id, name: p.title };
  const actionRows: ActionRow[] = open
    ? [
        ...(asked && !self ? [{ label: 'Get More Quotes', icon: 'plus' as IconName, onClick: getMore }] : []),
        ...(asked ? [{ label: 'Add a Pro You Know', icon: 'account' as IconName, onClick: () => setDialog('invite') }] : []),
        // Who handles it can change while it's open
        ...(job && asked ? [{ label: self ? 'Let My Agent Handle It' : 'Handle It Myself', icon: (self ? 'agent' : 'account') as IconName, onClick: () => (updateOwnerJob(p.id, { agent: self }), say(self ? 'Your agent has it from here: it answers vendors, follows up and compares the quotes.' : 'It’s yours now. You answer the vendors and follow up; your agent stays out.')) }] : []),
        ...(asked && !self ? [{ label: 'See the Agent’s Advice', icon: 'agent' as IconName, onClick: () => goTab('advice') }] : []),
        ...(!p.mine.photo ? [{ label: 'Add a Photo', icon: 'plus' as IconName, onClick: () => (set((s) => ({ ...s, photo: true })), say('Photo added. The pros you asked can see it.')) }] : []),
        { label: 'Edit Request', icon: 'edit', onClick: editRequest },
        ...(asked ? [{ label: 'Cancel Request', icon: 'delete' as IconName, onClick: () => setDialog('cancel'), danger: true }] : []),
      ]
    : [];
  const requestStack = (
    <div className="hc-proj-stack">
      {requestCard}
      {vendorsCard}
      <RecordNotes target={noteTarget} explainer="record-notes" className="" />
      {/* The phone has the actions last (the main one is the bottom button) */}
      {mobile && actionRows.length > 0 && <ActionsCard rows={actionRows} />}
    </div>
  );
  const requestTab =
    mobile || !open ? (
      requestStack
    ) : (
      <div className="hc-proj-overview">
        {requestStack}
        <div className="hc-proj-side">
          <ActionsCard main={next.main} rows={actionRows} />
        </div>
      </div>
    );

  /* ---- Compare ---- */
  const [compareIds, setCompareIds] = useState<string[] | null>(null);
  const comparable = received;
  // The first four: the chosen one and the Agent's pick always, then the others still open, then any you declined
  const weight = (q: ProjectQuote) => (q.status === 'chosen' || q.id === pick?.pick.id ? 0 : q.status === 'declined' ? 2 : 1);
  const firstFour = [...comparable].sort((a, b) => weight(a) - weight(b)).slice(0, 4);
  const compared = comparable.filter((q) => (compareIds ? compareIds.includes(q.id) : firstFour.includes(q))).slice(0, 4);
  const prices = comparable.map((q) => q.price!).sort((a, b) => a - b);
  const median = prices.length ? prices[Math.floor(prices.length / 2)] : 0;
  const best = (pickFn: (q: ProjectQuote) => number, low = false) => {
    if (compared.length < 2) return null;
    const vals = compared.map(pickFn);
    const target = low ? Math.min(...vals) : Math.max(...vals);
    return vals.filter((v) => v === target).length === vals.length ? null : target;
  };
  const bestPrice = best((q) => q.price!, true);
  const bestWarranty = best((q) => q.warrantyMonths);
  const bestRating = best((q) => q.rating ?? 0);
  const bestWhen = best((q) => whenRank(q.earliest), true);
  const trustScore = (q: ProjectQuote) => [q.trust.license, q.trust.insurance, q.trust.background === 'clear', q.trust.complaints, q.inNetwork].filter(Boolean).length;
  const bestTrust = best(trustScore);
  const cell = (key: string, content: ReactNode, isBest?: boolean) => (
    <td key={key} className={isBest ? 'hc-proj-cmp__best' : undefined}>
      {content}
      {isBest && <span className="hc-proj-cmp__tag hc-small-bold">Best</span>}
    </td>
  );
  const toggleCompare = (id: string) => {
    const cur = compared.map((q) => q.id);
    const nextIds = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    if (nextIds.length > 4) return say('Compare up to 4 at a time. Untick one first.');
    if (nextIds.length < 1) return;
    setCompareIds(nextIds);
  };
  const chooseBtn = (q: ProjectQuote) =>
    q.status !== 'in' ? (
      <StatusPill label={QUOTE_WORD[q.status].label} tone={QUOTE_WORD[q.status].tone} />
    ) : !open ? null : (
      <Button size="small" disabled={q.trust.background === 'running'} onClick={() => startChoose(q)} aria-label={`Choose ${q.pro}, ${money(q.price!)}`}>
        Choose
      </Button>
    );
  /** The rows about what you said matters most: "Your #1" */
  const yours = (...factors: string[]) => {
    const at = p.priorities.findIndex((f) => factors.includes(f));
    return at < 0 ? null : <span className="hc-rq-yours hc-small-bold">Your #{at + 1}</span>;
  };
  const compareTable = compared.length > 0 && (
    <div className="hc-proj-cmp-wrap" tabIndex={0} role="region" aria-label="Quotes side by side">
      <table className="hc-proj-cmp">
        <thead>
          <tr>
            <th scope="col" className="hc-small hc-muted">
              {compared.length} of {comparable.length} quotes
            </th>
            {compared.map((q) => (
              <th key={q.id} scope="col" className={pick?.pick.id === q.id ? 'hc-proj-cmp__pick' : undefined}>
                {pick?.pick.id === q.id && (
                  <span className="hc-proj-cmp__picktag hc-small-bold">
                    <Icon name="agent" size={16} /> Agent’s pick
                  </span>
                )}
                <span className="hc-medium-semibold">{q.pro}</span>
                <span className="hc-small hc-muted">{q.city}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Price{yours('Price')}</th>
            {compared.map((q) => cell(q.id, <><span className="hc-h4">{money(q.price!)}</span>{q.revisedFrom && <span className="hc-small hc-muted"> was <s>{money(q.revisedFrom)}</s></span>}</>, q.price === bestPrice))}
          </tr>
          <tr>
            <th scope="row">Breakdown</th>
            {compared.map((q) => (
              <td key={q.id}>
                <ul className="hc-proj-cmp__lines">
                  {q.lines.map((l) => (
                    <li key={l.label} className="hc-small">
                      <span>{l.label}</span>
                      <span>{money(l.amount)}</span>
                    </li>
                  ))}
                </ul>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Included</th>
            {compared.map((q) => (
              <td key={q.id}>
                <ul className="hc-proj-cmp__list">
                  {q.includes.map((x) => (
                    <li key={x} className="hc-small">
                      <Icon name="check" size={16} /> {x}
                    </li>
                  ))}
                </ul>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Not included</th>
            {compared.map((q) => (
              <td key={q.id}>
                <ul className="hc-proj-cmp__list hc-proj-cmp__list--out">
                  {q.excludes.map((x) => (
                    <li key={x} className="hc-small">
                      <Icon name="close-small" size={16} /> {x}
                    </li>
                  ))}
                </ul>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Warranty{yours('Warranty')}</th>
            {compared.map((q) => cell(q.id, <span className="hc-small">{q.warranty}</span>, q.warrantyMonths === bestWarranty))}
          </tr>
          <tr>
            <th scope="row">Earliest visit{yours('Timeline')}</th>
            {compared.map((q) => cell(q.id, <span className="hc-small">{q.earliest ?? '—'}<br /><span className="hc-muted">Takes {q.duration}</span></span>, whenRank(q.earliest) === bestWhen))}
          </tr>
          <tr>
            <th scope="row">Deposit and payment</th>
            {compared.map((q) => (
              <td key={q.id} className={q.inNetwork ? undefined : 'hc-proj-cmp__warn'}>
                <span className="hc-small">{q.deposit}</span>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Checked by HouseCue{yours('Licensed and Insured')}</th>
            {compared.map((q) => cell(q.id, <TrustRow trust={q.trust} inNetwork={q.inNetwork} />, trustScore(q) === bestTrust))}
          </tr>
          <tr>
            <th scope="row">Reviews{yours('Reviews and Experience', 'Quality of Work')}</th>
            {compared.map((q) => cell(q.id, <span className="hc-small"><span className="hc-proj-stars">★ {q.rating ?? '—'}</span> · {q.reviews} reviews<br /><span className="hc-muted">{q.tier}{q.nearbyJobs ? ` · ${q.nearbyJobs} job${q.nearbyJobs === 1 ? '' : 's'} near you` : ''}</span></span>, (q.rating ?? 0) === bestRating))}
          </tr>
          {p.priorities.includes('Responsiveness') && (
            <tr>
              <th scope="row">Replies{yours('Responsiveness')}</th>
              {compared.map((q) => (
                <td key={q.id}>
                  <span className="hc-small">{proDetails(q.pro).replies || '—'}</span>
                </td>
              ))}
            </tr>
          )}
          <tr>
            <th scope="row">Things to check</th>
            {compared.map((q) => {
              const checks = checksFor(q, median);
              return (
                <td key={q.id}>
                  {checks.length ? (
                    <ul className="hc-proj-checks">
                      {checks.map((c) => (
                        <li key={c.text} className={`hc-small hc-proj-checks--${c.tone}`}>
                          <Icon name={c.tone === 'good' ? 'success' : c.tone === 'bad' ? 'error' : 'warning'} size={16} /> {c.text}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="hc-small hc-muted">Nothing to flag</span>
                  )}
                </td>
              );
            })}
          </tr>
          <tr>
            <th scope="row">Good until</th>
            {compared.map((q) => (
              <td key={q.id}>
                <span className="hc-small">{q.validUntil ?? '—'}</span>
              </td>
            ))}
          </tr>
          <tr className="hc-proj-cmp__actions">
            <th scope="row">
              <span className="hc-visually-hidden">Actions</span>
            </th>
            {compared.map((q) => (
              <td key={q.id}>
                <div className="hc-proj-cmp__btns">
                  {chooseBtn(q)}
                  {q.status === 'declined' && open && (
                    <Button variant="tertiary" size="small" onClick={() => undoDecline(q)}>
                      Undo Decline
                    </Button>
                  )}
                  {estimates[q.pro] && <span className="hc-small hc-muted">Estimate visit: {estimates[q.pro]}</span>}
                  {q.trust.background === 'running' && open && <span className="hc-small hc-muted">Once the check clears</span>}
                  <Button variant="secondary" size="small" leadingIcon="chat" onClick={() => messagePro(p, q.pro, q.trade, 'question')}>
                    Ask a Question
                  </Button>
                  {q.status === 'in' && open && (
                    <Button variant="tertiary" size="small" leadingIcon="calendar" onClick={() => (setPicked(q), setDialog('estimate'))}>
                      {estimates[q.pro] ? 'Change Estimate Visit' : 'Ask for an Estimate Visit'}
                    </Button>
                  )}
                  {q.status === 'in' && open && (
                    <Button variant="tertiary" size="small" onClick={() => declineQuote(q)}>
                      Decline
                    </Button>
                  )}
                </div>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
  const compareTab = (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-cmp-title">
      <div className="hc-proj-card-head">
        <ExplainedTitle k="quote-compare">
          <h2 id="hc-proj-cmp-title" className="hc-large-bold">
            Compare Quotes
          </h2>
        </ExplainedTitle>
        {open && asked && !self && (
          <Button variant="tertiary" size="small" leadingIcon="plus" onClick={getMore}>
            Get More Quotes
          </Button>
        )}
      </div>
      {comparable.length > 1 && (
        <fieldset className="hc-proj-pickrow">
          <legend className="hc-small hc-muted">Side by side (up to 4)</legend>
          {comparable.map((q) => {
            const on = compared.some((c) => c.id === q.id);
            return (
              <label key={q.id} className={on ? 'hc-proj-chip hc-proj-chip--on' : 'hc-proj-chip'}>
                <input type="checkbox" checked={on} onChange={() => toggleCompare(q.id)} />
                <span className="hc-small">
                  {q.pro} · {money(q.price!)}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
      {compareTable || <p className="hc-medium hc-muted">{asked ? 'No quotes yet. We’ll tell you when they come in.' : 'Approve the request to get quotes.'}</p>}
      {comparable.length > 1 && <p className="hc-small hc-muted">Best marks the strongest on each row.</p>}
    </Card>
  );

  /* ---- Agent's Advice ---- */
  const advice = adviceFor(p.title, p.description);
  const [fairLow, fairHigh] = advice.range;
  const fair = inQuotes.filter((q) => q.price! >= fairLow && q.price! <= fairHigh).length;
  const list = (items: string[], icon: IconName) => (
    <ul className="hc-quote-list">
      {items.map((x) => (
        <li key={x} className="hc-medium">
          <Icon name={icon} size={20} /> {x}
        </li>
      ))}
    </ul>
  );
  const pad = mobile ? 'medium' : 'large';
  const adviceTab = (
    <div className="hc-proj-stack">
      <Card padding={pad} gap={3} className="hc-proj-pick" aria-labelledby="hc-proj-pick-title">
        <div className="hc-proj-agent hc-proj-agent--plain">
          <Icon name="agent" size={24} />
          <div>
            <h2 id="hc-proj-pick-title" className="hc-large-bold">
              {pick ? `${chosen ? 'Your agent recommended' : 'Your agent recommends'} ${pick.pick.pro}, ${money(pick.pick.price!)}` : 'Your agent will pick one when quotes are in'}
            </h2>
            <p className="hc-medium">{pick ? `Because they’re ${pick.why.join(', ')}.` : 'It weighs price, checks, warranty, reviews and how soon they can come.'}{p.priorities.length > 0 && ` It put what you said matters most first: ${p.priorities.slice(0, 3).join(', ')}.`}</p>
            {p.agentNote && open && <p className="hc-small hc-muted">{p.agentNote}</p>}
          </div>
        </div>
        {pick && open && (
          <div className="hc-proj-row">
            <Button size="small" disabled={pick.pick.trust.background === 'running'} onClick={() => startChoose(pick.pick)}>
              Choose {pick.pick.pro}
            </Button>
            <Button variant="secondary" size="small" leadingIcon="chat" onClick={() => messagePro(p, pick.pick.pro, pick.pick.trade, 'question')}>
              Ask a Question
            </Button>
          </div>
        )}
      </Card>
      <Card padding={pad} gap={2} aria-labelledby="hc-quote-fair">
        <ExplainedTitle k="quote-advice">
          <h2 id="hc-quote-fair" className="hc-large-bold">
            What’s a Fair Price
          </h2>
        </ExplainedTitle>
        <p className="hc-h3">
          {money(fairLow)}–{money(fairHigh)}
        </p>
        <p className="hc-medium">
          What this usually costs near you.{' '}
          {inQuotes.length > 0 &&
            (fair === inQuotes.length ? (inQuotes.length === 1 ? 'Your quote is in this range.' : `All ${inQuotes.length} of your quotes are in this range.`) : `${fair} of your ${plural(inQuotes.length, 'quote')} ${fair === 1 ? 'is' : 'are'} in this range. Ask the others what’s different.`)}
        </p>
      </Card>
      <Card padding={pad} gap={3} aria-labelledby="hc-quote-options">
        <h2 id="hc-quote-options" className="hc-large-bold">
          {advice.options.some((o) => o.label === 'Replace') ? 'Repair, Replace or Do It Yourself' : 'Hire a Pro or Do It Yourself'}
        </h2>
        <p className="hc-medium">{advice.why}</p>
        <ul className="hc-quote-options">
          {advice.options.map((o) => (
            <li key={o.label} className={o.label === advice.lean ? 'hc-quote-option hc-quote-option--lean' : 'hc-quote-option'}>
              <span className="hc-medium-semibold">{o.label}</span>
              {o.label === advice.lean && <StatusPill label="Agent leans this way" tone="info" />}
              <span className="hc-large-bold">{o.cost}</span>
              <span className="hc-small hc-muted">{o.note}</span>
            </li>
          ))}
        </ul>
      </Card>
      <div className="hc-quote-pair">
        <Card padding={pad} gap={3} aria-labelledby="hc-quote-ask">
          <h2 id="hc-quote-ask" className="hc-large-bold">
            Ask Before You Choose
          </h2>
          {list(advice.ask, 'help')}
        </Card>
        <Card padding={pad} gap={3} aria-labelledby="hc-quote-raise">
          <h2 id="hc-quote-raise" className="hc-large-bold">
            What Could Raise the Price
          </h2>
          {list(advice.raises, 'warning')}
        </Card>
      </div>
    </div>
  );

  /* ---- Messages ---- */
  const convos = convosForProject(p.ref, ref, fresh);
  const messagesTab = (
    <Card padding={pad} gap={3} aria-labelledby="hc-proj-convos">
      <h2 id="hc-proj-convos" className="hc-large-bold">
        Messages
      </h2>
      <p className="hc-small hc-muted">One conversation per vendor. {chosen ? `${chosen.pro}’s carries on in the project.` : 'The one you choose carries on in the project.'}</p>
      <ConversationsList convos={convos} empty={received.length ? 'No messages yet. Ask any vendor a question from Compare.' : 'When vendors quote, you can message each one here.'} />
    </Card>
  );

  /* ---- Confirmations ---- */
  const confirmationsTab = (
    <div className="hc-proj-stack">
      <Card padding={pad} gap={3} aria-labelledby="hc-quote-conf">
        <ExplainedTitle k="quote-confirmations">
          <h2 id="hc-quote-conf" className="hc-large-bold">
            What You’ve Confirmed
          </h2>
        </ExplainedTitle>
        {p.confirmations.length ? (
          <ol className="hc-proj-history">
            {p.confirmations.map((c) => (
              <li key={c.id}>
                <span className="hc-proj-history__icon hc-proj-history__icon--quote" aria-hidden>
                  <Icon name="check" size={16} />
                </span>
                <div>
                  <p className="hc-medium-semibold">{c.title}</p>
                  {c.detail && <p className="hc-small">{c.detail}</p>}
                  <p className="hc-small hc-muted">{c.date}</p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="hc-medium hc-muted">Nothing yet. Each thing you approve is listed here with its date: sharing your details, an estimate visit, and the vendor you choose.</p>
        )}
      </Card>
      <HistoryCard mobile={mobile} title="Activity" events={p.history.filter((h) => h.kind !== 'work' && h.kind !== 'money')} />
    </div>
  );

  const tabs: PageTab[] = [
    { id: 'request', label: 'Your Request', content: requestTab },
    { id: 'compare', label: 'Compare', count: comparable.length || undefined, content: compareTab },
    ...(self ? [] : [{ id: 'advice', label: 'Agent’s Advice', content: adviceTab }]),
    { id: 'messages', label: 'Messages', count: convos.length || undefined, content: messagesTab },
    { id: 'confirmations', label: 'Confirmations', count: p.confirmations.length || undefined, content: confirmationsTab },
  ];

  /* ---- Pop-ups ---- */
  const close = () => (setDialog(null), setPicked(null));
  const others = picked ? inQuotes.filter((q) => q.pro !== picked.pro).length : 0;
  const dialogEl = (() => {
    switch (dialog) {
      case 'edit':
        return (
          <EditProjectDialog
            id={p.id}
            quote
            fresh={fresh}
            start={{ title: p.title, category: p.category, priority: p.priority, needBy: p.needBy ?? '', budget: p.budget ?? '', room: '', description: p.description, homeTimes: (edit?.homeTimes !== undefined ? edit.homeTimes : getOwnerJob(p.id)?.homeTimes) ?? undefined, extras: edit?.extras ?? '' }}
            onDone={(m) => (close(), say(m))}
            onCancel={close}
          />
        );
      case 'choose':
        return (
          picked && (
            <FormDialog
              title={`Choose ${picked.pro}?`}
              description="This books the visit and starts your project."
              fields={[{ key: 'slot', label: 'Visit Time', field: { kind: 'select', options: estimates[picked.pro] ? [...new Set([estimates[picked.pro], ...slotsFor(picked)])] : slotsFor(picked) } }]}
              values={{ slot: slotsFor(picked)[0] }}
              submitLabel={`Choose and Hold ${money(picked.price!)}`}
              onSave={(v) => choose(picked, v.slot)}
              onCancel={close}
            >
              <div>
                <DetailRow label="Price" value={money(picked.price!)} />
                <DetailRow label="Included" value={picked.includes.join(', ')} />
                <DetailRow label="Not Included" value={picked.excludes.join(', ')} />
                <DetailRow label="Warranty" value={picked.warranty} />
              </div>
              <ul className="hc-proj-dialog-list">
                <li className="hc-medium">
                  <Icon name="credit-card" size={20} /> {picked.inNetwork ? `${money(picked.price!)} is held on your ${CARD}, not charged. It’s paid after you check the work and sign off.` : `${picked.deposit}.`}
                </li>
                {others > 0 && (
                  <li className="hc-medium">
                    <Icon name="chat" size={20} /> The other {others === 1 ? 'pro is' : `${others} pros are`} told you went with someone else.
                  </li>
                )}
                <li className="hc-medium">
                  <Icon name="tasks" size={20} /> Your photos, messages and this quote carry over to the project.
                </li>
              </ul>
            </FormDialog>
          )
        );
      case 'estimate':
        return (
          picked && (
            <FormDialog
              title="Ask for an estimate visit"
              description={`${picked.pro} comes to look and confirms the price. It doesn’t choose them: this stays a quote.`}
              fields={[{ key: 'slot', label: 'Visit Time', field: { kind: 'select', options: slotsFor(picked) } }]}
              values={{ slot: slotsFor(picked)[0] }}
              submitLabel="Ask for This Time"
              onSave={(v) => (set((s) => withLog({ ...s, estimates: { ...(s.estimates ?? {}), [picked.pro]: v.slot } }, `You approved an estimate visit with ${picked.pro}`, `${v.slot} · $45, set by the pro and paid at the visit`)), close(), say(`Asked ${picked.pro} for ${v.slot}.`))}
              onCancel={close}
            >
              <DetailRow label="Estimate Visit Fee" value="$45, set by the pro" />
            </FormDialog>
          )
        );
      case 'decline':
        return (
          <FormDialog
            title="Decline this request?"
            description="No pros are asked. You can reopen it later."
            fields={[{ key: 'why', label: 'Why', field: { kind: 'select', options: ['I’ll do it myself', 'Not needed anymore', 'Too expensive', 'Something else'] } }]}
            values={{ why: 'Not needed anymore' }}
            submitLabel="Decline"
            submitVariant="destructive"
            onSave={(v) => (set((s) => withLog({ ...s, declined: true, approved: false }, 'You declined the request', v.why)), close(), say('Declined.'))}
            onCancel={close}
          />
        );
      case 'cancel':
        return (
          <FormDialog
            title="Cancel this request?"
            description="The pros who were asked are told. Nothing is paid, and you can reopen it later."
            fields={[]}
            values={{}}
            submitLabel="Cancel Request"
            submitVariant="destructive"
            cancelLabel="Keep It"
            onSave={() => (set((s) => withLog({ ...s, cancelled: true }, 'You cancelled the request')), close(), say('Request cancelled.'))}
            onCancel={close}
          />
        );
      case 'invite':
        return (
          <FormDialog
            title="Add a pro you know"
            description="We’ll send them your request and ask for a quote. It shows next to the others."
            fields={[
              { key: 'name', label: 'Business name', field: { kind: 'text', placeholder: 'e.g. Desert Door & Glass' } },
              { key: 'phone', label: 'Phone or email', field: { kind: 'text' } },
            ]}
            values={{ name: '', phone: '' }}
            submitLabel="Ask for a Quote"
            onSave={(v) => (set((s) => withLog({ ...s, arrived: false, invited: [...(s.invited ?? []), { name: v.name, phone: v.phone }] }, `You shared your request with ${v.name}`)), close(), say(`Asked ${v.name} for a quote.`))}
            onCancel={close}
          />
        );
      default:
        return null;
    }
  })();

  const top = (
    <>
      {toastEl}
      {mobile ? steps : strip}
      {!mobile && steps}
      <NextCard next={next} mobile={mobile} hideSecond={mobile && next.second === bottomMain} />
      {mobile && strip}
      <PageTabs tabs={tabs} label="Quote sections" />
    </>
  );
  const popups = (
    <>
      <Fragment key={dialog ?? 'none'}>{dialogEl}</Fragment>
      <NotesPopup target={noteTarget} />
    </>
  );
  if (mobile)
    return (
      <MobileShell className="hc-proj-host" header={{ title: 'Quote', action: pencil || undefined }} bottom={bottomMain ? <BottomActions primaryLabel={bottomMain.label} onPrimary={bottomMain.onClick} /> : undefined}>
        <h1 className="hc-h3">{p.title}</h1>
        <div className="hc-proj-row">
          {pill}
          <span className="hc-small hc-muted">{ref}</span>
        </div>
        {top}
        {popups}
      </MobileShell>
    );
  return (
    <WebShell nav={origin.nav}>
      <div className="hc-proj-page">
        <ConsoleBreadcrumb parent={origin.parent} parentTo={origin.parentTo} trail={origin.trail} current={ref} />
        <div className="hc-proj-head">
          <h1 className="hc-h2">{p.title}</h1>
          {pencil}
          {pill}
        </div>
        {top}
      </div>
      {popups}
    </WebShell>
  );
}
