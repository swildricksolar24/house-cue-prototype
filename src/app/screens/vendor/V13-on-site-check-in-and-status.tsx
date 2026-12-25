import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { TimelineStep, type TimelineStepState } from '../../../components/TimelineStep/TimelineStep';
import { useDemoActions } from '../../prototype/DemoTools';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProCol, ProCols, ProNotLivePage, useProFrom } from './_pro-signup';
import { PRO_JOBS, proJobId, proJobPath } from './V12-job-detail';
import './V13-on-site-check-in-and-status.css';

/** Times on the status timeline, per job (the water heater as drawn; the rental sink visit is two hours earlier) */
const TIMES = {
  'water-heater': { left: '8:35 AM', eta: '9:05', arrived: '9:02 AM', started: '9:10 AM', late: '9:40 AM', waitUntil: '9:17 AM' },
  sink: { left: '7:35 AM', eta: '8:05', arrived: '8:02 AM', started: '8:10 AM', late: '8:40 AM', waitUntil: '8:17 AM' },
} as const;

const REASONS = [
  { value: 'previous', label: 'Reason: previous job ran over' },
  { value: 'traffic', label: 'Reason: traffic' },
  { value: 'parts', label: 'Reason: picking up parts' },
  { value: 'other', label: 'Reason: other' },
];

/**
 * V13 On-site check-in and status — Figma B7 section 50:2911: masters mobile 211:24531 / web 211:24532.
 * P0, under Jobs: breadcrumb "Jobs / <job> / On site" (Jobs → V11, the job → V12) and the phone's back go to the job.
 * ?job= picks the job like V12 (water-heater as drawn, or sink: the rental visit). Web: title, address and "the
 * homeowner sees each status on their job tracker", Parts needed (→ V33) / Complete job (→ V14); Status (On my way,
 * Arrived, In progress, Complete the job); Running late (new ETA, reason, the 30-minute rule); Can't get in (15-minute
 * wait, then the trip fee). Phone: the timeline, Parts needed / Running late, I can't get in, Report a safety issue
 * (→ V28), Complete job (→ V14).
 * The note's key states: ?state=on-my-way (driving: I've arrived moves on), ?state=location-off (arrival confirmed by
 * hand), ?state=cant-get-in (the wait card open; V12's rental "Can't access" lands here), ?state=technician (a
 * different technician, shown to the homeowner by name). Default is In progress, as drawn.
 * Review changes: Share new ETA and Start 15-minute wait answer in place (a banner each; Figma draws the inputs only);
 * the wait banner names the $79 trip fee (V10's quote, disclosed at booking); the phone's Running late and I can't get
 * in open the same cards as the web; the web gets Report a safety issue too (the note: urgent, → V28).
 */
// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of check-in and status for the water heater job
export default function OnSiteCheckInScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="jobs" title="On site" subtitle="Not live yet" emptyTitle="No jobs yet" body="Once you go live, you check in and keep the homeowner posted here on the day of each job." />
  ) : (
    <OnSiteCheckIn {...props} />
  );
}

