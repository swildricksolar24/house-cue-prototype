import { useState } from 'react';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { useNavigate } from 'react-router-dom';
import { AgentCard } from '../../../components/AgentCard/AgentCard';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { TimelineStep, type TimelineStepState } from '../../../components/TimelineStep/TimelineStep';
import { landlordDemoAccount } from '../../data/sample';
import { useAgentPausedState } from '../../prototype/agentPaused';
import { useDemoActions } from '../../prototype/DemoTools';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useCompanyName } from '../../prototype/portfolio';
import {
  ALERTED_AT,
  ANSWER_BY,
  EMERGENCY_KINDS,
  emergencyTitle,
  PRO_ETA,
  proFor,
  setTenantEmergency,
  useTenantEmergency,
  type EmergencyKind,
  type EmergencyStage,
  type TenantEmergency,
} from '../../prototype/tenantEmergency';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { useTenantBack } from './_tenant-back';
import { personaTenant } from './_tenant-jobs';
import { Card } from '../../../components/Card/Card';
import './C22-emergency-request.css';

/** What a renter can safely do while they wait (no shutoff map: a tenant may not know where the main is) */
const STEPS: Record<EmergencyKind, string[]> = {
  water: [
    '1. Turn off the water at the nearest shutoff: under the sink or behind the toilet. Use the main shutoff if you know where it is.',
    '2. If you can stay dry, turn off power to wet areas at the breaker panel.',
    '3. Move your things away from the water and take photos.',
  ],
  hvac: [
    '1. Check the thermostat is on and set to cool or heat, then leave the unit alone.',
    '2. Close blinds and curtains, and stay in the most comfortable room.',
    '3. If anyone feels dizzy, confused or faint, call 911.',
  ],
  electrical: [
    '1. Keep away from sparks, smoke or a burning smell. Don’t touch the outlet or switch.',
    '2. If it’s safe, turn off that circuit at the breaker panel.',
    '3. If you see flames or smoke, leave and call 911.',
  ],
  other: [
    '1. Keep everyone away from the problem.',
    '2. For a broken lock, stay somewhere safe until it’s fixed.',
    '3. Take photos if it’s safe to.',
  ],
};

const STAGE_PILL: Record<EmergencyStage, { label: string; tone: StatusTone }> = {
  waiting: { label: 'Waiting on your landlord', tone: 'danger' },
  landlord: { label: 'Pro on the way', tone: 'warning' },
  booked: { label: 'Pro on the way', tone: 'warning' },
};

/** The emergency as a row on the tenant Home (Requests and visits), at the top */
export function emergencyRow(e: TenantEmergency) {
  return {
    id: 'emergency',
    title: `Emergency · ${emergencyTitle(e.kind)}`,
    status: STAGE_PILL[e.stage].label,
    tone: STAGE_PILL[e.stage].tone,
    next: e.stage === 'waiting' ? `Alerted ${ALERTED_AT}` : `${proFor(e.kind)} · arrives about ${PRO_ETA}`,
    kind: 'open' as const,
  };
}

/**
 * Review change: C22 Emergency for a tenant (tenant nav › Emergency). New design, no Figma frame yet.
 * The tenant doesn't pick, book or pay a pro: they alert their landlord. The landlord sends a pro, or with no answer in
 * 15 minutes HouseCue books a 24/7 pro under the landlord's emergency rules (prototype/tenantEmergency.ts). No pros,
 * surcharges or prices are shown. ?state=paused (agent paused): call the landlord directly, or 911.
 * Shortcuts panel: Landlord answers / No answer in 15 min (while waiting), Start over.
 */
