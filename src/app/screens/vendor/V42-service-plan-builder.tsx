import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { screenPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, useProFrom } from './_pro-signup';
import './V42-service-plan-builder.css';

type Cadence = 'monthly' | 'visit';

/** Care Library tasks in the plan (review change: a plumber's tasks; Figma draws an HVAC plan) */
const TASKS = ['Water heater flush', 'Drain and fixture check'];

/** The drawn plan's answers: the live plan's values, the fields' placeholders and the Pro Demo fill-in */
const PLAN = {
  name: 'Plumbing care plan',
  trades: 'Plumbing · water heater, drains',
  visits: '2',
  cancellation: '30 days’ notice',
  monthly: '$15 a month',
  term: '12 months',
  discount: '10%',
};

/**
 * V42 Service plan builder — Figma J2 mobile 217:14165, web 217:16103 (W2 masters 211:54192 / 211:54193, section
 * 70:3130). P1, Wave 2, under Account as drawn (Account active). Entry: Settings (V24); breadcrumb "Account / Service
 * plan builder" and the phone's back go there.
 * Web: "Service plan builder" with the tier and fee note; Plan name, Trades and items covered, Billing cadence
 * (Monthly · Subscription, visits included / Per visit · Each visit held until sign-off), Visits per year, Tasks
 * included (from the Care Library), Cancellation terms; Price and term; the fee note; Publish / Save draft.
 * Phone: "New service plan": Plan name, Visits per year, Tasks included, Billing cadence, Price per month, Repair
 * discount, Publish.
 * Review changes: the plan is a plumbing plan (Copperwick Pipe Co. is a plumber; Figma draws "HVAC care plan" with
 * HVAC · AC, furnace and AC tune-up / Furnace safety check), same price, visits, term and terms. Web's Price and term
 * card holds inputs (Price, Term, Repair discount), as the phone does, rather than fixed figures. The price follows the
 * cadence: Price per month ($15 a month) or Price per visit (starts empty); Publish needs a name and a price.
 * The note's key states: Draft (default); Publish → shows on the profile (C15) and offered to past customers: a
 * "Published" banner with See subscribers (V43) (copy written to the note); Save draft → "Draft saved".
 * ?state=published (the live plan: Save changes / Retire plan; a cadence change applies to new subscribers only; a price
 * change applies at renewal and each homeowner approves it; Retire → subscribers get a pro-rated refund),
 * ?state=below-approved (below Approved (70): can't sell, existing plans continue; Publish disabled). Copy for these is
 * written to the note.
 */
