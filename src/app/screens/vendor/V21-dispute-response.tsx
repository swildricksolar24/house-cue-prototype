import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { screenPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProJobsBreadcrumb, ProKeyValues, ProNotLivePage, useProFrom } from './_pro-signup';
import './V21-dispute-response.css';

type Offer = 'fix' | 'refund';

/** The drawn "What happened" answer (the placeholder, and the Pro Demo fill-in) */
const HAPPENED_EXAMPLE = 'The element works; the breaker tripped after we left';

/**
 * V21 Dispute response — Figma J2 mobile 217:11147, web 217:12503 (B7 section 50:4581, masters 211:24541 / 211:24542).
 * P0, under Jobs as drawn (Jobs active): the homeowner's dispute on the water heater repair (the job V16's dispute state
 * holds). Breadcrumb "Jobs / Dispute" (Jobs → V11); the phone's back arrow goes to V11.
 * Default: respond by the deadline (the phone frame, on both devices): the claim (wants a $200 refund · 2 photos ·
 * disputed $421), What happened, Add photos / Attach invoice (they mark the file attached), Offer a fix (return visit at no
 * charge) / Offer a partial refund (from the held amount; asks how much), Send response → a banner (the homeowner accepts
 * or rejects on C31).
 * ?state=ruling: the AI ruling (the web frame, on both devices): ruling and reasoning, disputed $650, refund, released,
 * evidence, Ask for a human appeal: fee $250, refunded if upheld or partly upheld, waived under $500, card •••• 4242
 * (paid on the web, never an app store), Pay $250 and appeal → "Appeal sent".
 * ?state=ruling-free (not drawn, the note's "Disputed under $500 → appeal free"): the same ruling on this $421 dispute,
 * $120 refunded from the $403.90 held (V16), $283.90 released, Appeal for free. ?state=missed (the note's "Missed deadline
 * → ruling on homeowner evidence"): the response is closed.
 * Review changes: "(assumption)" dropped from the ruling subtitle (open question in Figma: a 7- or 14-day appeal window;
 * 7 shown); web draws only the ruling and the phone only the response, so each stage is a state on both devices.
 * Not drawn: funds outcomes beyond the ruling card (clawback → V35).
 */
// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of the demo pro’s dispute with its AI ruling and evidence
export default function DisputeResponseScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="jobs" title="Dispute" subtitle="Not live yet" emptyTitle="No disputes" body="Once you go live, if a homeowner disputes one of your jobs, you respond here." />
  ) : (
    <DisputeResponse {...props} />
  );
}

