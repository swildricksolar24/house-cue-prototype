import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ExplainedTitle } from '../../shells/Explainer';
import { usePropertyAddress } from '../../prototype/homeNickname';
import { homeTab, itemPath, usePropertyCrumbs } from './_home-links';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { ActionCard } from '../../../components/ActionCard/ActionCard';
import { AgentCard } from '../../../components/AgentCard/AgentCard';
import { Button } from '../../../components/Button/Button';
import { PushCard } from '../../../components/PushCard/PushCard';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { TabBar } from '../../../components/TabBar/TabBar';
import { UserBubble } from '../../../components/UserBubble/UserBubble';
import { agent, currentHome, homeItems, landlord as landlordPerson, money, systems } from '../../data/sample';
import { useFlow } from '../../prototype/flow';
import { getNewHome, isNewUser, NEW_PEOPLE, newHomeowner } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { DialogClose, focusOnMount } from '../../shells/DialogClose';
import { MobileShell } from '../../shells/MobileShell';
import { homeownerPaths, landlordPaths, NOT_BUILT, navDisabled, tenantPaths } from '../../shells/navPaths';
import { getActiveUser } from '../../prototype/journeys';
import { getCompanyName } from '../../prototype/portfolio';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { tenantAnswer, tenantIntro } from './_tenant-agent';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { answerFor, freshAnswerFor, savedItemAnswer, type AgentAnswer } from './_agent-answer';
import { findItem, homeItemsFor, loadAddedItems } from './_items';
import { useCurrentHome } from '../../prototype/HomeContext';
import { Card } from '../../../components/Card/Card';
import './C09-ai-agent-chat.css';

/**
 * Extra Figma state frames (B2, section 21:403), reachable with ?state=…:
 * - over-cap          "C09 / … / Over-cap approval" (242:6437 / 242:6685) — approval sheet over the chat
 * - vendor-cancelled  "C09 / … / Vendor cancelled — ask first" (242:6951 / 242:7199)
 * - tenant-report     "C09 / … / Tenant-report approval card" (269:7889 / 269:8178) — landlord role
 * - rental-emergency  "C09 / … / Rental emergency booked after 15 min" (271:7960 / 271:8247) — landlord role
 */
type C09State = 'default' | 'over-cap' | 'vendor-cancelled' | 'tenant-report' | 'rental-emergency';
const C09_STATES: C09State[] = ['over-cap', 'vendor-cancelled', 'tenant-report', 'rental-emergency'];

/** A chat message. Review change: an agent answer can carry an "Ask 5 pros" quotes card (answerFor in _agent-answer.ts) */
type Message = { id: number; from: 'user' | 'agent'; text: string; quote?: AgentAnswer['quote']; rejected?: boolean; report?: string; emergency?: boolean };