export default function ServicePlanBuilder(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;
  const live = state === 'published';
  const belowApproved = state === 'below-approved';

  // Review change: a new plan starts blank for everyone, the drawn answers as placeholders (Billing cadence keeps
  // Monthly; the live plan, ?state=published, keeps its values); the drawn answers are the helper menu's Pro Demo fill-in
  const [name, setName] = useState(live ? PLAN.name : '');
  const [trades, setTrades] = useState(live ? PLAN.trades : '');
  const [cadence, setCadence] = useState<Cadence>('monthly');
  const [visits, setVisits] = useState(live ? PLAN.visits : '');
  const [cancellation, setCancellation] = useState(live ? PLAN.cancellation : '');
  const [monthly, setMonthly] = useState(live ? PLAN.monthly : '');
  const [perVisit, setPerVisit] = useState('');
  const [term, setTerm] = useState(live ? PLAN.term : '');
  const [discount, setDiscount] = useState(live ? PLAN.discount : '');
  const [done, setDone] = useState<'published' | 'draft' | 'saved' | 'retired' | null>(null);
  const [retiring, setRetiring] = useState(false);
  useDemoActions(
    live || done === 'published' || done === 'retired'
      ? []
      : [
          {
            label: 'Pro Demo',
            onClick: () => {
              setName(PLAN.name);
              setTrades(PLAN.trades);
              setVisits(PLAN.visits);
              setCancellation(PLAN.cancellation);
              setMonthly(PLAN.monthly);
              setTerm(PLAN.term);
              setDiscount(PLAN.discount);
            },
          },
        ],
  );

  const account = `${screenPath('V24', 'pro')}${keep}`;
  const subscribers = `${screenPath('V43', 'pro')}?${from ? `from=${from}&` : ''}via=plan`;
  const price = cadence === 'monthly' ? monthly : perVisit;
  const setPrice = cadence === 'monthly' ? setMonthly : setPerVisit;
  const priceLabel = cadence === 'monthly' ? 'Price per month' : 'Price per visit';
  const canPublish = name.trim() !== '' && price.trim() !== '' && !belowApproved;
  const locked = done === 'published' || done === 'retired';
  // Published plan: what changed from the live plan
  const cadenceChanged = live && cadence !== 'monthly';
  const priceChanged = live && monthly !== PLAN.monthly;

  const banner =
    done === 'published' ? (
      <Banner tone="success" title={`Published: ${name}`}>
        It shows on your profile and we offer it to your past customers.{' '}
        <Link className="hc-v42-link hc-focus-ring" to={subscribers}>
          See subscribers
        </Link>
      </Banner>
    ) : done === 'draft' ? (
      <Banner tone="info" title="Draft saved">
        Homeowners don’t see it until you publish.
      </Banner>
    ) : done === 'saved' ? (
      <Banner tone="success" title="Changes saved">
        {cadenceChanged || priceChanged
          ? 'Current subscribers keep their terms until renewal.'
          : 'Your plan is up to date.'}
      </Banner>
    ) : done === 'retired' ? (
      <Banner tone="info" title="Plan retired">
        It’s off your profile. Its 38 subscribers get a pro-rated refund for the visits left in their term.
      </Banner>
    ) : null;

  const stateBanner = belowApproved ? (
    <Banner tone="warning" title="You can’t sell plans right now">
      Your score is below Approved (70). Plans you already sell continue; new sales open again when you’re back at 70.
    </Banner>
  ) : live && !done ? (
    <Banner tone="info" title="Published · 38 subscribers">
      Changes to cadence apply to new subscribers only. A price change applies at renewal, and each homeowner approves it.{' '}
      <Link className="hc-v42-link hc-focus-ring" to={subscribers}>
        See subscribers
      </Link>
    </Banner>
  ) : null;

  const cadenceCards = (
    <div className="hc-pro-options" role="radiogroup" aria-label="Billing cadence">
      <OptionCard
        title="Monthly"
        description={mobile ? undefined : 'Subscription, visits included'}
        selected={cadence === 'monthly'}
        disabled={locked}
        onClick={() => setCadence('monthly')}
      />
      <OptionCard
        title="Per visit"
        description={mobile ? undefined : 'Each visit held until sign-off'}
        selected={cadence === 'visit'}
        disabled={locked}
        onClick={() => setCadence('visit')}
      />
    </div>
  );
  const cadenceNote = cadenceChanged && (
    <p className="hc-small hc-muted">The new cadence applies to new subscribers only.</p>
  );

  const tasks = (
    <ProCard title="Tasks included">
      {TASKS.map((t) => (
        <ListRow key={t} icon="check" title={t} description={mobile ? undefined : 'From the Care Library'} />
      ))}
    </ProCard>
  );

  type FieldType = 'text' | 'number';
  const field = (label: string, value: string, set: (v: string) => void, type: FieldType = 'text', example?: string) => (
    <Input
      label={label}
      required={set === setName || set === setPrice}
      value={value}
      onValueChange={set}
      type={type}
      placeholder={example && `e.g. ${example}`}
      disabled={locked}
    />
  );
  // Review change: the price's example follows the cadence (none drawn per visit)
  const priceExample = cadence === 'monthly' ? PLAN.monthly : undefined;

  const retire = live && !locked && (
    <div className="hc-v42-retire">
      {retiring ? (
        <>
          <p className="hc-medium">Retire {name}? Its 38 subscribers get a pro-rated refund.</p>
          <div className="hc-pro-buttons">
            <Button variant="destructive" onClick={() => setDone('retired')}>
              Retire plan
            </Button>
            <Button variant="secondary" onClick={() => setRetiring(false)}>
              Keep it
            </Button>
          </div>
        </>
      ) : (
        <div>
          <Button variant="secondary" onClick={() => setRetiring(true)}>
            Retire plan
          </Button>
        </div>
      )}
    </div>
  );

  const primary = live ? (
    <Button disabled={locked || belowApproved} onClick={() => setDone('saved')}>
      Save changes
    </Button>
  ) : (
    <Button
      disabled={!canPublish || locked}
      title={belowApproved ? 'Below Approved (70): you can’t sell plans right now' : undefined}
      onClick={() => setDone('published')}
    >
      Publish
    </Button>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active="account" appTitle={live ? name : 'New service plan'} onBack={() => navigate(account)}>
        <h1 className="hc-visually-hidden">{live ? name : 'New service plan'}</h1>
        {banner}
        {stateBanner}
        {field('Plan name', name, setName, 'text', PLAN.name)}
        {field('Visits per year', visits, setVisits, 'number', PLAN.visits)}
        {tasks}
        <p className="hc-medium-semibold hc-pro-sublabel">Billing cadence</p>
        {cadenceCards}
        {cadenceNote}
        <div className="hc-v42-pair">
          {field(priceLabel, price, setPrice, 'text', priceExample)}
          {field('Repair discount', discount, setDiscount, 'number', PLAN.discount)}
        </div>
        {priceChanged && <p className="hc-small hc-muted">Applies at renewal. Each homeowner approves the new price.</p>}
        <div className="hc-v42-full">{primary}</div>
        {retire}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="account"
      title={live ? name : 'Service plan builder'}
      subtitle="Approved and Preferred vendors · your plan fee applies to each completed visit, not the sale"
      breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={account} current="Service plan builder" />}
    >
      {banner}
      {stateBanner}
      <div className="hc-web__cols">
        <div className="hc-web__col">
          {field('Plan name', name, setName, 'text', PLAN.name)}
          {field('Trades and items covered', trades, setTrades, 'text', PLAN.trades)}
          <p className="hc-medium-semibold hc-pro-sublabel">Billing cadence (homeowners see this before buying)</p>
          {cadenceCards}
          {cadenceNote}
          {field('Visits per year', visits, setVisits, 'number', PLAN.visits)}
          {tasks}
          {field('Cancellation terms', cancellation, setCancellation, 'text', PLAN.cancellation)}
        </div>
        <div className="hc-web__col hc-v42-web__side">
          <ProCard title="Price and term">
            {field(cadence === 'monthly' ? 'Price' : 'Price per visit', price, setPrice, 'text', priceExample)}
            {field('Term', term, setTerm, 'text', PLAN.term)}
            {field('Repair discount', discount, setDiscount, 'number', PLAN.discount)}
            {priceChanged && <p className="hc-small hc-muted">Applies at renewal. Each homeowner approves the new price.</p>}
          </ProCard>
          <Banner tone="info">
            Fee: your plan rate (2.5% Pro, 5% Free) on each completed visit, on either cadence. Nothing on the sale.
          </Banner>
          <div className="hc-pro-buttons">
            {primary}
            {!live && (
              <Button variant="secondary" disabled={locked} onClick={() => setDone('draft')}>
                Save draft
              </Button>
            )}
          </div>
          {retire}
        </div>
      </div>
    </ProAppWebPage>
  );
}