function OnSiteCheckIn(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const job = proJobId(params.get('job'));
  const j = PRO_JOBS[job];
  const t = TIMES[job];
  const onMyWay = state === 'on-my-way';
  const locationOff = state === 'location-off';
  const cantGetIn = state === 'cant-get-in';
  const technician = state === 'technician';
  const arrived = !onMyWay && !locationOff;

  // Review change: Running late starts blank for everyone (New ETA empty with the drawn time as placeholder, no reason
  // picked); the drawn answers are the helper menu's Pro Demo fill-in while the card is open and the ETA not yet shared
  const [eta, setEta] = useState<string>('');
  const [reason, setReason] = useState('');
  const [etaShared, setEtaShared] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [lateOpen, setLateOpen] = useState(false);
  const [cantOpen, setCantOpen] = useState(cantGetIn);
  useDemoActions(
    (!mobile || lateOpen) && !etaShared
      ? [
          {
            label: 'Pro Demo',
            onClick: () => {
              setEta(t.late);
              setReason('previous');
            },
          },
        ]
      : [],
  );

  const to = (code: string, extra?: string) => proJobPath(code, from, job, extra);
  const jobs = `${screenPath('V11', 'pro')}${from ? `?from=${from}` : ''}`;
  const lower = job === 'sink' ? 'kitchen sink · P-trap' : 'water heater repair';

  const steps: { state: TimelineStepState; title: string; meta: string }[] = [
    {
      state: onMyWay ? 'current' : 'done',
      title: 'On my way',
      meta: `${t.left} · ETA ${t.eta} shared`,
    },
    {
      state: onMyWay ? 'upcoming' : locationOff ? 'current' : 'done',
      title: 'Arrived',
      meta: onMyWay
        ? 'Confirmed by your location'
        : locationOff
          ? 'Location is off · confirm you’re here'
          : `${t.arrived} · location confirmed`,
    },
    {
      state: arrived && !cantGetIn ? 'current' : 'upcoming',
      title: 'In progress',
      meta: arrived && !cantGetIn ? `Started ${t.started}` : 'Starts when you begin work',
    },
    { state: 'upcoming', title: 'Complete the job', meta: 'Photos, checklist, invoice' },
  ];

  const timeline = (
    <ol className="hc-v13-timeline" aria-label="Job status">
      {steps.map((s) => (
        <TimelineStep key={s.title} state={s.state} title={s.title} meta={s.meta} />
      ))}
    </ol>
  );
  const stepAction = onMyWay ? (
    <Button variant="secondary" onClick={() => setScreenState('default')}>
      I’ve arrived
    </Button>
  ) : locationOff ? (
    <Button variant="secondary" onClick={() => setScreenState('default')}>
      Confirm arrival
    </Button>
  ) : null;

  const technicianBanner = technician && (
    <Banner tone="info" title="Luis R. is doing this job">
      A different technician from your crew. The homeowner sees their name and photo before arrival.
    </Banner>
  );
  const etaBanner = etaShared && (
    <Banner tone="success" title={`New ETA shared · ${eta}`}>
      Over 30 minutes late, so the homeowner is offered a reschedule on their job tracker.
    </Banner>
  );
  const waitBanner = waiting && (
    <Banner tone="warning" title={`Waiting until ${t.waitUntil}`}>
      If no one lets you in by then, your $79 trip fee applies, as disclosed at booking, and the agent rebooks.
    </Banner>
  );

  const lateCard = (
    <ProCard title="Running late">
      <Input label="New ETA" required placeholder={`e.g. ${t.late}`} value={eta} onValueChange={setEta} />
      <Select label="Reason" hideLabel placeholder="Reason" options={REASONS} value={reason} onValueChange={setReason} />
      <p className="hc-small hc-muted">Over 30 minutes late, the homeowner is offered a reschedule.</p>
      <div className="hc-pro-buttons">
        <Button variant="secondary" disabled={etaShared || !eta.trim()} onClick={() => setEtaShared(true)}>
          {etaShared ? 'ETA shared' : 'Share new ETA'}
        </Button>
      </div>
    </ProCard>
  );
  const cantCard = (
    <ProCard title="Can’t get in">
      <p className="hc-small hc-muted">
        Wait 15 minutes. After that your trip fee applies, as disclosed at booking, and the agent rebooks.
      </p>
      <div className="hc-pro-buttons">
        <Button variant="secondary" disabled={waiting} onClick={() => setWaiting(true)}>
          {waiting ? 'Wait started' : 'Start 15-minute wait'}
        </Button>
        {waiting && (
          <Button variant="tertiary" onClick={() => setWaiting(false)}>
            I got in
          </Button>
        )}
      </div>
    </ProCard>
  );
  const safety = (
    <Link className="hc-v13-link hc-focus-ring hc-medium-semibold hc-v13-link--danger" to={to('V28', 'via=onsite')}>
      Report a safety issue
    </Link>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active="jobs"
        appTitle={j.title}
        onBack={() => navigate(to('V12'))}
        bottom={<BottomActions primaryLabel="Complete job" primaryDisabled={!arrived} onPrimary={() => navigate(to('V14'))} />}
      >
        <h1 className="hc-visually-hidden">On site · {lower}</h1>
        {technicianBanner}
        {etaBanner}
        {waitBanner}
        {timeline}
        {stepAction}
        <div className="hc-pro-buttons hc-v13-pair">
          <Button variant="secondary" onClick={() => navigate(to('V33'))}>
            Parts needed
          </Button>
          <Button variant="secondary" aria-expanded={lateOpen} onClick={() => setLateOpen((o) => !o)}>
            Running late
          </Button>
        </div>
        {lateOpen && lateCard}
        <button type="button" className="hc-v13-link hc-focus-ring hc-medium-semibold" aria-expanded={cantOpen} onClick={() => setCantOpen((o) => !o)}>
          I can’t get in
        </button>
        {cantOpen && cantCard}
        {safety}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="jobs"
      title={`On site · ${lower}`}
      subtitle={`${j.address} · the homeowner sees each status on their job tracker`}
      breadcrumb={
        <ConsoleBreadcrumb
          parent="Jobs"
          parentTo={jobs}
          trail={[{ label: j.title, to: to('V12') }]}
          current="On site"
        />
      }
      actions={
        <>
          <Button variant="secondary" onClick={() => navigate(to('V33'))}>
            Parts needed
          </Button>
          <Button disabled={!arrived} onClick={() => navigate(to('V14'))}>
            Complete job
          </Button>
        </>
      }
    >
      {technicianBanner}
      {etaBanner}
      {waitBanner}
      <ProCols>
        <ProCol>
          <ProCard title="Status">
            {timeline}
            {stepAction}
          </ProCard>
          {safety}
        </ProCol>
        <ProCol>
          {lateCard}
          {cantCard}
        </ProCol>
      </ProCols>
    </ProAppWebPage>
  );
}
