import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { openFor, sampleAnswers, toConfirm, useQuestionsChanged, vendorId } from '../../questions/store';
import { convosForProject, useMessagesChanged } from '../../messages/store';
import { ConversationsList } from '../../messages/ConversationsList';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUser } from '../../prototype/newUser';
import { getOwnerJob, updateOwnerJob } from '../../prototype/ownerJobs';
import { usePrototype } from '../../prototype/PrototypeContext';
import { ExplainedTitle } from '../../shells/Explainer';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { plural } from '../../format';
import { ActionsColumn, PhoneActions, type ActionRow, type Rail } from './_actions-rail';
import { PageTabs, type PageTab } from './_page-tabs';
import { StickyTitle } from './_sticky-title';
import { projectMoney as money, QUOTE_PHASES, setProjectState, type Project } from './_project-data';
import { saveProjectEdit, useProjectEdits } from './_project-edits';
import {
  agentPick,
  HistoryCard,
  messagePro,
  NextCard,
  recordOrigin,
  Steps,
  Strip,
  switchTo,
  withEdit,
  type Next,
} from './_project-parts';
import { adviceFor } from './_quote-advice';
import { NotesPopup, RecordNotes } from './_record-notes';
import { proPath } from './_find-pro-views';
import { RecordSteps } from './_record-steps';
import { isQuiet } from './_quiet';
import { QuietList } from './_quiet-ui';
import { quietQuote, useQuoteRows } from './_quotes';
import { CostCard, PickCard } from './_agent-advice';
import { FeedbackLine } from './_agent-feedback';
import { JobCard, TakesFlyout } from './_agent-take';
import { CompareQuotes } from './_compare-quotes';
import { ProFlyout, QuoteFlyout } from './_pro-flyout';
import { useQuoteDesk } from './_quote-desk';
import { AskCard } from './_quote-questions';
import { inOrder, VendorsCard } from './_quote-vendors';
import { shortDay } from './_request-changes';
import { RequestDetails } from './_request-details';
import { useTasks } from './_tasks';
import './C79-portfolio-dashboard.css';

