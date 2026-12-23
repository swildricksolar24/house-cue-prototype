import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { PRO } from '../../messages/store';
import { useDemoActions } from '../../prototype/DemoTools';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useVendorAnswers, VendorQuestions } from '../../questions/Questions';
import { NOT_BUILT } from '../../shells/navPaths';
import type { ScreenProps } from '../registry';
import { getProPlan, inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProNotLivePage, ProTable, useProFrom } from './_pro-signup';
import { standingViewForPlan } from './_pro-standing';
import './V10-quote-builder.css';

type Line = { item: string; phone: string; type: string; amount: number; trip?: boolean };
type QuoteData = {
  title: string;
  area: string;
  lines: Line[];
  scope: string;
  exclusions: string;
  slot: string;
  warranty: string;
  draft: string;
  /** The request's number, when the homeowner sent questions with it (questions/store.ts) */
  ref?: string;
  /** Already sent: it opens as it was, to change or to answer their questions */
  sentOn?: string;
};

/**
 * The quote per request (V09's ?request=). Water heater as drawn; Slow kitchen drain is invented in the same shape
 * (Figma draws one quote).
 */
const QUOTES: Record<string, QuoteData> = {
  // The flush quote both sides have (data/quotes.ts, Q-3109), already sent
  'water-heater-flush': {
    title: 'water heater flush',
    area: 'Phoenix 85015',
    lines: [
      { item: 'Labor', phone: 'Labor', type: 'Labor', amount: 97 },
      { item: 'Parts and materials', phone: 'Parts and materials', type: 'Part', amount: 52 },
    ],
    scope: 'Full flush; check the anode rod',
    exclusions: 'A new drain valve or anode rod',
    slot: 'Thu, Nov 20',
    warranty: '6 months labor',
    draft: 'Drain and flush the tank, then check the anode rod: $130–$160. Review each line before you send.',
    ref: 'Q-3109',
    sentOn: 'Nov 12',
  },
  'water-heater': {
    ref: 'Q-3121',
    title: 'water heater not heating',
    area: 'Phoenix 85016',
    lines: [
      { item: 'Labor, 2 hours', phone: 'Labor · 2 h', type: 'Labor', amount: 230 },
      { item: 'Heating element, 4500 W', phone: 'Part · heating element', type: 'Part', amount: 64 },
      { item: 'Trip fee', phone: 'Trip fee', type: 'Fee (100% yours)', amount: 79, trip: true },
    ],
    scope: 'Replace lower element and thermostat; flush tank',
    exclusions: 'Tank replacement; drywall',
    slot: 'Thu, Nov 20 · 9–11 AM',
    warranty: '1 year, parts and labor',
    draft: 'Test the elements and thermostats; replace the failed lower element if needed: $185–$240. Review each line before you send.',
  },
  drain: {
    title: 'slow kitchen drain',
    area: 'Marana',
    lines: [
      { item: 'Labor, 1 hour', phone: 'Labor · 1 h', type: 'Labor', amount: 115 },
      { item: 'Drain cleaning (cable)', phone: 'Drain cleaning · cable', type: 'Service', amount: 45 },
      { item: 'Trip fee', phone: 'Trip fee', type: 'Fee (100% yours)', amount: 79, trip: true },
    ],
    scope: 'Clear the kitchen drain line with a cable; check the trap',
    exclusions: 'Pipe replacement; main line',
    slot: 'Mon, Nov 24 · 3–5 PM',
    warranty: '30 days, labor',
    draft: 'Cable the kitchen line from the trap and test both basins: $140–$180. Review each line before you send.',
  },
  // Route-fill suggestions (V45), invented in the same shape: they fit today's 11 am–1 pm gap
  'route-faucet': {
    title: 'faucet repair',
    area: 'Phoenix 85016',
    lines: [
      { item: 'Labor, 1 hour', phone: 'Labor · 1 h', type: 'Labor', amount: 115 },
      { item: 'Cartridge', phone: 'Part · cartridge', type: 'Part', amount: 38 },
      { item: 'Trip fee', phone: 'Trip fee', type: 'Fee (100% yours)', amount: 79, trip: true },
    ],
    scope: 'Replace the kitchen faucet cartridge; check the supply lines',
    exclusions: 'New faucet; under-sink plumbing',
    slot: 'Today · 11:30 AM–12:30 PM',
    warranty: '90 days, parts and labor',
    draft: 'Swap the cartridge and test for drips: $140–$170. Review each line before you send.',
  },
  'route-disposal': {
    title: 'disposal replacement',
    area: 'Phoenix 85016',
    lines: [
      { item: 'Labor, 1.5 hours', phone: 'Labor · 1.5 h', type: 'Labor', amount: 170 },
      { item: 'Disposal, 1/2 HP', phone: 'Part · disposal', type: 'Part', amount: 145 },
      { item: 'Trip fee', phone: 'Trip fee', type: 'Fee (100% yours)', amount: 79, trip: true },
    ],
    scope: 'Remove the old disposal; install and test a 1/2 HP unit',
    exclusions: 'Electrical work; drain line repairs',
    slot: 'Today · 11:15 AM–12:45 PM',
    warranty: '1 year, labor; parts per maker',
    draft: 'Replace the disposal with a 1/2 HP unit and test: $300–$340. Review each line before you send.',
  },
};

