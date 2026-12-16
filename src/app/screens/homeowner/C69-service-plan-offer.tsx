import { TextDatePicker } from '../../../components/DatePicker/DatePicker';
import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { MetricRow } from '../../../components/MetricRow/MetricRow';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUser } from '../../prototype/newUser';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import './C69-service-plan-offer.css';

/** C69 Service plan offer — Figma mobile 218:20139, web 218:21609 (J1 Membership & credits step 8) */
export default function ServicePlanOffer(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  // Review change: the new homeowner (prototype/newUser.ts) has had no tune-up, so the offer reads "offered for homes
  // like yours" instead of the demo's "offered after your Nov 2 tune-up". The plan and the fill-in stay the same.
  const fresh = useNewUser() === 'homeowner';
  // Review change: the new homeowner's Subscribe opens My service plans with the plan they just took (?subscribed=1);
  // otherwise that page is empty for them (no plans of their own)
  const subscribe = () => (fresh ? flow.go('C70', '?subscribed=1') : flow.goNext());
  // Review change: the form starts blank for everyone (Start date and Preferred visit window empty, the sample answers
  // as placeholders); the sample answers are the helper menu's Homeowner Demo fill-in
  const [start, setStart] = useState('');
  const [visitWindow, setVisitWindow] = useState('');
  useDemoActions([
    {
      label: 'Homeowner Demo',
      onClick: () => {
        setStart('Mar 1, 2027');
        setVisitWindow('Weekday mornings');
      },
    },
  ]);

  const fields = (
    <>
      {/* Review change: chosen on a calendar (was typed) */}
      <TextDatePicker label="Start date" required value={start} onValueChange={setStart} years={[2026, 2030]} />
      <Input
        label="Preferred visit window" required
        placeholder="e.g. Weekday mornings"
        value={visitWindow}
        onValueChange={setVisitWindow}
      />
    </>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Service plan offer' }} tab="plan" background="page">
        <div className="hc-c69-stack">
          <Card>
            <h2 className="hc-large-bold">Desert Air · HVAC care plan</h2>
            <MetricRow label="Visits" value="2 a year" />
            <MetricRow label="Price" value="$15 a month" />
            <MetricRow label="Billing" value="Billed monthly · set by Desert Air" />
            <MetricRow label="Term" value="12 months" />
            <MetricRow label="Repair discount" value="10%" />
          </Card>
          <div>
            <ListRow title="AC tune-up · spring" description="Covers your C11 AC task" />
            <ListRow title="Furnace safety check · fall" />
          </div>
          {fields}
          <Button fullWidth onClick={subscribe}>
            Subscribe
          </Button>
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="plan">
      <div className="hc-web">
        <header className="hc-c69-web__head">
          <h1 className="hc-h2">Service plan offer</h1>
          <p className="hc-medium hc-muted">
            Desert Air · HVAC care plan · {fresh ? 'offered for homes like yours' : 'offered after your Nov 2 tune-up'}
          </p>
        </header>
        <div className="hc-web__cols">
          <div className="hc-web__col">
            <Card>
              <h2 className="hc-large-bold">What’s included</h2>
              <ListRow title="AC tune-up · spring" description="Covers your AC maintenance task" />
              <ListRow title="Furnace safety check · fall" description="Covers your furnace task" />
              <MetricRow label="Repair discount" value="10%" />
              <p className="hc-small hc-muted">The vendor’s contract governs cancellation: 30 days’ notice.</p>
            </Card>
            {fields}
          </div>
          <div className="hc-c69-web__side">
            <Card>
              <h2 className="hc-large-bold">Desert Air · HVAC care plan</h2>
              <MetricRow label="Price" value="$15 a month" />
              <MetricRow label="Billing" value="Billed monthly · set by Desert Air" />
              <MetricRow label="Term" value="12 months" />
              <MetricRow label="Rating" value="★ 4.8 · Preferred" />
            </Card>
            <Banner>Desert Air bills this plan monthly: $15 covers both visits. On per-visit plans, each visit is held and paid at sign-off.</Banner>
            <Button className="hc-c69-start" onClick={subscribe}>
              Subscribe
            </Button>
          </div>
        </div>
      </div>
    </WebShell>
  );
}