/** Lowercase the first letter for use mid-sentence, but keep acronyms (AC / heat pump, HVAC) */
const lc = (t: string) => (/^[A-Z]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

const ac = systems.find((s) => s.id === 'ac') ?? systems[0];

const SHEETS: Record<'over-cap' | 'vendor-cancelled', { title: string; body: string; primary: string; reply: string }> = {
  'over-cap': {
    title: `Approve $412? It’s over your ${money(agent.spendCap)} cap`,
    body: 'Total out-of-pocket for AC repair: $374 project + $38 trip fee. Auto-book is on, but anything over your cap needs your OK.',
    primary: 'Approve $412 and book',
    reply: 'Done. I booked it for $412 and added it to your projects.',
  },
  'vendor-cancelled': {
    title: 'Zephyrline HVAC cancelled Thu 8–10 AM',
    body: 'You asked to be asked first. Book the next-ranked quote: Mesa Comfort Co., $235, Fri 8–10 AM? It’s within your spend rules.',
    primary: 'Book Mesa Comfort Co.',
    reply: 'Booked Mesa Comfort Co. for Fri 8–10 AM. I’ll remind you the day before.',
  },
};

/** C09 AI agent chat — Figma mobile 216:18549, web 216:19664 (J1 Request quotes step 1) */
export default function AiAgentChat(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const flow = useFlow();
  const navigateTo = useNavigate();
  const propName = usePropertyAddress();
  const crumbs = usePropertyCrumbs();
  const state: C09State = C09_STATES.includes(screenState as C09State) ? (screenState as C09State) : 'default';
  const landlordState = state === 'tenant-report' || state === 'rental-emergency';
  // Review change: a landlord who opens the agent from their app (Ask your agent on Portfolio or Jobs) gets the landlord
  // view, their own nav and answers about their rentals; they used to land in the homeowner app (its Dashboard, Agent,
  // Jobs, Plan and Account tabs, all the demo homeowner's), answered about 2218 W Palm Ln
  const landlord = landlordState || getActiveUser() === 'landlord';
  const landlordName = isNewUser('landlord') ? NEW_PEOPLE.landlord.firstName : landlordPerson.firstName;
  // Review change: on the tenant journey the agent works for the tenant (status only, nothing booked or paid)
  const tenantUser = !landlord && getActiveUser() === 'tenant';
  const { persona } = useTenantInvite();

  // Review change: Ask the agent on an item's page (C23) opens here with ?item=<id>: the agent starts with what it knows
  // about the item and the message box is filled in with it, ready to finish and send
  const [params] = useSearchParams();
  const itemId = params.get('item');
  // Review change: an item saved on Add an item (_items.ts) opens here too
  const ownerFresh = isNewUser('homeowner');
  const item = !landlord && !tenantUser && itemId && homeItemsFor(ownerFresh).some((i) => i.id === itemId) ? findItem(itemId, ownerFresh) : null;
  // What the agent knows about the item, leaving out what wasn't entered: "Bosch SHX78B75UC, kitchen, installed 2021"
  const itemFacts = item ? [item.model !== 'Not added' && item.model, lc(item.where), item.installed && `installed ${item.installed}`].filter(Boolean).join(', ') : '';
  const [messages, setMessages] = useState<Message[]>([]);
  // Review change: Agent on a suggestion (the property's Suggestions pop-up) opens here with ?ask=<its title>, filled in the same way
  const ask = !landlord && !tenantUser ? params.get('ask') : null;
  // Review change: ?draft= starts the message with what a page wrote for you (a reminder's Shop Around)
  const written = !landlord && !tenantUser ? params.get('draft') : null;
  const [draft, setDraft] = useState(() => (item ? `About my ${lc(item.name)} (${itemFacts}): ` : written ? written : ask ? `About your suggestion “${ask}”: ` : ''));
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // Cursor at the end of the filled-in message
    if ((!item && !ask && !written) || !inputRef.current) return;
    const el = inputRef.current;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, [item, ask, written]);
  const [cardDone, setCardDone] = useState<'approved' | 'rejected' | null>(null);
  const [sheetOpen, setSheetOpen] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);
  const { home } = useCurrentHome();

  useEffect(() => {
    setSheetOpen(true);
  }, [state]);

  useEffect(() => {
    if (messages.length) endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  const addAgentReply = (text: string) => setMessages((m) => [...m, { id: Date.now() + 1, from: 'agent', text }]);

  const send = (e?: FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setMessages((m) => [...m, { id: Date.now(), from: 'user', text }]);
    setDraft('');
    // Review change: the agent answers what you asked (topic from keywords, answer from the home's data)
    // Review change: on the landlord view the agent talks to Biff Tannen about Mesa Verde Holdings' rentals
    if (tenantUser) {
      const t = tenantAnswer(text, persona);
      window.setTimeout(() => setMessages((m) => [...m, { id: Date.now() + 1, from: 'agent', text: t.text, report: t.report ? text : undefined, emergency: t.emergency }]), 600);
      return;
    }
    // Review change: a new homeowner or landlord hasn't added anything yet, so the agent answers without the demo home's
    // systems, care plan or spending (freshAnswerFor)
    const rentals = `${landlordPerson.company}’ rentals`;
    // Review change: the items saved on Add an item (_items.ts): a question naming one is answered about it, and a new
    // homeowner's plan, greeting and fallback answers name them. The demo homeowner's saved items that share a name
    // with a sample item (its Dishwasher) keep the usual answer.
    const saved = landlord ? [] : loadAddedItems(ownerFresh).filter((i) => ownerFresh || !homeItems.some((h) => h.name.toLowerCase() === i.name.toLowerCase()));
    const answer = landlord
      ? isNewUser('landlord')
        ? freshAnswerFor(text, rentals, landlordName, true)
        : answerFor(text, rentals, landlordName)
      : (savedItemAnswer(text, saved, home.address) ??
        (ownerFresh ? freshAnswerFor(text, home.address, newHomeowner().firstName, false, saved) : answerFor(text, home.address)));
    window.setTimeout(() => setMessages((m) => [...m, { id: Date.now() + 1, from: 'agent', text: answer.text, quote: answer.quote }]), 600);
  };

  /* ---------- Thread content per state ---------- */
  let thread: ReactNode = null;
  if (state === 'tenant-report') {
    thread = (
      <>
        <AgentCard>
          Clara (1418 E Roosevelt, Unit A) reported a kitchen sink leak. My estimate is $180–$260, over your $150 ceiling.
        </AgentCard>
        {cardDone ? null : (
          <ActionCard
            meta="Agent · 26 h ago"
            title="Approve this repair?"
            body="Slow leak at the P-trap, not urgent. 3 photos, 1 video. Plumber needed."
            approveLabel="Approve"
            editLabel="Ask tenant"
            rejectLabel="Decline"
            onApprove={() => {
              setCardDone('approved');
              addAgentReply('Approved. I’ll ask 3 plumbers for quotes and keep Clara posted.');
            }}
            onEdit={() => addAgentReply('I asked Clara for a closer photo of the P-trap. I’ll update you when she replies.')}
            onReject={() => {
              setCardDone('rejected');
              addAgentReply('Declined. I let Clara know you’ll handle it another way.');
            }}
          />
        )}
        <p className="hc-small hc-muted">Also in Approvals (C86). First decision wins.</p>
      </>
    );
  } else if (state === 'rental-emergency') {
    thread = (
      <>
        <PushCard
          className="hc-c09-push"
          meta="HouseCue · 2:14 AM"
          title="Emergency at 2207 N 9th Ave"
          body="Goldie reported no cooling, 96°F inside. Dispatch pings sent."
        />
        <AgentCard>
          No answer from you or Corinne in 15 minutes, so I booked Bluequail Air Service at $480, within your $600 emergency
          ceiling. ETA 2:55 AM.
        </AgentCard>
        <section className="hc-c09-booked">
          <div className="hc-c09-booked__head">
            <StatusPill label="Booked" tone="success" />
            <span className="hc-small hc-muted">Agent · 2:31 AM</span>
          </div>
          <p className="hc-medium-semibold">Emergency booked</p>
          <p className="hc-small">Bluequail Air Service · $480 total incl. after-hours surcharge · Goldie will let them in.</p>
          <div className="hc-c09-booked__actions">
            <Button onClick={() => flow.go('C18')}>View project</Button>
            <Button variant="secondary" onClick={() => addAgentReply('Calling Goldie now from your HouseCue number.')}>
              Call Goldie
            </Button>
          </div>
        </section>
      </>
    );
  } else {
    const quotesCard =
      cardDone === 'rejected' ? null : (
        <ActionCard
          meta="Agent · now"
          title="Ask 5 pros for AC repair quotes"
          body={`I’ll email 5 licensed HVAC pros near ${getNewHome()?.address ?? currentHome.address} and collect quotes by 6 PM. Nothing is booked or paid without your OK.`}
          onApprove={flow.goNext}
          onEdit={flow.goNext}
          onReject={() => {
            setCardDone('rejected');
            addAgentReply('Okay, I won’t contact anyone. Tell me if you want to try something else first.');
          }}
        />
      );
    // Review change: the default state opens empty (just the message box and Send); the agent answers what you ask
    if (state !== 'default') {
      thread = (
        <>
          <p className="hc-small hc-muted">Today 9:12 AM</p>
          <UserBubble>The AC is blowing warm air upstairs.</UserBubble>
          <AgentCard>
            Sorry about that. Your {ac.model} is {ac.age} old, and warm air upstairs is usually a refrigerant or capacitor issue.
            That needs a licensed pro.
          </AgentCard>
          {quotesCard}
        </>
      );
    }
  }

  if (tenantUser) thread = <AgentCard>{tenantIntro(persona)}</AgentCard>;
  if (item && state === 'default') {
    const next = item.tasks?.[0];
    thread = (
      <AgentCard>
        Asking about your {lc(item.name)}: {item.model !== 'Not added' && `${item.model}, `}in the {lc(item.where)}
        {item.installed ? `, installed ${item.installed} (${2025 - item.installed} years old; expected life ${item.life})` : item.life !== 'Not known' ? ` (expected life ${item.life})` : ''}.
        {next ? ` Next up: ${lc(next.title)}, ${lc(next.meta)}.` : ''} What would you like to know?
      </AgentCard>
    );
  }

  const rejectQuote = (id: number) => {
    setMessages((m) => m.map((x) => (x.id === id ? { ...x, rejected: true } : x)));
    addAgentReply('Okay, I won’t contact anyone. Tell me if you want to try something else first.');
  };

  const chat = (messages.length > 0 || thread) && (
    <div className="hc-c09-thread">
      {thread}
      {messages.map((m) =>
        m.from === 'user' ? (
          <UserBubble key={m.id}>{m.text}</UserBubble>
        ) : (
          <Fragment key={m.id}>
            <AgentCard>{m.text}</AgentCard>
            {/* A repair answer offers to ask pros; Approve / Edit continue to the request (next journey step) */}
            {/* Review change (tenant): an emergency opens the tenant Emergency (C22) to alert the landlord */}
            {m.emergency && !m.rejected && (
              <ActionCard
                meta="Agent · now"
                status="Urgent"
                title={`Alert ${getCompanyName()} now?`}
                body="They get a call and a text. If they don’t answer in 15 minutes, I book a 24/7 pro under their emergency rules. You won’t be charged."
                approveLabel="Alert now"
                editLabel="Call 911"
                rejectLabel="Not now"
                onApprove={() => flow.go('C22')}
                onEdit={() => {
                  window.location.href = 'tel:911';
                }}
                onReject={() => rejectQuote(m.id)}
              />
            )}
            {/* Review change (tenant): send it to the landlord as a request (Report an issue, C13) */}
            {m.report && !m.rejected && (
              <ActionCard
                meta="Agent · now"
                title={`Send this to ${getCompanyName()}?`}
                body="I’ll start the report with what you wrote. Your landlord decides who fixes it and pays for it."
                approveLabel="Send"
                editLabel="Add photos"
                rejectLabel="Not now"
                onApprove={() => flow.go('C13', `?from=agent&describe=${encodeURIComponent(m.report!)}`)}
                onEdit={() => flow.go('C13', `?from=agent&describe=${encodeURIComponent(m.report!)}`)}
                onReject={() => rejectQuote(m.id)}
              />
            )}
            {m.quote && !m.rejected && (
              <ActionCard
                meta="Agent · now"
                title={m.quote.title}
                body={m.quote.body}
                onApprove={flow.goNext}
                onEdit={flow.goNext}
                onReject={() => rejectQuote(m.id)}
              />
            )}
          </Fragment>
        ),
      )}
      <div ref={endRef} />
    </div>
  );

  const composer = (
    <form className="hc-c09-composer" onSubmit={send}>
      <input
        ref={inputRef}
        className="hc-c09-composer__input"
        placeholder="Message your agent"
        aria-label="Message your agent"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      {/* Review change: just the message box and Send (the mic button is gone) */}
      <Button type="submit">Send</Button>
    </form>
  );

  const sheetKey = state === 'over-cap' || state === 'vendor-cancelled' ? state : null;
  const sheet = sheetKey && sheetOpen && (
    // Review change (accessibility): focus moves into the sheet when it opens and Esc closes it; a click outside still does
    <div
      className={`hc-c09-scrim hc-c09-scrim--${device}`}
      role="presentation"
      onClick={(e) => e.target === e.currentTarget && setSheetOpen(false)}
      onKeyDown={(e) => e.key === 'Escape' && setSheetOpen(false)}
    >
      <div
        ref={focusOnMount}
        tabIndex={-1}
        className={`hc-c09-sheet hc-c09-sheet--${device}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="hc-c09-sheet-title"
      >
        {device === 'mobile' && <span className="hc-c09-sheet__handle" aria-hidden />}
        <DialogClose onClick={() => setSheetOpen(false)} />
        <h2 id="hc-c09-sheet-title" className="hc-h3">
          {SHEETS[sheetKey].title}
        </h2>
        <p className="hc-medium hc-muted">{SHEETS[sheetKey].body}</p>
        <div className="hc-c09-sheet__actions">
          <Button
            fullWidth={device === 'mobile'}
            onClick={() => {
              setSheetOpen(false);
              addAgentReply(SHEETS[sheetKey].reply);
            }}
          >
            {SHEETS[sheetKey].primary}
          </Button>
          <Button variant="secondary" fullWidth={device === 'mobile'} onClick={() => setSheetOpen(false)}>
            Not now
          </Button>
        </div>
      </div>
    </div>
  );

  if (device === 'mobile') {
    return (
      <div className="hc-c09-mobile">
        <MobileShell
          role={landlord ? 'landlord' : tenantUser ? 'tenant' : 'homeowner'}
          // Opened from an item's page (Ask the agent), the back button returns to it
          header={
            item
              ? { title: 'Agent', onBack: () => navigateTo(itemPath(item.id)) }
              : { title: 'Agent', showBack: false }
          }
          bottom={
            <>
              {composer}
              {landlord ? (
                <TabBar role="landlord" active="portfolio" paths={landlordPaths} disabled={navDisabled.landlord} disabledTitle={NOT_BUILT} />
              ) : tenantUser ? (
                <TabBar role="tenant" active="agent" paths={tenantPaths} />
              ) : (
                <TabBar role="homeowner" active="agent" paths={homeownerPaths} />
              )}
            </>
          }
        >
          {chat}
        </MobileShell>
        {sheet}
      </div>
    );
  }

  return (
    <>
      {landlord ? (
        <WebShell role="landlord" nav="portfolio">
          <WebLayout chat={chat} composer={composer} onLog={() => flow.go('C10')} side={null} />
        </WebShell>
      ) : tenantUser ? (
        <WebShell role="tenant" nav="agent">
          <WebLayout chat={chat} composer={composer} side={null} />
        </WebShell>
      ) : (
        <WebShell nav="agent">
          <WebLayout
            crumbs={
              item && (
                // The way here: the item, on its property's Appliances tab (review change: it was under the Dashboard)
                <ConsoleBreadcrumb
                  {...crumbs(propName, [
                    { label: 'Appliances', to: homeTab('appliances') },
                    { label: item.name, to: itemPath(item.id) },
                  ])}
                  current="Agent"
                />
              )
            }
            chat={chat}
            composer={composer}
            onLog={() => flow.go('C10')}
            // Review change: the About this item and Spending rules cards are gone; the chat takes the full width
            side={null}
          />
        </WebShell>
      )}
      {sheet}
    </>
  );
}

function WebLayout({ chat, composer, side, onLog, crumbs }: { chat: ReactNode; composer: ReactNode; side: ReactNode; onLog?: () => void; crumbs?: ReactNode }) {
  return (
    <div className="hc-web">
      {crumbs}
      <header className="hc-c09-web__head">
        <ExplainedTitle k="agent">
          <h1 className="hc-h2">Agent</h1>
        </ExplainedTitle>
        {onLog && (
          <Button variant="secondary" onClick={onLog}>
            Memory and activity log
          </Button>
        )}
      </header>
      <div className="hc-web__cols">
        <Card className="hc-c09-card--chat" padding="large" gap={0}>
          {chat}
          {composer}
        </Card>
        {side && <aside className="hc-c09-web__side">{side}</aside>}
      </div>
    </div>
  );
}