const money = (n: number) => `$${n % 1 === 0 ? n.toLocaleString('en-US') : n.toFixed(2)}`;

/**
 * V10 Quote builder — Figma J2 mobile 216:4181, web 216:5618 (B7 masters 211:24525 / 211:24526; "Assistant drafts the
 * quote" 476:8103 / 476:8309). P0, under Requests: Quote on V09 opens it for the selected request (?request=), and the
 * breadcrumb / back go there.
 * Default: a new quote (the note: "New quote (mobile)"). Web: "Quote · water heater not heating" with the quote window
 * note, Save draft / Send quote; Line items (Item / Type / Amount, total), Scope, Exclusions, Earliest slot, Quote valid
 * for, Workmanship warranty, No permit needed, Attach contract (PDF, no screen yet: disabled); then Your fee (signed-in
 * pages stack their columns). Phone: the request, the lines and total, Scope, Earliest slot, Workmanship warranty, the
 * fee note, Send quote / Save draft.
 * The fee is on job value only (trip fee excluded) at the plan rate (V53's pick, Free until picked): Free shows what Pro
 * would be. Review change: computed from the lines, so web and phone agree (Figma's phone says job value $294, $14.70;
 * its web, drawn with the revised $335, $256 and $12.80, which this also gives).
 * Send quote / Save draft answer in place: sending makes the form read-only with a "Quote sent" banner and a link back
 * to Requests; Send needs a scope and a slot.
 * States: ?state=price-request ("The homeowner's agent asks for a better price": the Figma web frame; Revised quote with
 * New total $335 and Keep original, Send revised quote; the fee follows the new total), ?state=assistant (HouseCue
 * assistant panel: "Draft my quote from the brief" shows the draft; the other two prompts have no screen: disabled).
 * Review change (Your Questions, questions/store.ts): what the homeowner asked every vendor, answered with quick taps or a
 * few words; the answers go with the quote (or on their own, for one already sent: water-heater-flush, Q-3109).
 * "Quote sent" links to V59 / V60 (See where you stand). Not drawn: price range when a visit is needed (V32), above own
 * typical rate warning. Route-fill quotes (route-faucet, route-disposal from V45) are invented.
 */
// Review change: a new pro who isn't live yet has no requests, so they see this page empty (ProNotLivePage, Finish setting up) instead of a water heater quote for a request they were never sent
export default function QuoteBuilderScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="requests" title="Quote" subtitle="Not live yet" emptyTitle="No requests yet" body="Once you go live, you quote the requests homeowners’ agents send you here." />
  ) : (
    <QuoteBuilder {...props} />
  );
}