/*
 * Review change (quotes and projects are separate): a quote request's own page (C18 ?job=<id> while no vendor is chosen;
 * ?view=quote after, read-only). It's about deciding: Details (everything on the request, and who was asked:
 * _request-details.tsx, _quote-vendors.tsx), Compare (a card per quote, then side by side: _compare-quotes.tsx), Agent's Advice (its pick and why, what it
 * should cost and your options: _agent-advice.tsx; what to ask, what could raise the price), Messages (one conversation per vendor) and Confirmations (what you approved, and when).
 * Choosing a vendor asks once, with the price, what's included, the visit and the card hold; that makes the project
 * (PR-####, _project-page.tsx), which takes it from there: the visit, the work, the checks and the payment.
 */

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
  /** A pro's profile, or a quote in full, over the page */
  const [fly, setFly] = useState<{ kind: 'pro' | 'quote' | 'takes'; /** On My Take, the one to show first ('' for the top) */ name: string; order?: string[]; /** Opened from My Take: Back goes there */ back?: boolean } | null>(() => {
    // Back from a pro's full profile (?see=), or its Review Quote (&open=quote)
    const name = params.get('see');
    return name ? { kind: params.get('open') === 'quote' ? 'quote' : 'pro', name } : null;
  });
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

  // Its actions and their pop-ups, shared with the quote's flyout on the Quotes list (_quote-desk.tsx)
  const { say, toast, setDialog, dialogEl, actions: quoteActions, approve, reopen, getMore, nudge, seen } = useQuoteDesk(p, edit, { onBooked: () => navigate(switchTo(params, 'project', { booked: '1' })), onMessage: closeFly });
  const { onChoose: startChoose, onDecline: declineQuote, onUndo: undoDecline, onFeedback: tellAgent } = quoteActions;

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
  useDemoActions([
    ...(Object.values(p.mine.quiet ?? {}).some((q) => q.until) ? [{ label: 'Snooze Ends', onClick: () => (set((s) => ({ ...s, quiet: Object.fromEntries(Object.entries(s.quiet ?? {}).filter(([, q]) => !q.until)) })), say('The snooze is over. It needs you again.')) }] : []),
    ...(open && toAnswer.length ? [{ label: 'Vendors Answer', onClick: () => say(`${plural(sampleAnswers(ref, toAnswer), 'vendor')} answered your questions.`) }] : []),
    ...(open && waiting.length ? [{ label: 'Quotes Arrive', onClick: () => (sampleAnswers(ref, waiting.map((q) => vendorId(q.pro))), set((s) => ({ ...s, came: [...(s.came ?? []), ...waiting.map((q) => q.pro)] })), say(`${plural(waiting.length, 'more quote')} came in.`)) }] : []),
    ...(open && joining.length ? [{ label: 'Recommended Pro Joins', onClick: () => (set((s) => ({ ...s, recommended: s.recommended?.map((r) => ({ ...r, joined: true })) })), say(joining.length > 1 ? `${joining.length} pros joined HouseCue and have your request.` : `${joining[0].name} joined HouseCue and has your request.`)) }] : []),
  ]);

  /* ---- What you can do ---- */
  // The form it was made with, filled in (_request-quotes.tsx)
  const editRequest = () => setDialog('edit');
  const setAgent = (agent: boolean) => (job ? updateOwnerJob(p.id, { agent }) : saveProjectEdit(p.id, { ...edit, request: { ...edit?.request, agent } }));
  const quoteRows = useQuoteRows().filter((r) => !r.href);
  // What it asks of you, and what of that you haven't snoozed or ignored
  const listed = quoteRows.find((r) => r.id === p.id);
  const asks = listed?.asks ?? [];
  const asking = asks.filter((a) => !isQuiet(a.now));
  /** They run out soon: said with the next step, as on the list */
  const expiring = asking.some((a) => a.kind === 'expires') && listed?.expires ? ` The price${inQuotes.length > 1 ? 's' : ''} may change after ${listed.expires}.` : '';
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
        main: { label: 'Reopen Request', onClick: reopen },
      };
    if (p.phase === 0)
      return {
        icon: 'checklist',
        tone: 'action',
        title: 'Approve it so your agent can get quotes',
        body: <>Your agent will ask 3 trusted pros near you. {p.budget ? `${p.budget}. ` : ''}Nothing is booked or paid until you choose.</>,
        main: { label: 'Approve and Get Quotes', onClick: approve },
        second: { label: 'Decline', icon: 'close', onClick: () => setDialog('decline') },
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
          Your agent recommends <strong>{pick.pick.pro}</strong> at {money(pick.pick.price!)}: {pick.why[0]}.{expiring}{waiting.length > 0 && ` Still waiting on ${waiting.length}${p.quotesDue ? `, due ${p.quotesDue}` : ''}.`}
        </>
      ) : (
        <>Compare them side by side and choose one.{expiring}{waiting.length > 0 && ` Still waiting on ${waiting.length}${p.quotesDue ? `, due ${p.quotesDue}` : ''}.`}</>
      ),
      main: { label: 'Compare Quotes', tab: 'compare', onClick: () => goTab('compare') },
      second: pick && pick.pick.trust.background !== 'running' ? { label: `Choose ${pick.pick.pro}`, icon: 'check', onClick: () => startChoose(pick.pick) } : undefined,
    };
  })();
  // Comparing them already: choosing is the next step
  const tab = params.get('tab') ?? 'request';
  const main = next.main?.tab === tab ? next.second : next.main;

  /* ---- Top ---- */
  // The same word as on the Quotes list
  const status = chosen ? { label: 'Vendor Chosen', tone: 'success' as const } : listed ? { label: listed.status, tone: listed.tone } : { label: p.status, tone: p.tone };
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
        ...(next.second?.icon && next.second !== main ? [next.second as ActionRow] : []),
        ...(asked ? [{ label: 'Recommend a Pro', icon: 'megaphone' as IconName, onClick: () => setDialog('recommend') }] : []),
        // Who handles it can change while it's open
        ...(asked ? [{ label: self ? 'Let My Agent Handle It' : 'Handle It Myself', icon: (self ? 'agent' : 'account') as IconName, onClick: () => (setAgent(self), say(self ? 'Your agent has it from here: it answers vendors, follows up and compares the quotes.' : 'It’s yours now. You answer the vendors and follow up; your agent stays out.')) }] : []),
        ...(asked && !self ? [{ label: 'See the Agent’s Advice', icon: 'agent' as IconName, tab: 'advice', onClick: () => goTab('advice') }] : []),
        ...(!p.mine.photo ? [{ label: 'Add a Photo', icon: 'document' as IconName, onClick: () => (set((s) => ({ ...s, photo: true })), say('Photo added. The pros you asked can see it.')) }] : []),
        ...(asked ? [{ label: 'Cancel Request', icon: 'delete' as IconName, onClick: () => setDialog('cancel'), danger: true }] : []),
      ]
    : [];
  const advice = adviceFor(p.title, p.description);
  // Many vendors while it's open, so it's a question to them all; then the one you chose. Compare needs the width
  const message = chosen ? { label: 'Message the Pro', icon: 'chat' as IconName, onClick: () => messagePro(p, chosen.pro, chosen.trade) } : open && asked && p.quotes.length ? { label: 'Ask All Vendors', icon: 'chat' as IconName, onClick: () => setDialog('ask') } : undefined;
  const rail: Rail = { main, message, rows: actionRows, tab, slim: tab === 'compare' };
  const requestTab = (
    <div className="hc-proj-stack">
      {requestCard}
      {/* What the work involves, in your agent's words; not when you handle it yourself */}
      {!self && <JobCard p={p} padding={mobile ? 'medium' : 'large'} advice={advice} onFeedback={tellAgent} />}
      {vendorsCard}
      <AskCard p={p} open={open} padding={mobile ? 'medium' : 'large'} onSay={say} onCompare={seeAnswers} />
      <RecordNotes target={noteTarget} explainer="record-notes" className="" />
    </div>
  );

  /* ---- Quotes (the cards, then Compare) ---- */
  const compareTab = <CompareQuotes p={p} mobile={mobile} asked={asked} pickName={open || chosen ? pick?.pick.pro : undefined} estimates={estimates} actions={quoteActions} onProfile={(name) => setFly({ kind: 'pro', name })} onReview={(name, order) => setFly({ kind: 'quote', name, order })} onMore={getMore} onNudgeAll={nudge} onTakes={pick ? () => setFly({ kind: 'takes', name: '' }) : undefined} />;

  /* ---- Agent's Advice ---- */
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
      <PickCard p={p} padding={pad} open={open} chosen={chosen?.pro} actions={quoteActions} onTakes={() => setFly({ kind: 'takes', name: '' })} onChange={editRequest} />
      <div className="hc-quote-pair hc-quote-pair--cost">
        <CostCard p={p} padding={pad} advice={advice} />
        <Card padding={pad} gap={3} aria-labelledby="hc-quote-raise">
          <h2 id="hc-quote-raise" className="hc-large-bold">
            What Could Raise the Price
          </h2>
          {list(advice.raises, 'warning')}
          <FeedbackLine p={p} on="raise" onFeedback={tellAgent} />
        </Card>
      </div>
      <AskCard p={p} open={open} padding={pad} onSay={say} onCompare={seeAnswers} />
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

  const top = (
    <>
      {toastEl}
      {mobile ? steps : strip}
      {!mobile && steps}
      {/* Review change (Snooze and Ignore): a step waiting on you can be snoozed, and its × ignores it on the list too */}
      <QuietList key={p.id} items={asks.map((a) => ({ id: a.id, text: a.text, leave: a.leave, now: a.now, set: (q) => quietQuote(p.id, [a], q) }))} />
      {p.mine.nextClosed !== next.title && !(asks.length && !asking.length) && (
        <NextCard key={next.title} next={next} mobile={mobile} hideSecond={mobile && next.second === main} quiet={asking.length ? (q) => quietQuote(p.id, asking, q) : undefined} onClose={() => set((s) => ({ ...s, nextClosed: next.title }))} />
      )}
      {mobile && strip}
      <PageTabs tabs={tabs} label="Quote sections" side={(panel) => <ActionsColumn rail={rail}>{panel}</ActionsColumn>} />
    </>
  );
  // The Quotes list's order; a draft isn't a page. Not when it was opened from a task: that's one quote, not the list
  const switcher = params.get('from') !== 'plan' && (
    <RecordSteps
      noun="quote"
      current={p.id}
      // Open ones or closed ones, whichever this is, as the list shows them
      records={quoteRows.filter((r) => !listed || r.open === listed.open).map((r) => ({ id: r.id, name: `${r.title}, ${r.ref}` }))}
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
      {fly?.kind === 'pro' && <ProFlyout p={p} names={flyNames} name={fly.name} actions={quoteActions} onName={(name) => setFly({ ...fly, name })} onReview={(name) => setFly({ ...fly, kind: 'quote', name })} onFull={fullProfile} onNudge={nudge} onClose={closeFly} />}
      {fly?.kind === 'takes' && <TakesFlyout p={p} open={open} onDecline={declineQuote} onUndo={undoDecline} onFeedback={tellAgent} at={fly.name} onReview={(name, order) => setFly({ kind: 'quote', name, order, back: true })} onClose={closeFly} />}
      {fly?.kind === 'quote' && (
        <QuoteFlyout
          p={p}
          names={fly.order ?? received.map((q) => q.pro)}
          name={fly.name}
          pickName={pick?.pick.pro}
          estimate={estimates[fly.name]}
          actions={quoteActions}
          onName={(name) => setFly({ ...fly, name })}
          onProfile={(name) => setFly({ ...fly, kind: 'pro', name })}
          back={fly.back ? { to: 'My Take', onClick: () => setFly({ kind: 'takes', name: fly.name }) } : undefined}
          onSeen={seen}
          onClose={closeFly}
        />
      )}
      {dialogEl}
      <NotesPopup target={noteTarget} />
    </>
  );
  if (mobile)
    return (
      <MobileShell className="hc-proj-host" header={{ title: 'Quote', action: pencil || undefined }} bottom={<PhoneActions rail={rail} />}>
        <StickyTitle>
          <h1 className="hc-h3">{p.title}</h1>
        </StickyTitle>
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
        <StickyTitle className="hc-proj-head">
          <h1 className="hc-h2">{p.title}</h1>
          {pencil}
          {pill}
          {switcher}
        </StickyTitle>
        {top}
      </div>
      {popups}
    </WebShell>
  );
}
