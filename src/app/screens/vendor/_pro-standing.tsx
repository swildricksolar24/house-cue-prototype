import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { QuoteStandingPanel } from '../../../components/QuoteStandingPanel/QuoteStandingPanel';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { NOT_BUILT } from '../../shells/navPaths';
import { getProPlan, inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProNotLivePage, ProTable, useProFrom } from './_pro-signup';
import './_pro-standing.css';

/**
 * Shared pieces for the quote-standing and customer-score panels (V58, V59, V60), so V09 / V10 can embed them:
 * - ProQuoteStanding: the "Where your quote stands" panel. Pro → V59 (standing / below floor), Free → V60 (locked).
 * - ProCustomerScore: V58's customer score panel (82 / 100, or New customer).
 * - ProSentQuote: the sent quote page V59 / V60 draw (V10 after sending) with a slot for the standing panel.
 * Data as drawn: the water heater request (V09) and its $373 quote (V10), 4 other quotes, median $300.
 */

/** Where the pro is sending people: a screen of the pro app, keeping ?from= and adding extra query */
export function useProLink() {
  const from = useProFrom();
  return (code: string, query?: string) => {
    const q = [from ? `from=${from}` : '', query ?? ''].filter(Boolean).join('&');
    return `${screenPath(code, 'pro')}${q ? `?${q}` : ''}`;
  };
}

type StandingView = 'standing' | 'below-floor' | 'locked';

/** Which panel the signed-in pro gets: Free (the default plan) sees the locked preview (V60); Pro sees V59 */
export function standingViewForPlan(belowFloor = false): StandingView {
  if (getProPlan() !== 'pro') return 'locked';
  return belowFloor ? 'below-floor' : 'standing';
}

const ENGAGEMENT = [
  { label: 'Last viewed your quote', value: 'Today, 9:42 AM' },
  { label: 'Views', value: '3 (average 2.4 across quotes)' },
  { label: 'Messages and questions', value: '2 exchanged' },
  { label: 'Estimate visit', value: 'Not requested' },
];
const FOOTNOTE = 'Revise as often as you like while the window is open. The homeowner is notified of each change.';

/**
 * "Where your quote stands" (HC/Quote Standing Panel). V59 standing: compared with 4 other quotes, price 15% above the
 * median, rank #3 of 5; below floor: fewer than 3 others, engagement only. V60 locked (Free): labels with masked values
 * and Upgrade to Pro (opens V54 Manage subscription).
 * Embed: <ProQuoteStanding view={standingViewForPlan()} /> (Revise quote opens V10 for the request).
 */
export function ProQuoteStanding({ view, requestId = 'water-heater', onRevise }: { view: StandingView; requestId?: string; onRevise?: () => void }) {
  const navigate = useNavigate();
  const link = useProLink();
  const revise = onRevise ?? (() => navigate(link('V10', `request=${requestId}`)));

  if (view === 'locked') {
    return (
      <QuoteStandingPanel
        state="locked"
        metrics={[
          { label: 'Price', value: '' },
          { label: 'Start date', value: '' },
          { label: 'Warranty', value: '' },
          { label: 'Rank', value: '' },
          { label: 'Homeowner engagement', value: '' },
        ]}
        upsellTitle="Pro vendors see how they rank"
        upsellBody="See your price against the median, dates, warranty and rank, and how engaged the homeowner is. Updated live."
        onUpgrade={() => navigate(link('V54'))}
        upsellFinePrint="$25/month · 2.5% fee on completed jobs · 3-month minimum"
      />
    );
  }
  if (view === 'below-floor') {
    return (
      <QuoteStandingPanel
        state="below-floor"
        summary="Standing appears once 3 other pros have quoted. 1 other quote so far."
        engagementTier="In the mix"
        engagement={ENGAGEMENT}
        onRevise={revise}
        footnote={FOOTNOTE}
      />
    );
  }
  return (
    <QuoteStandingPanel
      state="standing"
      summary="Compared with 4 other quotes · updates live · other pros' names and exact figures stay private"
      metrics={[
        { label: 'Price', value: '15% above the median' },
        { label: 'Start date', value: '2 days after the earliest' },
        { label: 'Completion', value: 'Same day as the earliest' },
        { label: 'Warranty', value: '1 of 4 offer longer · best is 2 years' },
        { label: 'Parts in stock', value: '3 of 4 others have the part' },
        { label: 'Rank (customer values quality)', value: '#3 of 5' },
      ]}
      engagementTier="In the mix"
      engagement={ENGAGEMENT}
      onRevise={revise}
      footnote={FOOTNOTE}
    />
  );
}

