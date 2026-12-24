import { Fragment, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { nudgeForAnswers, openFor, sampleAnswers, toConfirm, useQuestionsChanged, vendorId, type Question } from '../../questions/store';
import { choosePro, convosForProject, ensureQuoteConvo, useMessagesChanged } from '../../messages/store';
import { ConversationsList } from '../../messages/ConversationsList';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUser } from '../../prototype/newUser';
import { getOwnerJob, updateOwnerJob } from '../../prototype/ownerJobs';
import { usePrototype } from '../../prototype/PrototypeContext';
import { FormDialog } from '../../shells/EditDialog';
import { ExplainedTitle } from '../../shells/Explainer';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { plural } from '../../format';
import { PageTabs, type PageTab } from './_page-tabs';
import { projectMoney as money, QUOTE_PHASES, setProjectState, type Project, type ProjectQuote } from './_project-data';
import { saveProjectEdit, useProjectEdits } from './_project-edits';
import {
  ActionsCard,
  agentPick,
  HistoryCard,
  messagePro,
  NextCard,
  partyFor,
  recordOrigin,
  slotsFor,
  Steps,
  Strip,
  switchTo,
  withEdit,
  type ActionRow,
  type Next,
} from './_project-parts';
import { withLog } from './_project-state';
import { adviceFor } from './_quote-advice';
import { NotesPopup, RecordNotes } from './_record-notes';
import { proPath } from './_find-pro-views';
import { RecordSteps } from './_record-steps';
import { useQuoteRows } from './_quotes';
import { CompareQuotes } from './_compare-quotes';
import { MoreQuotesDialog, RecommendProDialog } from './_more-quotes';
import { ProFlyout, QuoteFlyout, type QuoteActions } from './_pro-flyout';
import { AddAnswerDialog, answerSoon, AskCard, AskDialog, ChooseNotes } from './_quote-questions';
import { inOrder, VendorsCard } from './_quote-vendors';
import { DeadlineDialog, nudgeVendors, shortDay } from './_request-changes';
import { RequestDetails } from './_request-details';
import { RequestQuotesDialog } from './_request-quotes';
import { useTasks } from './_tasks';
import { FeedbackDialog, undoDeclined } from './_vendor-feedback';
import { factorsOf, inTheRunning, placeOn } from '../../standing/rank';
import { PRO_NAME, recordView, sentQuote } from '../../standing/store';
import './C79-portfolio-dashboard.css';

/*
 * Review change (quotes and projects are separate): a quote request's own page (C18 ?job=<id> while no vendor is chosen;
 * ?view=quote after, read-only). It's about deciding: Details (everything on the request, and who was asked:
 * _request-details.tsx, _quote-vendors.tsx), Compare (a card per quote, then side by side: _compare-quotes.tsx), Agent's Advice (its pick, what's fair, what to ask, what could raise the
 * price, repair or replace), Messages (one conversation per vendor) and Confirmations (what you approved, and when).
 * Choosing a vendor asks once, with the price, what's included, the visit and the card hold; that makes the project
 * (PR-####, _project-page.tsx), which takes it from there: the visit, the work, the checks and the payment.
 */

const CARD = 'Visa ending 4242';
type Dialog = null | 'edit' | 'deadline' | 'decline' | 'choose' | 'estimate' | 'more' | 'recommend' | 'cancel' | 'ask' | 'ask-agent' | 'ask-one' | 'answer' | 'feedback';

