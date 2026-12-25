import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { ProCard, ProKeyValues } from './_pro-signup';
import './V30-web-quote-form.css';

/** The lead, as drawn (standard) and the emergency widening (the note: "surcharge field and countdown") */
const LEAD = {
  standard: {
    problem: 'Water heater not heating',
    item: '50 gal electric · 9 yrs · error F28',
    quoteBy: 'Wed, Nov 19 · 9:00 PM',
    quoteByPhone: 'Quote by Wed 9:00 PM',
    price: '$373',
    surcharge: '$0',
    scope: 'Replace element and thermostat',
  },
  emergency: {
    problem: 'Burst pipe under a sink',
    item: 'Kitchen supply line · water shut off at the main',
    quoteBy: '12 minutes left',
    quoteByPhone: 'Respond in 12 minutes',
    price: '$285',
    surcharge: '$150',
    scope: 'Replace the burst supply line and shut-off valve',
  },
};

/** "Pro Demo" (shortcuts card) fills the quote with the sample answers and the contact fields with an invented
 *  out-of-network business */
const DEMO_BUSINESS = { name: 'Desert Bloom Plumbing', phone: '520-555-0100', email: 'office@desertbloom.example' };

/** The drawn earliest slot and warranty (placeholders, and the Pro Demo fill-in) */
const SLOT = 'Thu, Nov 20 · 9–11 AM';
const WARRANTY = '1 year';

type Done = 'sent' | 'opted-out' | null;

/**
 * V30 Web quote form (web, no install) — Figma J2 mobile 216:4588, web 216:6437 (B7 masters 211:24549 / 211:24550,
 * section 50:5935). P0, public: a pro who isn't on HouseCue opens it from the quote-request email (the cold channel is
 * email only), so it's signed out: the onboarding top bar (logo, English ▾, Help, Log in) on web, no tab bar on the phone.
 * Web: "Quote request from a HouseCue homeowner" with the fee line (5% only if you win and complete; 2.5% on Pro); The
 * job (Problem, Item, Area, Quote by, Photos (3), "From HouseCue's AI assistant. This is a prospective lead.") and Your
 * quote (Price, Emergency surcharge, Scope, Earliest slot, Warranty, Business name, Phone, Email, the two opt-ins
 * unticked, Send quote, "Not interested · stop contacting me"). Phone: "Quote request", the AI-assistant note with the fee
 * line, the job, Photos (3), Quote by, Your price / Earliest slot / Workmanship warranty, Send quote / Stop contacting me.
 * Send quote needs a price and slot (web: also a scope, business name and a phone or email); "Pro Demo" in the shortcuts
 * card fills the quote and the business fields.
 * The note's key states: ?state=emergency (emergency lead: Burst pipe under a sink, the 12-minute countdown and a $150
 * surcharge; invented, from V08's emergency), Submitted (after Send: the quote goes to the homeowner marked out-of-network
 * with what was verified; copy written to the note, with a link to V27 to join), Opt out ("Stop contacting me": logged,
 * never contacted again; copy written to the note), ?state=won (told, invited to join; payout via V47 Web job page and
 * V48 Web payout setup), ?state=closed (window closed → read-only).
 * Review changes: Business name and Email show their Figma text as placeholders (they're the pro's to fill); the
 * language picker has no Spanish page yet.
 */