function QuoteBuilder(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const priceRequest = state === 'price-request';
  const assistant = state === 'assistant';
  const requestId = params.get('request') ?? 'water-heater';
  const q = QUOTES[requestId] ?? QUOTES['water-heater'];

  // Review change: Scope, Exclusions, Earliest slot, Workmanship warranty and New total start blank for everyone (the
  // sample answers as placeholders); Quote valid for keeps its 7-day default. The sample answers are the helper menu's
  // Pro Demo fill-in (until the quote is sent)
  const was = q.sentOn ? q : undefined;
  const [scope, setScope] = useState(was?.scope ?? '');
  const [exclusions, setExclusions] = useState(was?.exclusions ?? '');
  const [slot, setSlot] = useState(was?.slot ?? '');
  const [validFor, setValidFor] = useState('7 days');
  const [warranty, setWarranty] = useState(was?.warranty ?? '');
  const [revised, setRevised] = useState('');
  const [keepOriginal, setKeepOriginal] = useState(false);
  const [drafted, setDrafted] = useState(false);
  const [done, setDone] = useState<'sent' | 'draft' | null>(null);
  const sent = done === 'sent';
  // Review change (Your Questions): the homeowner's questions, answered here; what the quote says is filled in from it
  const answers = useVendorAnswers(q.ref, PRO, undefined, { warranty: warranty.trim() });
  const send = () => (answers.send(), setDone('sent'));
  useDemoActions(
    sent
      ? []
      : [
          {
            label: 'Pro Demo',
            onClick: () => {
              setScope(q.scope);
              setExclusions(q.exclusions);
              setSlot(q.slot);
              setWarranty(q.warranty);
              setRevised('$335');
            },
          },
        ],
  );

  // Fee on job value only (trip fee excluded), at the plan rate; with a revised total, on that total less the trip fee
  const original = q.lines.reduce((s, l) => s + l.amount, 0);
  const trip = q.lines.filter((l) => l.trip).reduce((s, l) => s + l.amount, 0);
  const revisedNumber = Number(revised.replace(/[^0-9.]/g, ''));
  const useRevised = priceRequest && !keepOriginal && revisedNumber > 0;
  const total = useRevised ? revisedNumber : original;
  const jobValue = Math.max(total - trip, 0);
  const plan = getProPlan();
  const rate = plan === 'pro' ? 0.025 : 0.05;
  const fee = Math.round(jobValue * rate * 100) / 100;
  const proFee = Math.round(jobValue * 0.025 * 100) / 100;

  const requests = `${screenPath('V09', 'pro')}?${from ? `from=${from}&` : ''}request=${requestId}`;
  const canSend = scope.trim() !== '' && slot.trim() !== '' && (!priceRequest || keepOriginal || revisedNumber > 0);
  const sendLabel = priceRequest && !keepOriginal ? 'Send revised quote' : was ? 'Send Updated Quote' : 'Send quote';

  const questionsCard = answers.list.length > 0 && (
    <ProCard title="Questions from the Homeowner">
      <p className="hc-small hc-muted">
        {was ? 'Your answers go on your quote, where they compare vendors.' : 'Answer them here and they go with your quote. The homeowner compares every vendor’s answers.'}
        {!sent && answers.left > 0 && ` ${answers.left} left to answer.`}
      </p>
      <VendorQuestions form={answers} disabled={sent} hideSend={!was} />
    </ProCard>
  );
  const sentNote = was && !done && (
    <Banner tone="info" title={`You sent this quote ${was.sentOn}`}>
      Answer their questions below, or change the quote and send it again.
    </Banner>
  );

  const result =
    done === 'sent' ? (
      <Banner tone="success" title={priceRequest && !keepOriginal ? 'Revised quote sent' : was ? 'Updated quote sent' : 'Quote sent'}>
        {money(total)} for {q.title}. The homeowner’s agent compares it and you hear back here. You can revise it until
        it’s booked.{' '}
        <button type="button" className="hc-v10-link hc-focus-ring" onClick={() => navigate(requests)}>
          Back to requests
        </button>{' '}
        {/* Review change: where the quote stands (V59 on Pro, the locked preview V60 on Free) */}
        <button
          type="button"
          className="hc-v10-link hc-focus-ring"
          onClick={() => navigate(`${screenPath(standingViewForPlan() === 'locked' ? 'V60' : 'V59', 'pro')}?${from ? `from=${from}&` : ''}request=${requestId}`)}
        >
          See where you stand
        </button>
      </Banner>
    ) : done === 'draft' ? (
      <Banner tone="info" title="Draft saved">
        Finish it before the quote window closes Wed 9:00 PM.
      </Banner>
    ) : null;

  const field = (label: string, value: string, set: (v: string) => void, number?: boolean, example?: string) => (
    <Input
      label={label}
      value={value}
      onValueChange={set}
      type={number ? 'number' : 'text'}
      placeholder={example && `e.g. ${example}`}
      disabled={sent}
    />
  );

  const priceBanner = priceRequest && (
    <Banner tone="warning" title="The homeowner’s agent asks for a better price">
      Your $373 is 24% above the median of the other quotes ($300). Accept a lower price, send a revised quote, or keep your
      original.
    </Banner>
  );

  const revisedCard = priceRequest && (
    <ProCard title="Revised quote">
      {keepOriginal ? (
        <>
          <p className="hc-medium">You’re keeping your original {money(original)}.</p>
          <div>
            <Button variant="secondary" disabled={sent} onClick={() => setKeepOriginal(false)}>
              Revise instead
            </Button>
          </div>
        </>
      ) : (
        <>
          <Input
            label="New total"
            type="number"
            placeholder="e.g. $335"
            value={revised}
            onValueChange={setRevised}
            disabled={sent}
          />
          <p className="hc-small hc-muted">The revised quote replaces the original. The homeowner approves the final price.</p>
          <div>
            <Button variant="secondary" disabled={sent} onClick={() => setKeepOriginal(true)}>
              Keep original
            </Button>
          </div>
        </>
      )}
    </ProCard>
  );

  const assistantPanel = assistant && (
    <section className="hc-v10-assistant" aria-label="HouseCue assistant">
      <div className="hc-v10-assistant__head">
        <Icon name="chat" size={20} />
        <h2 className="hc-medium-semibold">HouseCue assistant</h2>
      </div>
      <p className="hc-small hc-muted">Drafts only. You review and send.</p>
      <button type="button" className="hc-v10-prompt hc-focus-ring" onClick={() => setDrafted(true)}>
        Draft my quote from the brief
      </button>
      <button type="button" className="hc-v10-prompt hc-focus-ring" disabled title={NOT_BUILT}>
        Which proof photos do I still need?
      </button>
      <button type="button" className="hc-v10-prompt hc-focus-ring" disabled title={NOT_BUILT}>
        Summarize this home
      </button>
      {drafted && (
        <div className="hc-v10-draft" role="status">
          <p className="hc-small hc-muted">Draft from the brief</p>
          <p className="hc-medium">{q.draft}</p>
        </div>
      )}
    </section>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active="requests"
        appTitle="Quote"
        onBack={() => navigate(requests)}
        bottom={
          <BottomActions
            primaryLabel={sendLabel}
            primaryDisabled={!canSend || sent}
            onPrimary={send}
            secondaryLabel={sent ? undefined : 'Save draft'}
            onSecondary={() => setDone('draft')}
          />
        }
      >
        <h1 className="hc-visually-hidden">Quote · {q.title}</h1>
        {result}
        {sentNote}
        {was && questionsCard}
        {assistantPanel}
        {priceBanner}
        <p className="hc-medium-semibold">
          {q.title.charAt(0).toUpperCase() + q.title.slice(1)} · {q.area}
        </p>
        <ProKeyValues rows={[...q.lines.map((l) => ({ key: l.phone, value: money(l.amount) })), { key: 'Total', value: money(original) }]} />
        {field('Scope', scope, setScope, false, q.scope)}
        {field('Earliest slot', slot, setSlot, false, q.slot)}
        {field('Workmanship warranty', warranty, setWarranty, false, q.warranty)}
        {!was && questionsCard}
        {revisedCard}
        <Banner tone="info" title="Your fee if you win and complete">
          {plan === 'pro'
            ? `2.5% on Pro: ${money(fee)} (job value ${money(jobValue)}; the trip fee is excluded). Locked when the homeowner books.`
            : `5% on Free: ${money(fee)} (job value ${money(jobValue)}; the trip fee is excluded). On Pro: ${money(proFee)}. Locked when the homeowner books.`}
        </Banner>
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="requests"
      title={`Quote · ${q.title}`}
      subtitle={`${was ? 'Good until Nov 19.' : 'Quote window closes Wed 9:00 PM.'} The homeowner sees your price, never your fee.`}
      breadcrumb={<ConsoleBreadcrumb parent="Requests" parentTo={requests} current="Quote" />}
      actions={
        <>
          <Button variant="secondary" disabled={sent} onClick={() => setDone('draft')}>
            Save draft
          </Button>
          <Button disabled={!canSend || sent} onClick={send}>
            {sendLabel}
          </Button>
        </>
      }
    >
      {result}
      {sentNote}
      {was && questionsCard}
      {assistantPanel}
      {priceBanner}
      {revisedCard}
      <ProCard title="Line items">
        <ProTable head={['Item', 'Type', 'Amount']} rows={q.lines.map((l) => [l.item, l.type, money(l.amount)])} />
        <div className="hc-v10-total">
          <span className="hc-medium hc-muted">Total</span>
          <span className="hc-medium-semibold">{money(original)}</span>
        </div>
        {field('Scope', scope, setScope, false, q.scope)}
        {field('Exclusions', exclusions, setExclusions, false, q.exclusions)}
        <div className="hc-v10-pair">
          {field('Earliest slot', slot, setSlot, false, q.slot)}
          {field('Quote valid for', validFor, setValidFor, true)}
        </div>
        {field('Workmanship warranty', warranty, setWarranty, false, q.warranty)}
        <div role="radiogroup" aria-label="Permit">
          <OptionCard title="No permit needed" selected disabled={sent} />
        </div>
        <div>
          <Button variant="secondary" disabled title={NOT_BUILT}>
            Attach contract (PDF)
          </Button>
        </div>
      </ProCard>
      {!was && questionsCard}
      <ProCard title="Your fee">
        <ProKeyValues
          rows={[
            { key: 'Plan at quote time', value: plan === 'pro' ? 'Pro · 2.5%' : 'Free · 5%' },
            { key: 'Job value (excl. trip fee)', value: money(jobValue) },
            { key: 'Fee if you complete', value: money(fee) },
            ...(plan === 'pro' ? [] : [{ key: 'On Pro it would be', value: money(proFee) }]),
          ]}
        />
        <p className="hc-small hc-muted">No fee for quoting. The rate locks when the homeowner books.</p>
      </ProCard>
    </ProAppWebPage>
  );
}