export function QuotePage({ project: raw }: { project: Project }) {
  const mobile = usePrototype().device === 'mobile';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const taskTitle = useTasks().all.find((t) => t.id === params.get('task'))?.title;
  const origin = recordOrigin(params, taskTitle, true);
  const fresh = useNewUser() === 'homeowner';
  useMessagesChanged();
  useQuestionsChanged();
  const edit = useProjectEdits()[raw.id];
  const p = withEdit(raw, edit);
  const ref = p.quoteRef!;
  const set = (change: Parameters<typeof setProjectState>[1]) => setProjectState(p.id, change);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [picked, setPicked] = useState<ProjectQuote | null>(null);
  /** The one whose answer you're adding */
  const [question, setQuestion] = useState<Question | null>(null);
  /** A pro's profile, or a quote in full, over the page */
  const [fly, setFly] = useState<{ kind: 'pro' | 'quote'; name: string; order?: string[] } | null>(() => {
    // Back from a pro's full profile (?see=), or its Review Quote (&open=quote)
    const name = params.get('see');
    return name ? { kind: params.get('open') === 'quote' ? 'quote' : 'pro', name } : null;
  });
  const [toast, say] = useState('');
  const closeFly = () => {
    setFly(null);
    if (params.has('see'))
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        (next.delete('see'), next.delete('open'));
        return next;
      }, { replace: true });
  };
  const fullProfile = (name: string) => {
    const next = new URLSearchParams(params);
    (next.delete('see'), next.delete('open'), next.delete('pro'));
    navigate(proPath(name, `&${next}`));
  };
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
  /** Side by side, or on the quote when there's only one */
  const seeAnswers = () => (inQuotes.length === 1 ? setFly({ kind: 'quote', name: inQuotes[0].pro }) : goTab('compare'));
  const openProject = () => navigate(switchTo(params, 'project'));

  const joining = (p.mine.recommended ?? []).filter((r) => !r.joined);
  // Prototype: the sample vendors answer what they've been asked, those still to quote along with their price
  const toAnswer = inQuotes.map((q) => vendorId(q.pro)).filter((v) => openFor(ref, v).length || toConfirm(ref, v).length);
  // Prototype: what went out with the request comes back answered with each quote
  // (not the sample pro's own quote, sent from their side: they answer for themselves)
  const cameIn = inQuotes.filter((q) => q.pro !== PRO_NAME || !sentQuote(p.id)).map((q) => vendorId(q.pro)).filter((v) => openFor(ref, v).some((x) => x.first));
  useEffect(() => {
    if (open && cameIn.length) sampleAnswers(ref, cameIn);
  }, [ref, open, cameIn.join()]);
  useDemoActions([
    ...(open && toAnswer.length ? [{ label: 'Vendors Answer', onClick: () => say(`${plural(sampleAnswers(ref, toAnswer), 'vendor')} answered your questions.`) }] : []),
    ...(open && waiting.length ? [{ label: 'Quotes Arrive', onClick: () => (sampleAnswers(ref, waiting.map((q) => vendorId(q.pro))), set((s) => ({ ...s, came: [...(s.came ?? []), ...waiting.map((q) => q.pro)] })), say(`${plural(waiting.length, 'more quote')} came in.`)) }] : []),
    ...(open && joining.length ? [{ label: 'Recommended Pro Joins', onClick: () => (set((s) => ({ ...s, recommended: s.recommended?.map((r) => ({ ...r, joined: true })) })), say(joining.length > 1 ? `${joining.length} pros joined HouseCue and have your request.` : `${joining[0].name} joined HouseCue and has your request.`)) }] : []),
  ]);

  /* ---- What you can do ---- */
  // The form it was made with, filled in (_request-quotes.tsx)
  const editRequest = () => setDialog('edit');
  const setAgent = (agent: boolean) => (job ? updateOwnerJob(p.id, { agent }) : saveProjectEdit(p.id, { ...edit, request: { ...edit?.request, agent } }));
  const startChoose = (q: ProjectQuote) => (setPicked(q), setDialog('choose'));
  const getMore = () => setDialog('more');
  const nudge = (names: string[]) => say(nudgeVendors(p, names));
  const declineQuote = (q: ProjectQuote) => (setPicked(q), setDialog('feedback'));
  const undoDecline = (q: ProjectQuote) => say(undoDeclined(p, q));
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
    // The others hear what decided it, by what you said matters most; never who or how much
    const running = inTheRunning(p.quotes);
    const reasons = Object.fromEntries(
      running
        .filter((x) => x.pro !== q.pro)
        .map((x) => {
          const beat = factorsOf(p.priorities).find((f) => (placeOn(f, q, running)?.at ?? 0) < (placeOn(f, x, running)?.at ?? 0));
          return [vendorId(x.pro), beat ? `We went with a pro who did better on ${beat.toLowerCase()}.` : 'It was close. We went with another pro this time.'];
        }),
    );
    choosePro(ref, party, reasons, p.ref);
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
        body: waiting.length ? <>Quotes usually come in within a day. We’ll tell you when they do.</> : <>Ask more pros, or recommend one you know.</>,
        main: { label: 'Get More Quotes', onClick: getMore },
        second: { label: 'Recommend a Pro', onClick: () => setDialog('recommend') },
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
        ['quote', 'Quotes', asked ? `${received.length} of ${Math.max(p.quotes.length, p.quotesAsked)} in` : 'Not asked yet', waiting.length && open && asked ? `Waiting on ${waiting.length}${p.quotesDue ? `, due ${p.quotesDue}` : ''}` : undefined],
        ['dollar-sign', chosen ? 'Price' : 'Prices', chosen ? money(chosen.price ?? 0) : inQuotes.length ? (lowest === highest ? money(lowest) : `${money(lowest)}–${money(highest)}`) : '—', p.budget ? `Budget: ${p.budget.charAt(0).toLowerCase()}${p.budget.slice(1)}` : undefined],
        chosen ? ['account', 'Vendor', chosen.pro, [chosen.rating && `★ ${chosen.rating}`, chosen.trade].filter(Boolean).join(' · ')] : self ? ['account', 'Handled By', 'You', 'You answer and follow up'] : ['agent', 'Agent’s Pick', pick?.pick.pro ?? 'When quotes are in', pick ? money(pick.pick.price!) : undefined],
        ['flag', 'Deadline', p.needBy ? shortDay(p.needBy) : 'Not set', p.priority === 'High' ? 'High priority' : undefined, open ? { label: p.needBy ? 'Change the deadline' : 'Add a deadline', onClick: () => setDialog('deadline') } : undefined],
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

  /* ---- Details ---- */
  const requestCard = <RequestDetails p={p} edit={edit} mobile={mobile} onEdit={open ? editRequest : undefined} />;
  const vendorsCard = <VendorsCard p={p} mobile={mobile} open={open} asked={asked} estimates={estimates} onOpen={(name) => setFly({ kind: 'pro', name })} onReview={(name) => setFly({ kind: 'quote', name })} onNudge={nudge} onMore={getMore} onRecommend={() => setDialog('recommend')} />;
  const noteTarget = { kind: 'project' as const, id: p.id, name: p.title };
  const actionRows: ActionRow[] = open
    ? [
        ...(asked ? [{ label: 'Get More Quotes', icon: 'plus' as IconName, onClick: getMore }] : []),
        ...(asked ? [{ label: 'Ask All Vendors a Question', icon: 'help' as IconName, onClick: () => setDialog('ask') }] : []),
        ...(asked ? [{ label: 'Recommend a Pro', icon: 'megaphone' as IconName, onClick: () => setDialog('recommend') }] : []),
        // Who handles it can change while it's open
        ...(asked ? [{ label: self ? 'Let My Agent Handle It' : 'Handle It Myself', icon: (self ? 'agent' : 'account') as IconName, onClick: () => (setAgent(self), say(self ? 'Your agent has it from here: it answers vendors, follows up and compares the quotes.' : 'It’s yours now. You answer the vendors and follow up; your agent stays out.')) }] : []),
        ...(asked && !self ? [{ label: 'See the Agent’s Advice', icon: 'agent' as IconName, onClick: () => goTab('advice') }] : []),
        ...(!p.mine.photo ? [{ label: 'Add a Photo', icon: 'plus' as IconName, onClick: () => (set((s) => ({ ...s, photo: true })), say('Photo added. The pros you asked can see it.')) }] : []),
        ...(asked ? [{ label: 'Cancel Request', icon: 'delete' as IconName, onClick: () => setDialog('cancel'), danger: true }] : []),
      ]
    : [];
  const requestStack = (
    <div className="hc-proj-stack">
      {requestCard}
      {vendorsCard}
      <AskCard p={p} open={open} padding={mobile ? 'medium' : 'large'} onSay={say} onCompare={seeAnswers} />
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

  /* ---- Quotes (the cards, then Compare) ---- */
  const quoteActions: QuoteActions = {
    open,
    onChoose: startChoose,
    // Who comes up with the questions first; then the conversation docks on the page, and the flyout makes way for it
    onAsk: (q) => (open && q.status === 'in' ? (setPicked(q), setDialog('ask-one')) : (closeFly(), messagePro(p, q.pro, q.trade, 'question'))),
    onDecline: declineQuote,
    onUndo: undoDecline,
    onEstimate: (q) => (setPicked(q), setDialog('estimate')),
    onAskAll: (agent) => setDialog(agent ? 'ask-agent' : 'ask'),
    onAnswer: (q, x) => (setPicked(q), setQuestion(x), setDialog('answer')),
    onNudgeAnswers: (q) => (nudgeForAnswers(ref, p.title, partyFor(q.pro, q.trade)), say(`Nudged ${q.pro} for answers.`)),
  };
  const compareTab = <CompareQuotes p={p} mobile={mobile} asked={asked} pickName={open || chosen ? pick?.pick.pro : undefined} estimates={estimates} actions={quoteActions} onProfile={(name) => setFly({ kind: 'pro', name })} onReview={(name, order) => setFly({ kind: 'quote', name, order })} onMore={getMore} onNudgeAll={nudge} />;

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
            <Button variant="secondary" size="small" leadingIcon="chat" onClick={() => (setPicked(pick.pick), setDialog('ask-one'))}>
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
        <AskCard p={p} open={open} padding={pad} onSay={say} onCompare={seeAnswers} />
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
      <ConversationsList convos={convos} empty={received.length ? 'No messages yet. Ask any vendor a question from Quotes.' : 'When vendors quote, you can message each one here.'} />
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
    { id: 'request', label: 'Details', content: requestTab },
    { id: 'compare', label: 'Quotes', count: received.length || undefined, content: compareTab },
    ...(self ? [] : [{ id: 'advice', label: 'Agent’s Advice', content: adviceTab }]),
    { id: 'messages', label: 'Messages', count: convos.length || undefined, content: messagesTab },
    { id: 'confirmations', label: 'Confirmations', count: p.confirmations.length || undefined, content: confirmationsTab },
  ];

  /* ---- Pop-ups ---- */
  const close = () => (setDialog(null), setPicked(null), setQuestion(null));
  const others = picked ? inQuotes.filter((q) => q.pro !== picked.pro).length : 0;
  const dialogEl = (() => {
    switch (dialog) {
      case 'edit':
        return (
          <RequestQuotesDialog project={p} onSaved={(m) => (close(), say(m))} onClose={close} />
        );
      case 'deadline':
        return <DeadlineDialog p={p} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'ask':
      case 'ask-agent':
        return <AskDialog p={p} start={dialog === 'ask-agent' ? 'agent' : undefined} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'ask-one':
        return picked && <AskDialog p={p} q={picked} onDone={(m) => (close(), closeFly(), say(m), messagePro(p, picked.pro, picked.trade, 'question'), answerSoon(ref, vendorId(picked.pro)))} onCancel={close} />;
      case 'answer':
        return picked && question && <AddAnswerDialog p={p} q={picked} question={question} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'feedback':
        return picked && <FeedbackDialog p={p} q={picked} onDone={(m) => (close(), say(m))} onCancel={close} />;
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
                <ChooseNotes p={p} q={picked} />
                <li className="hc-medium">
                  <Icon name="credit-card" size={20} /> {picked.inNetwork ? `${money(picked.price!)} is held on your ${CARD}, not charged. It’s paid after you check the work and sign off.` : `${picked.deposit}.`}
                </li>
                {others > 0 && (
                  <li className="hc-medium">
                    <Icon name="chat" size={20} /> The other {others === 1 ? 'pro is' : `${others} pros are`} told you went with someone else, and what decided it. Not who, or their price.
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
      case 'more':
        return <MoreQuotesDialog p={p} edit={edit} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'recommend':
        return <RecommendProDialog p={p} edit={edit} onDone={(m) => (close(), say(m))} onCancel={close} />;
      default:
        return null;
    }
  })();

  const top = (
    <>
      {toastEl}
      {mobile ? steps : strip}
      {!mobile && steps}
      {p.mine.nextClosed !== next.title && <NextCard next={next} mobile={mobile} hideSecond={mobile && next.second === bottomMain} onClose={() => set((s) => ({ ...s, nextClosed: next.title }))} />}
      {mobile && strip}
      <PageTabs tabs={tabs} label="Quote sections" />
    </>
  );
  // The Quotes list's order; a draft isn't a page. Not when it was opened from a task: that's one quote, not the list
  const quoteRows = useQuoteRows().filter((r) => !r.href);
  const switcher = params.get('from') !== 'plan' && (
    <RecordSteps
      noun="quote"
      current={p.id}
      records={quoteRows.map((r) => ({ id: r.id, name: `${r.title}, ${r.ref}` }))}
      onGo={(id) => {
        const search = new URLSearchParams(params);
        (search.set('job', id), search.set('via', 'quotes'), search.set('view', 'quote'));
        (search.delete('see'), search.delete('open'));
        navigate({ search: search.toString() }, { replace: true });
        window.scrollTo(0, 0);
      }}
    />
  );
  const flyNames = [...inOrder(p.quotes).map((q) => q.pro), ...joining.map((r) => r.name)];
  const popups = (
    <>
      {fly?.kind === 'pro' && <ProFlyout p={p} names={flyNames} name={fly.name} actions={quoteActions} onName={(name) => setFly({ kind: 'pro', name })} onReview={(name) => setFly({ kind: 'quote', name })} onFull={fullProfile} onNudge={nudge} onClose={closeFly} />}
      {fly?.kind === 'quote' && (
        <QuoteFlyout
          p={p}
          names={fly.order ?? received.map((q) => q.pro)}
          name={fly.name}
          pickName={pick?.pick.pro}
          estimate={estimates[fly.name]}
          actions={quoteActions}
          onName={(name) => setFly({ ...fly, name })}
          onProfile={(name) => setFly({ kind: 'pro', name })}
          onSeen={(name) => {
            recordView(ref, vendorId(name));
            if (!p.mine.reviewed?.includes(name)) set((s) => (s.reviewed?.includes(name) ? s : { ...s, reviewed: [...(s.reviewed ?? []), name] }));
          }}
          onClose={closeFly}
        />
      )}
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
          {switcher}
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
          {switcher}
        </div>
        {top}
      </div>
      {popups}
    </WebShell>
  );
}