/**
 * V58 customer score panel: one overall rating (82 out of 100), or "New customer" under 3 rated jobs. Never factors,
 * sub-scores or other pros' ratings. Embed: <ProCustomerScore /> (or newCustomer) in V09's request detail, above
 * Respond; flag-gated (customer_score_visible, off at launch), so render it only when the flag is on.
 */
export function ProCustomerScore({ newCustomer = false }: { newCustomer?: boolean }) {
  return (
    <section className="hc-pro-score" aria-label="Customer score">
      <p className="hc-small hc-muted">Customer score</p>
      {newCustomer ? (
        <>
          <p className="hc-pro-score__value hc-pro-score__value--text">New customer</p>
          <p className="hc-small hc-muted">Fewer than 3 rated HouseCue jobs. No score yet.</p>
        </>
      ) : (
        <>
          <p className="hc-pro-score__value">
            82 <span className="hc-medium hc-muted">out of 100</span>
          </p>
          <p className="hc-small hc-muted">One overall rating. No factors or details are shared.</p>
        </>
      )}
    </section>
  );
}

/* ---------------- The sent quote (V59 / V60): V10 after sending, with the standing panel ---------------- */

const LINES = [
  { item: 'Labor, 2 hours', phone: 'Labor · 2 h', type: 'Labor', amount: '$230' },
  { item: 'Heating element, 4500 W', phone: 'Part · heating element', type: 'Part', amount: '$64' },
  { item: 'Trip fee', phone: 'Trip fee', type: 'Fee (100% yours)', amount: '$79' },
];

/** The sent quote's answers, as drawn */
const SENT = {
  scope: 'Replace lower element and thermostat; flush tank',
  exclusions: 'Tank replacement; drywall',
  slot: 'Thu, Nov 20 · 9–11 AM',
  warranty: '1 year, parts and labor',
};

/**
 * The sent water heater quote, as V59 / V60 draw it. Web: "Quote · water heater not heating", sent / revision note,
 * Withdraw / Send revision, the editable line items card, and the standing panel at the side (signed-in pages stack it
 * under). Phone: "Your quote", the request, the lines and total, then the panel (or the hidden note).
 * Send revision answers in place ("Revision sent", the homeowner is notified the quote changed); Withdraw asks first,
 * then "Quote withdrawn" (copy not drawn, written to the note). Breadcrumb "Requests / Quote" and back go to V09 with
 * the request selected.
 */
// Review change: a new pro who isn't live yet has sent no quotes, so V59 and V60 show "Your quote" empty
// (ProNotLivePage, Finish setting up) instead of the demo pro's sent water heater quote with blank fields
type SentQuoteProps = { panel: ReactNode; hiddenNote?: boolean; code: 'V59' | 'V60' };
export function ProSentQuote(props: SentQuoteProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="requests" title="Your quote" subtitle="Not live yet" emptyTitle="No quotes yet" body="Once you go live, the quotes you send show up here, with where each one stands." />
  ) : (
    <SentQuote {...props} />
  );
}