export default function WebQuoteForm(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const emergency = state === 'emergency';
  const closed = state === 'closed';
  const won = state === 'won';
  const lead = emergency ? LEAD.emergency : LEAD.standard;

  // Review change: the quote fields start blank for everyone, the sample answers as placeholders (the won and closed
  // states keep them: that quote was already sent); the sample answers are the helper menu's Pro Demo fill-in
  const alreadySent = closed || won;
  const [price, setPrice] = useState(alreadySent ? lead.price : '');
  const [surcharge, setSurcharge] = useState(alreadySent ? lead.surcharge : '');
  const [scope, setScope] = useState(alreadySent ? lead.scope : '');
  const [slot, setSlot] = useState(alreadySent ? SLOT : '');
  const [warranty, setWarranty] = useState(alreadySent ? WARRANTY : '');
  const [business, setBusiness] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [texts, setTexts] = useState(false);
  const [calls, setCalls] = useState(false);
  const [done, setDone] = useState<Done>(null);

  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setPrice(lead.price);
        setSurcharge(lead.surcharge);
        setScope(lead.scope);
        setSlot(SLOT);
        setWarranty(WARRANTY);
        setBusiness(DEMO_BUSINESS.name);
        setPhone(DEMO_BUSINESS.phone);
        setEmail(DEMO_BUSINESS.email);
      },
    },
  ]);

  const readOnly = closed || won || done !== null;
  const filled = (v: string) => v.replace(/[^0-9a-z]/gi, '') !== '';
  const canSend = mobile
    ? filled(price) && filled(slot)
    : filled(price) && filled(scope) && filled(slot) && filled(business) && (filled(phone) || filled(email));

  const join = `${screenPath('V27', 'pro')}`;

  const status =
    done === 'sent' ? (
      <Banner tone="success" title="Quote sent">
        The homeowner sees it marked “Not on HouseCue yet”, with what we verified: your business name and contact. We email
        you if you win. <Link className="hc-v30-link hc-focus-ring" to={join}>Join HouseCue</Link> to get requests in the app.
      </Banner>
    ) : done === 'opted-out' ? (
      <Banner tone="info" title="You won’t hear from us again">
        We’ve logged your request. HouseCue won’t contact you about leads.
      </Banner>
    ) : won ? (
      <Banner tone="success" title="You won this job">
        The homeowner booked your quote. Set up payouts to get paid, or{' '}
        <Link className="hc-v30-link hc-focus-ring" to={join}>join HouseCue</Link> to manage it in the app.
      </Banner>
    ) : closed ? (
      <Banner tone="info" title="This quote window closed">
        The homeowner is choosing from the quotes they received. You can’t change this quote now.
      </Banner>
    ) : emergency ? (
      <Banner tone="error" title="Emergency · respond in 12 minutes">
        The homeowner needs someone today. Add your emergency surcharge; they see it before they accept.
      </Banner>
    ) : null;

  const wonActions = won && (
    <div className="hc-pro-buttons">
      <Link className="hc-v30-button-link" to={screenPath('V48', 'pro')}>
        Set up payout
      </Link>
      <Link className="hc-v30-button-link hc-v30-button-link--secondary" to={screenPath('V47', 'pro')}>
        See the job
      </Link>
    </div>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <MobileShell
        header={{ title: 'Quote request', showBack: false }}
        bottom={
          readOnly ? undefined : (
            <BottomActions
              primaryLabel="Send quote"
              primaryDisabled={!canSend}
              onPrimary={() => setDone('sent')}
              secondaryLabel="Stop contacting me"
              onSecondary={() => setDone('opted-out')}
            />
          )
        }
      >
        {status}
        {wonActions}
        <section className="hc-v30-note">
          <p className="hc-medium-semibold">From HouseCue’s AI assistant</p>
          <p className="hc-small hc-muted">
            A homeowner near Phoenix 85016 wants quotes. A 5% fee applies only if you win and complete the job.
          </p>
        </section>
        <section className="hc-v30-job">
          <p className="hc-large-bold">{lead.problem}</p>
          <p className="hc-small hc-muted">{lead.item}</p>
        </section>
        <ImagePlaceholder label="Photos (3)" height={110} />
        <div className="hc-v30-quote-by">
          <p className="hc-medium-semibold">{lead.quoteByPhone}</p>
          {emergency && <StatusPill label="12 min left" tone="danger" />}
        </div>
        <Input
          label="Your price" required
          type="number"
          placeholder={`e.g. ${lead.price}`}
          value={price}
          onValueChange={setPrice}
          disabled={readOnly}
        />
        {emergency && (
          <Input
            label="Emergency surcharge"
            type="number"
            placeholder={`e.g. ${lead.surcharge}`}
            value={surcharge}
            onValueChange={setSurcharge}
            disabled={readOnly}
          />
        )}
        <Input
          label="Earliest slot" required
          placeholder={`e.g. ${SLOT}`}
          value={slot}
          onValueChange={setSlot}
          disabled={readOnly}
        />
        <Input
          label="Workmanship warranty"
          placeholder={`e.g. ${WARRANTY}`}
          value={warranty}
          onValueChange={setWarranty}
          disabled={readOnly}
        />
      </MobileShell>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <WebShell layout="onboarding">
      <div className="hc-v30-web">
        <header className="hc-v30-web__head">
          <h1 className="hc-h3">Quote request from a HouseCue homeowner</h1>
          <p className="hc-medium hc-muted">
            No app needed. English or Spanish. A 5% fee applies only if you win and complete the job; join HouseCue Pro to pay
            2.5%.
          </p>
        </header>
        {status}
        {wonActions}
        <div className="hc-v30-web__cols">
          <div className="hc-v30-web__job">
            <ProCard title="The job" aside={emergency ? <StatusPill label="Emergency" tone="danger" /> : undefined}>
              <ProKeyValues
                rows={[
                  { key: 'Problem', value: lead.problem },
                  { key: 'Item', value: lead.item },
                  { key: 'Area', value: 'Phoenix 85016' },
                  { key: 'Quote by', value: lead.quoteBy, tone: emergency ? 'danger' : undefined },
                ]}
              />
              <ImagePlaceholder label="Photos (3)" height={130} />
              <p className="hc-small hc-muted">From HouseCue’s AI assistant. This is a prospective lead.</p>
            </ProCard>
          </div>
          <div className="hc-v30-web__quote">
            <ProCard title="Your quote">
              <div className="hc-v30-pair">
                <Input
                  label="Price" required
                  type="number"
                  placeholder={`e.g. ${lead.price}`}
                  value={price}
                  onValueChange={setPrice}
                  disabled={readOnly}
                />
                <Input
                  label="Emergency surcharge (if any)"
                  type="number"
                  placeholder={`e.g. ${lead.surcharge}`}
                  value={surcharge}
                  onValueChange={setSurcharge}
                  disabled={readOnly}
                />
              </div>
              <Input
                label="Scope" required
                placeholder={`e.g. ${lead.scope}`}
                value={scope}
                onValueChange={setScope}
                disabled={readOnly}
              />
              <div className="hc-v30-pair">
                <Input
                  label="Earliest slot" required
                  placeholder={`e.g. ${SLOT}`}
                  value={slot}
                  onValueChange={setSlot}
                  disabled={readOnly}
                />
                <Input
                  label="Warranty"
                  placeholder={`e.g. ${WARRANTY}`}
                  value={warranty}
                  onValueChange={setWarranty}
                  disabled={readOnly}
                />
              </div>
              <div className="hc-v30-pair">
                <Input label="Business name" required placeholder="Your business" value={business} onValueChange={setBusiness} disabled={readOnly} />
                <Input
                  label="Phone"
                  required={!email.trim()}
                  helper="A phone number or an email is enough."
                  type="phone"
                  placeholder="520-555-0100"
                  value={phone}
                  onValueChange={setPhone}
                  disabled={readOnly}
                />
              </div>
              <Input label="Email" required={!phone.trim()} type="email" placeholder="you@example.com" value={email} onValueChange={setEmail} disabled={readOnly} />
              <Checkbox label="Text me about future leads" checked={texts} onChange={(e) => setTexts(e.target.checked)} disabled={readOnly} />
              <Checkbox label="HouseCue’s AI may call me" checked={calls} onChange={(e) => setCalls(e.target.checked)} disabled={readOnly} />
              {!readOnly && (
                <div className="hc-v30-actions">
                  <div>
                    <Button disabled={!canSend} onClick={() => setDone('sent')}>
                      Send quote
                    </Button>
                  </div>
                  <button type="button" className="hc-v30-link hc-focus-ring hc-v30-text-button" onClick={() => setDone('opted-out')}>
                    Not interested · stop contacting me
                  </button>
                </div>
              )}
            </ProCard>
          </div>
        </div>
      </div>
    </WebShell>
  );
}
