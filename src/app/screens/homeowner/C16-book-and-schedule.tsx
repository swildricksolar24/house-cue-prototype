import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsentRow } from '../../../components/ConsentRow/ConsentRow';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { useCurrentHome } from '../../prototype/HomeContext';
import { useFlow } from '../../prototype/flow';
import { useNewUser } from '../../prototype/newUser';
import { saveText } from '../../prototype/store';
import { BOOK_VISIT_KEY } from '../../prototype/ownerJobs';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { OON_ACK, OON_BODY, OON_TITLE } from './_out-of-network';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import './C16-book-and-schedule.css';

/**
 * C16 Book and schedule — Figma mobile 217:29332, web 217:30324 (J1 Review & book step 3).
 * ?state=oon — "Out-of-network acknowledgement" (231:24749 / batch 230:40089, web 100:3185).
 */

const JOB = 'Diagnose and fix warm air upstairs';
const mobileSlots = ['Thu 13 · 8–10 AM', 'Thu 13 · 1–3 PM', 'Fri 14 · 8–10 AM'];
const webSlots = ['Thu, Nov 13 · 8–10 AM', 'Thu, Nov 13 · 1–3 PM', 'Fri, Nov 14 · 8–10 AM', 'Mon, Nov 17 · 10–12 AM'];

export default function BookAndSchedule(_: ScreenProps) {
  // Review change: the home you're in (a new homeowner's own address), not the demo's 2218 W Palm Ln
  const currentHome = useCurrentHome().home;
  // Review change: the new homeowner (New homeowner on the shortcuts panel) has added no items, so no model is shown
  const fresh = useNewUser() === 'homeowner';
  const { device } = usePrototype();
  const flow = useFlow();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const oon = params.get('state') === 'oon';
  // Figma draws the OON frame with the acknowledgement already ticked
  const [ack, setAck] = useState(true);
  useEffect(() => setAck(true), [oon]);
  const [slot, setSlot] = useState(0);

  const continueToPayment = () => {
    // Review change: the time picked goes to checkout, which saves the new homeowner's booked job with it (C17)
    saveText('session', BOOK_VISIT_KEY, webSlots[slot]);
    if (oon) {
      if (flow.nextPath) navigate(`${flow.nextPath}?state=oon`);
    } else flow.goNext();
  };
  const blocked = oon && !ack;

  const slots = (labels: string[]) => (
    <ChipGroup role="radiogroup" aria-label="Pick a time">
      {labels.map((l, i) => (
        <Chip
          key={l}
          role="radio"
          aria-checked={slot === i}
          selected={slot === i}
          onClick={() => setSlot(i)}
        >
          {l}
        </Chip>
      ))}
    </ChipGroup>
  );

  const oonBanner = (
    <Banner tone="error" title={OON_TITLE}>
      {OON_BODY}
    </Banner>
  );
  const ackRow = (
    <ConsentRow checked={ack} onChange={(e) => setAck(e.target.checked)} linkLabel="Out-of-network terms" onLinkClick={() => flow.go('X08')}>
      {OON_ACK}
    </ConsentRow>
  );

  // ───────────── Mobile ─────────────
  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: 'Book' }}
        bottom={
          <BottomActions
            primaryLabel="Continue to payment"
            onPrimary={continueToPayment}
            primaryDisabled={blocked}
            secondaryLabel="Cancel"
            onSecondary={flow.goBack}
          />
        }
      >
        {oon && oonBanner}
        {oon && ackRow}
        <DetailRow label="Pro" value={oon ? 'Ocotillo Air Repair' : 'Zephyrline HVAC'} />
        <p className="hc-small hc-muted">
          {oon ? 'New on HouseCue: no job reviews yet' : 'HouseCue reviews ★ 4.8 (126) · 3 jobs within 2 mi'}
        </p>
        <DetailRow label="Project" value={JOB} actionLabel="Edit" onAction={() => flow.go('C13')} />
        <h2 className="hc-medium-semibold">Pick a time</h2>
        {slots(mobileSlots)}
        <div>
          <DetailRow label="Who will be home" value="You" actionLabel="Edit" actionDisabled />
          <DetailRow label="Access" value="Ring the doorbell" actionLabel="Edit" actionDisabled />
        </div>
        <Banner tone="info" title="Fees this pro sets">
          No-show trip fee $49 if nobody is home within 15 minutes.
        </Banner>
      </MobileShell>
    );
  }

  // ───────────── Web ─────────────
  return (
    <WebShell nav="plan">
      <div className="hc-web">
        <h1 className="hc-h2">Book {oon ? 'Ocotillo Air Repair' : 'Zephyrline HVAC'}</h1>
        <div className="hc-c16-web__cols">
          <div className="hc-web__col">
            <Card padding="large">
              <h2 className="hc-large-bold">The project</h2>
              <div>
                <DetailRow label="Scope" value={JOB} actionLabel="Edit" onAction={() => flow.go('C13')} />
                {/* Review change: the new homeowner hasn't added the AC's brand or model, so the Item row reads "AC / heat
                    pump" (was "AC / heat pump · Trane XR14", the demo homeowner's unit) */}
                <DetailRow label="Item" value={fresh ? 'AC / Heat Pump' : 'AC / Heat Pump · Trane XR14'} />
                <DetailRow label="Address" value={`${currentHome.address}, ${currentHome.city}`} />
              </div>
            </Card>
            <Card padding="large">
              <h2 className="hc-large-bold">Pick a time</h2>
              <p className="hc-small hc-muted">Matched to your calendar. Times are the home’s local time.</p>
              {slots(webSlots)}
            </Card>
            <Card padding="large">
              <h2 className="hc-large-bold">On the day</h2>
              <div>
                <DetailRow label="Who will be home" value="You" actionLabel="Edit" actionDisabled />
                <DetailRow label="Access" value="Ring the doorbell" actionLabel="Edit" actionDisabled />
              </div>
            </Card>
          </div>
          <aside className="hc-c16-web__side">
            {oon && oonBanner}
            {oon && ackRow}
            <Banner tone="info" title="Fees this pro sets">
              No-show trip fee $49 if nobody is home within 15 minutes. No emergency surcharge on this project. Free cancellation until 24 hours before.
            </Banner>
            <Card className="hc-c16-card--summary" padding="large">
              {oon ? (
                <>
                  <h2 className="hc-large-bold">Out-of-network pro</h2>
                  <p className="hc-small hc-muted">New on HouseCue: no job reviews yet (shown apart from the trust score)</p>
                </>
              ) : (
                <>
                  <h2 className="hc-large-bold">Zephyrline HVAC · Trust 92</h2>
                  <p className="hc-small hc-muted">HouseCue job reviews ★ 4.8 · 126 jobs (shown apart from the trust score)</p>
                  <p className="hc-small hc-c16-nearby">3 recent jobs within 2 miles of your home</p>
                </>
              )}
              <DetailRow label="Quoted price" value={oon ? '$175' : '$189'} />
              <Button fullWidth onClick={continueToPayment} disabled={blocked}>
                Continue to payment
              </Button>
              <p className="hc-small hc-muted">Nothing is charged until you sign off the project.</p>
            </Card>
          </aside>
        </div>
      </div>
    </WebShell>
  );
}