export function TenantEmergencyScreen() {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const back = useTenantBack();
  const company = useCompanyName();
  // ?state=paused and the shortcuts panel's Agent paused switch stay in step (agentPaused.ts)
  const paused = useAgentPausedState();
  const emergency = useTenantEmergency();
  const { persona } = useTenantInvite();
  const me = personaTenant(persona);
  const [kind, setKind] = useState<EmergencyKind>('water');
  const [note, setNote] = useState('');
  const phone = landlordDemoAccount.phone;
  const callHref = `tel:${phone.replace(/\D/g, '')}`;

  const setStage = (stage: EmergencyStage) => emergency && setTenantEmergency({ ...emergency, stage });
  useDemoActions(
    !emergency
      ? []
      : [
          ...(emergency.stage === 'waiting'
            ? [
                { label: 'Landlord answers', onClick: () => setStage('landlord') },
                { label: 'No answer in 15 min', onClick: () => setStage('booked') },
              ]
            : []),
          { label: 'Start over', onClick: () => setTenantEmergency(null) },
        ],
  );

  const alert = () => setTenantEmergency({ kind, note: note.trim(), stage: 'waiting' });
  const home = () => navigate(screenPath('C84'));
  const mobile = device === 'mobile';

  const gasBanner = (
    <Banner tone="error" title="Smell gas? Leave now.">
      Then call your gas company or 911 from outside. Don’t use switches or flames.
    </Banner>
  );

  /* ---------------- Agent paused: call the landlord or 911 ---------------- */
  if (paused) {
    const body = (
      <>
        {gasBanner}
        <Banner tone="warning" title="Your agent is paused right now">
          HouseCue can’t alert your landlord or book a pro right now. Call {company} directly at {phone}. If anyone is in
          danger, call 911.
        </Banner>
        <Card className="hc-c22-card" padding="large">
          <h2 className="hc-large-bold">Do this now</h2>
          {STEPS[kind].map((s) => (
            <p key={s} className="hc-medium">
              {s}
            </p>
          ))}
        </Card>
        <div className="hc-c22-tenant__actions">
          <Button href={callHref} fullWidth={mobile}>
            Call {company}
          </Button>
          <Button variant="secondary" href="tel:911" fullWidth={mobile}>
            Call 911
          </Button>
        </div>
      </>
    );
    return mobile ? (
      <MobileShell role="tenant" header={{ title: 'Emergency', onBack: back }}>
        {body}
      </MobileShell>
    ) : (
      <WebShell role="tenant">
        <div className="hc-web hc-c22-tenant">
          {/* Review change: breadcrumb back to the tenant Home, where this page is opened from */}
          <ConsoleBreadcrumb parent="Dashboard" parentTo={screenPath('C84')} current="Emergency" />
          <h1 className="hc-h2">Emergency</h1>
          {body}
        </div>
      </WebShell>
    );
  }

  /* ---------------- After the alert: status ---------------- */
  if (emergency) {
    const pro = proFor(emergency.kind);
    const steps: { state: TimelineStepState; title: string; meta?: string }[] = [
      { state: 'done', title: 'Alert sent', meta: `${ALERTED_AT} · you` },
      emergency.stage === 'waiting'
        ? { state: 'current', title: `Waiting for ${company}`, meta: `Called and texted · answer by ${ANSWER_BY}` }
        : emergency.stage === 'landlord'
          ? { state: 'done', title: `${company} answered`, meta: '2:19 AM · sending a pro' }
          : { state: 'done', title: `No answer from ${company}`, meta: `By ${ANSWER_BY} · HouseCue booked a pro under their emergency rules` },
      emergency.stage === 'waiting'
        ? { state: 'upcoming', title: 'Pro on the way', meta: `Your landlord sends one, or HouseCue books one if they don’t answer by ${ANSWER_BY}` }
        : { state: 'current', title: `${pro} on the way`, meta: `Arrives about ${PRO_ETA}` },
      { state: 'upcoming', title: 'Fixed', meta: 'You confirm it’s fixed' },
    ];
    const agent =
      emergency.stage === 'waiting'
        ? `I called and texted ${company}. If they don’t answer by ${ANSWER_BY}, I’ll book a 24/7 pro under their emergency rules. You won’t be charged.`
        : emergency.stage === 'landlord'
          ? `${company} is sending ${pro}. They should arrive about ${PRO_ETA}. Your landlord pays.`
          : `No answer from ${company} in 15 minutes, so I booked ${pro} under their emergency rules. They should arrive about ${PRO_ETA}. Your landlord pays, and I’ve let them know.`;
    const entry = me?.entry ?? (persona.tenantId === 'clara' ? 'Allowed · lockbox' : 'Ask me first');

    const timeline = (
      <Card className="hc-c22-card" padding="large">
        <div className="hc-c22-tenant__status">
          <h2 className="hc-large-bold">Status</h2>
          <StatusPill label={STAGE_PILL[emergency.stage].label} tone={STAGE_PILL[emergency.stage].tone} />
        </div>
        <ol className="hc-c22-timeline">
          {steps.map((s) => (
            <TimelineStep key={s.title} state={s.state} title={s.title} meta={s.meta} />
          ))}
        </ol>
      </Card>
    );
    const details = (
      <Card className="hc-c22-card" padding="large">
        <h2 className="hc-large-bold">Getting in</h2>
        <DetailRow label="Entry when you’re out" value={entry} />
        {emergency.note && <DetailRow label="What you told them" value={emergency.note} />}
        <p className="hc-small hc-muted">In an emergency a pro can come in without the usual 2-day notice (Arizona).</p>
      </Card>
    );
    const cancel =
      emergency.stage === 'waiting' ? (
        <Button variant="link" onClick={() => setTenantEmergency(null)}>
          It’s under control, cancel the alert
        </Button>
      ) : null;

    if (mobile) {
      return (
        <MobileShell
          role="tenant"
          header={{ title: emergencyTitle(emergency.kind), onBack: back }}
          bottom={<BottomActions primaryLabel="Back to Dashboard" onPrimary={home} />}
        >
          <AgentCard>{agent}</AgentCard>
          {timeline}
          {details}
          {cancel}
          {gasBanner}
        </MobileShell>
      );
    }
    return (
      <WebShell role="tenant">
        <div className="hc-web hc-c22-tenant">
          {/* Review change: breadcrumb back to the tenant Home, where this page is opened from */}
          <ConsoleBreadcrumb parent="Dashboard" parentTo={screenPath('C84')} current="Emergency" />
          <header className="hc-c22-web__head">
            <h1 className="hc-h2">
              {emergencyTitle(emergency.kind)} · alerted {ALERTED_AT}
            </h1>
            <Button onClick={home}>Back to Dashboard</Button>
          </header>
          <div className="hc-web__cols">
            <div className="hc-c22-web__left">
              <AgentCard>{agent}</AgentCard>
              {timeline}
              {cancel && <div>{cancel}</div>}
            </div>
            <div className="hc-c22-web__right hc-c22-tenant__col">
              {details}
              {gasBanner}
            </div>
          </div>
        </div>
      </WebShell>
    );
  }

  /* ---------------- Report it ---------------- */
  const options = (
    <div className="hc-c22-options" role="radiogroup" aria-label="What’s happening?">
      {EMERGENCY_KINDS.map((k) => (
        <OptionCard
          key={k.id}
          role="radio"
          aria-checked={kind === k.id}
          title={k.title}
          description={k.description}
          selected={kind === k.id}
          onClick={() => setKind(k.id)}
        />
      ))}
    </div>
  );
  const stepsCard = (
    <Card className="hc-c22-card" padding="large">
      <h2 className="hc-large-bold">Do this now</h2>
      {STEPS[kind].map((s) => (
        <p key={s} className="hc-medium">
          {s}
        </p>
      ))}
    </Card>
  );
  const noteField = (
    <Input type="multiline" rows={2} label="What’s going on? (optional)" placeholder="e.g. Water coming through the bathroom ceiling" value={note} onValueChange={setNote} />
  );
  const goes = (
    <Banner title="Goes to your landlord">
      {company} gets a call and a text right away. If they don’t answer in 15 minutes, HouseCue books a 24/7 pro under their
      emergency rules. You won’t be charged.
    </Banner>
  );

  if (mobile) {
    return (
      <MobileShell
        role="tenant"
        header={{ title: 'Emergency', onBack: back }}
        bottom={<BottomActions primaryLabel={`Alert ${company} now`} onPrimary={alert} />}
      >
        {gasBanner}
        <h2 className="hc-large-bold">What’s happening?</h2>
        {options}
        {stepsCard}
        {noteField}
        {goes}
      </MobileShell>
    );
  }

  return (
    <WebShell role="tenant">
      <div className="hc-web hc-c22-tenant">
        {/* Review change: breadcrumb back to the tenant Home, where this page is opened from */}
        <ConsoleBreadcrumb parent="Dashboard" parentTo={screenPath('C84')} current="Emergency" />
        <header className="hc-c22-web__head">
          <h1 className="hc-h2">Emergency</h1>
        </header>
        <div className="hc-web__cols">
          <div className="hc-c22-web__left">
            {gasBanner}
            <h2 className="hc-large-bold">What’s happening?</h2>
            {options}
          </div>
          <div className="hc-c22-web__right hc-c22-tenant__col">
            {stepsCard}
            <Card className="hc-c22-card hc-c22-tenant__send" padding="large">
              {noteField}
              {goes}
              <div>
                <Button onClick={alert}>Alert {company} now</Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </WebShell>
  );
}