function DisputeResponse(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;
  const ruling = state === 'ruling' || state === 'ruling-free';
  const free = state === 'ruling-free';
  const missed = state === 'missed';

  // Review change: What happened and Refund amount start blank for everyone (the drawn answers as placeholders); the
  // drawn answers are the helper menu's Pro Demo fill-in
  const [happened, setHappened] = useState('');
  const [photos, setPhotos] = useState(false);
  const [invoice, setInvoice] = useState(false);
  const [offer, setOffer] = useState<Offer>('fix');
  const [refund, setRefund] = useState('');
  const [sent, setSent] = useState(false);
  const [appealed, setAppealed] = useState(false);

  useDemoActions(
    ruling || sent || missed
      ? []
      : [
          {
            label: 'Pro Demo',
            onClick: () => {
              setHappened(HAPPENED_EXAMPLE);
              setRefund('$100');
            },
          },
        ],
  );

  const jobs = `${screenPath('V11', 'pro')}${keep}`;
  const canSend = !missed && happened.trim() !== '' && (offer === 'fix' || Number(refund.replace(/[^0-9.]/g, '')) > 0);

  /* ---------------- The AI ruling ---------------- */
  const rulingCard = (
    <ProCard title="AI ruling">
      <p className="hc-medium">
        Partial refund of $120 from the held amount. The repair fixed the element, but the thermostat was not tested before
        you left.
      </p>
      <ProKeyValues
        rows={[
          { key: 'Disputed amount', value: free ? '$421' : '$650' },
          { key: 'Refund to homeowner', value: '$120 from the hold' },
          { key: 'Released to you', value: free ? '$283.90' : '$489.50' },
        ]}
      />
    </ProCard>
  );
  const evidenceCard = (
    <ProCard title="Evidence">
      <ListRow icon="check" title="Homeowner" description="2 photos · 4 messages" />
      <ListRow icon="check" title="You" description="3 photos · invoice · contract terms" />
    </ProCard>
  );
  const appealLabel = free ? 'Appeal for free' : 'Pay $250 and appeal';
  const appealSent = appealed && (
    <Banner tone="success" title="Appeal sent">
      {free
        ? 'Senior support reviews it and an admin makes the final ruling. There’s no fee: this dispute is under $500.'
        : '$250 charged to •••• 4242. Senior support reviews it and an admin makes the final ruling. Any win, even partial, refunds the full $250.'}
    </Banner>
  );
  const appealCard = (
    <ProCard title="Ask for a human appeal">
      <p className="hc-medium">Senior support reviews it and an admin makes the final ruling.</p>
      <ProKeyValues
        rows={
          free
            ? [
                { key: 'Appeal fee', value: '$0' },
                { key: 'Waived', value: 'Disputes under $500' },
              ]
            : [
                { key: 'Appeal fee', value: '$250' },
                { key: 'Upheld or partly upheld: $250 refunded', value: 'Yes' },
                { key: 'Waived', value: 'Disputes under $500' },
              ]
        }
      />
      {!free && (
        <>
          <Input label="Card" value="•••• 4242" readOnly />
          <p className="hc-small hc-muted">Paid by card on the web, never through an app store.</p>
        </>
      )}
      {!mobile && !appealed && (
        <div>
          <Button onClick={() => setAppealed(true)}>{appealLabel}</Button>
        </div>
      )}
    </ProCard>
  );

  /* ---------------- Respond by the deadline ---------------- */
  const deadline = missed ? (
    <Banner tone="error" title="The deadline passed">
      You didn’t respond by Fri, Nov 28, 5 PM, so the ruling uses the homeowner’s evidence.
    </Banner>
  ) : (
    <Banner tone="error" title="Respond by Fri, Nov 28, 5 PM">
      If you miss it, the ruling uses the homeowner’s evidence.
    </Banner>
  );
  const sentBanner = !sent ? null : (
    <Banner tone="success" title="Response sent">
      {offer === 'fix'
        ? 'The homeowner sees your evidence and your offer of a return visit at no charge, and accepts or rejects it.'
        : `The homeowner sees your evidence and your offer of ${refund} from the held amount, and accepts or rejects it.`}
    </Banner>
  );
  const claimCard = (
    <ProCard title="Homeowner’s claim">
      <p className="hc-medium">Water heater still not heating after the repair.</p>
      <p className="hc-small hc-muted">Wants a $200 refund · 2 photos · disputed $421</p>
    </ProCard>
  );
  const locked = sent || missed;
  const responseForm = (
    <>
      <Input
        label="What happened" required
        placeholder={`e.g. ${HAPPENED_EXAMPLE}`}
        value={happened}
        onValueChange={setHappened}
        disabled={locked}
      />
      <div className="hc-pro-buttons">
        <Button variant="secondary" aria-pressed={photos} disabled={locked} onClick={() => setPhotos((p) => !p)}>
          {photos ? '3 photos added' : 'Add photos'}
        </Button>
        <Button variant="secondary" aria-pressed={invoice} disabled={locked} onClick={() => setInvoice((i) => !i)}>
          {invoice ? 'Invoice attached' : 'Attach invoice'}
        </Button>
      </div>
      <span className="hc-input__label">
        Your offer
        <RequiredMark />
      </span>
      <div className="hc-v21-options" role="radiogroup" aria-label="Your offer">
        <OptionCard title="Offer a fix" description="Return visit at no charge" selected={offer === 'fix'} disabled={locked} onClick={() => setOffer('fix')} />
        <OptionCard
          title="Offer a partial refund"
          description="From the held amount"
          selected={offer === 'refund'}
          disabled={locked}
          onClick={() => setOffer('refund')}
        />
      </div>
      {offer === 'refund' && (
        <Input
          label="Refund amount" required
          type="number"
          placeholder="e.g. $100"
          value={refund}
          onValueChange={setRefund}
          disabled={locked}
        />
      )}
    </>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    const bottom = ruling ? (
      appealed ? undefined : (
        <BottomActions primaryLabel={appealLabel} onPrimary={() => setAppealed(true)} />
      )
    ) : locked ? undefined : (
      <BottomActions primaryLabel="Send response" primaryDisabled={!canSend} onPrimary={() => setSent(true)} />
    );
    return (
      <ProAppMobilePage active="jobs" appTitle="Dispute" onBack={() => navigate(jobs)} bottom={bottom}>
        <h1 className="hc-visually-hidden">Dispute · water heater repair</h1>
        {ruling ? (
          <>
            {appealSent}
            {rulingCard}
            {evidenceCard}
            {appealCard}
          </>
        ) : (
          <>
            {sentBanner ?? deadline}
            {claimCard}
            {responseForm}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="jobs"
      title="Dispute · water heater repair"
      subtitle={ruling ? 'AI ruling issued Nov 29 · appeal window open 7 days' : 'Respond by Fri, Nov 28, 5 PM · disputed $421'}
      breadcrumb={<ProJobsBreadcrumb current="Dispute" />}
    >
      {ruling ? (
        <>
          {appealSent}
          <div className="hc-web__cols">
            <div className="hc-web__col">
              {rulingCard}
              {evidenceCard}
            </div>
            <div className="hc-web__col">{appealCard}</div>
          </div>
        </>
      ) : (
        <>
          {sentBanner ?? deadline}
          <div className="hc-web__cols">
            <div className="hc-web__col">{claimCard}</div>
            <div className="hc-web__col">
              <ProCard title="Your response">
                {responseForm}
                {!locked && (
                  <div>
                    <Button disabled={!canSend} onClick={() => setSent(true)}>
                      Send response
                    </Button>
                  </div>
                )}
              </ProCard>
            </div>
          </div>
        </>
      )}
    </ProAppWebPage>
  );
}