function SentQuote({ panel, hiddenNote = false, code }: SentQuoteProps) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const link = useProLink();
  const mobile = device === 'mobile';
  const requests = link('V09', 'request=water-heater');

  // Review change: this is a quote already sent, so the Pro Demo sees its answers (a saved record, not a form to fill
  // out). A new pro never gets here now (ProSentQuote shows them the not-live page), so the blank fields and their
  // Pro Demo fill-in for a new pro are gone
  const [scope, setScope] = useState(SENT.scope);
  const [exclusions, setExclusions] = useState(SENT.exclusions);
  const [slot, setSlot] = useState(SENT.slot);
  const [validFor, setValidFor] = useState('7 days');
  const [warranty, setWarranty] = useState(SENT.warranty);
  const [result, setResult] = useState<'revised' | 'withdrawing' | 'withdrawn' | null>(null);
  const [revision, setRevision] = useState(2);
  const withdrawn = result === 'withdrawn';

  const hidden = hiddenNote && (
    <Banner tone="info" title="Standing appears once 3 other pros have quoted">
      1 other pro has quoted so far. We’ll show where your quote stands as soon as 3 have.
    </Banner>
  );

  const banner =
    result === 'revised' ? (
      <Banner tone="success" title={`Revision ${revision} sent`}>
        The homeowner is notified that your quote changed.
      </Banner>
    ) : result === 'withdrawing' ? (
      <div className="hc-pro-standing__confirm">
        <Banner tone="warning" title="Withdraw this quote?">
          The homeowner no longer sees it, and you can’t quote this request again.
        </Banner>
        <div className="hc-pro-buttons">
          <Button onClick={() => setResult('withdrawn')}>Withdraw quote</Button>
          <Button variant="secondary" onClick={() => setResult(null)}>
            Keep it
          </Button>
        </div>
      </div>
    ) : withdrawn ? (
      <Banner tone="info" title="Quote withdrawn">
        The homeowner no longer sees it.{' '}
        <button type="button" className="hc-pro-standing__link hc-focus-ring" onClick={() => navigate(requests)}>
          Back to requests
        </button>
      </Banner>
    ) : null;

  if (mobile) {
    return (
      <ProAppMobilePage active="requests" appTitle="Your quote" onBack={() => navigate(requests)}>
        <h1 className="hc-visually-hidden">Your quote</h1>
        {banner}
        {hidden}
        <p className="hc-medium-semibold">Water heater not heating · Phoenix 85016</p>
        <ProKeyValues rows={[...LINES.map((l) => ({ key: l.phone, value: l.amount })), { key: 'Total', value: '$373' }]} />
        {!withdrawn && panel}
      </ProAppMobilePage>
    );
  }

  const field = (label: string, value: string, set: (v: string) => void, number?: boolean, example?: string) => (
    <Input
      label={label}
      value={value}
      onValueChange={set}
      type={number ? 'number' : 'text'}
      placeholder={example && `e.g. ${example}`}
      disabled={withdrawn}
    />
  );

  return (
    <ProAppWebPage
      active="requests"
      title="Quote · water heater not heating"
      subtitle={`Sent 10:05 AM · revision ${revision} · quote window closes Wed 9:00 PM. Revise as often as you like until then.`}
      breadcrumb={<ConsoleBreadcrumb parent="Requests" parentTo={requests} current="Quote" />}
      actions={
        <>
          <Button variant="secondary" disabled={withdrawn} onClick={() => setResult('withdrawing')}>
            Withdraw
          </Button>
          <Button
            disabled={withdrawn}
            onClick={() => {
              setRevision((r) => r + 1);
              setResult('revised');
            }}
          >
            Send revision
          </Button>
        </>
      }
    >
      {banner}
      {hidden}
      <div className={`hc-pro-standing__cols hc-pro-standing__cols--${code.toLowerCase()}`}>
        <div className="hc-pro-standing__main">
          <ProCard title="Line items">
            <ProTable head={['Item', 'Type', 'Amount']} rows={LINES.map((l) => [l.item, l.type, l.amount])} />
            <div className="hc-pro-standing__total">
              <span className="hc-medium hc-muted">Total</span>
              <span className="hc-medium-semibold">$373</span>
            </div>
            {field('Scope', scope, setScope, false, SENT.scope)}
            {field('Exclusions', exclusions, setExclusions, false, SENT.exclusions)}
            <div className="hc-pro-standing__pair">
              {field('Earliest slot', slot, setSlot, false, SENT.slot)}
              {field('Quote valid for', validFor, setValidFor, true)}
            </div>
            {field('Workmanship warranty', warranty, setWarranty, false, SENT.warranty)}
            <div role="radiogroup" aria-label="Permit">
              <OptionCard title="No permit needed" selected disabled={withdrawn} />
            </div>
            <div>
              <Button variant="secondary" disabled title={NOT_BUILT}>
                Attach contract (PDF)
              </Button>
            </div>
          </ProCard>
        </div>
        {!withdrawn && panel && <div className="hc-pro-standing__side">{panel}</div>}
      </div>
    </ProAppWebPage>
  );
}
