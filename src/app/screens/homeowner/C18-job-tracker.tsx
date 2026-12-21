import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { screenPath } from '../../prototype/journeys';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ChangeOrderCard } from '../../../components/ChangeOrderCard/ChangeOrderCard';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { MetricRow } from '../../../components/MetricRow/MetricRow';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { TimelineStep, type TimelineStepState } from '../../../components/TimelineStep/TimelineStep';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { DialogClose, focusOnMount } from '../../shells/DialogClose';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { playJobDay } from '../../messages/store';
import { openConvoDock } from '../../messages/dockStore';
import type { ScreenProps } from '../registry';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Input } from '../../../components/Input/Input';
import { Upload } from '../../../components/Upload/Upload';
import { clearRepairAnswer, setRepairAnswer, useRepairAnswers } from '../../prototype/tenantConfirmations';
import { OTHER_JOBS, reports } from './_jobs';
import { useDemoActions } from '../../prototype/DemoTools';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { cancelTenantRequest, getTenantRequest, REQUEST_BOOKING, updateTenantRequest, useTenantRequests, type RequestFrom } from '../../prototype/tenantRequests';
import { useTenantBack } from './_tenant-back';
import { PRO_INFO } from './_property-alerts-vendors';
import { TENANT_JOB_DETAILS, type BidStatus, type TenantJobDetails } from './_tenant-job-details';
import { groupTone, isRequest, OWNER_DIY_JOBS, OWNER_PAST_JOBS, ownerWording, personaTenant, tenantJobList, type TenantJob } from './_tenant-jobs';
import './C18-job-tracker.css';
import { useCompanyName } from '../../prototype/portfolio';
import { Card } from '../../../components/Card/Card';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { plural } from '../../format';
import { getOwnerJob, type OwnerJob } from '../../prototype/ownerJobs';
import { useNewUser } from '../../prototype/newUser';
import { EditProjectDialog } from './_project-dialog';
import { saveProjectEdit, useProjectEdits } from './_project-edits';
import { NotesPopup, RecordNotes } from './_record-notes';
import { readExtras } from './_task-attachments';
import { PriorityMark } from './_task-fields';
import { dayLabel } from './_tasks';

/*
 * C18 Job tracker — Figma batch B4 (33:6).
 * Homeowner: J1 Job in progress step 2 (mobile 217:30955, web 217:31621) and Emergency step 2 (218:16083 / 218:16498, same frame).
 * Tenant: "Job tracker (tenant, status only)" J1 Tenant step 6 (272:34412 / 272:35524).
 * Branch states (?state=…): late (231:25599 / 242:17076), cancel-ask (231:25764, sheet), cancel-rebook (231:25925 / 242:17564),
 * change-order (231:26067 / 242:18084, dialog; also opens from Approve); tenant: costs (271:14297 / 271:14617).
 * Review change: work-done (no Figma frame): the pro marked the work done, and Check the work opens sign-off (C20).
 */

type Branch = 'default' | 'late' | 'cancel-ask' | 'cancel-rebook' | 'change-order' | 'costs' | 'work-done';
const BRANCHES: Branch[] = ['late', 'cancel-ask', 'cancel-rebook', 'change-order', 'costs', 'work-done'];

type Step = { state: TimelineStepState; title: string; meta?: string };

const MOBILE_STEPS: Step[] = [
  { state: 'done', title: 'Booked', meta: 'Mon, Nov 10, 9:20 AM' },
  { state: 'done', title: 'Arrived', meta: '9:41 AM' },
  { state: 'current', title: 'In progress', meta: 'Started 9:50 AM' },
  { state: 'upcoming', title: 'Completed', meta: 'You’ll check the work and sign off' },
];

const WEB_STEPS: Step[] = [
  { state: 'done', title: 'Booked', meta: 'Mon, Nov 10, 9:20 AM · $189 held' },
  { state: 'done', title: 'Pro on the way', meta: 'Left at 9:05 AM' },
  { state: 'done', title: 'Arrived', meta: '9:41 AM' },
  { state: 'current', title: 'In progress', meta: 'Started 9:50 AM' },
  { state: 'upcoming', title: 'Parts needed', meta: 'Only if a part has to be ordered' },
  { state: 'upcoming', title: 'Completed', meta: 'You’ll check the work and sign off' },
];

/** Tenant timeline; the landlord step names the saved business name (Settings › Business name) */
const tenantSteps = (company: string): Step[] => [
  { state: 'done', title: 'Reported', meta: 'Nov 8 · you' },
  { state: 'done', title: 'Approved by landlord', meta: `Nov 9 · ${company}` },
  { state: 'current', title: 'Scheduled', meta: 'Thu Nov 13, 8–10 AM · Bluequail Air' },
  { state: 'upcoming', title: 'In progress' },
  { state: 'upcoming', title: 'Done', meta: 'You confirm the work is complete' },
];

/** Review change: the work-done state's timeline: every step done, Completed is now (checking the work) */
const workDoneSteps = (steps: Step[]): Step[] =>
  steps.map((s): Step =>
    s.title === 'Completed'
      ? { ...s, state: 'current', meta: 'Marked done at 11:20 AM · check the work and sign off' }
      : s.title === 'Parts needed'
        ? { ...s, state: 'done', meta: 'Not needed' }
        : s.state === 'current'
          ? { ...s, state: 'done', meta: '9:50–11:20 AM' }
          : s,
  );

/**
 * Review change: a job just booked at checkout (Review & book, C17, a saved job with ?job=<id>) starts at Booked: booked
 * today with the hold, then each step still to come, the first on the booked visit time
 */
const bookedSteps = (j: OwnerJob, held: string, web: boolean): Step[] => [
  { state: 'current', title: 'Booked', meta: web ? `Today · ${held} held` : 'Today' },
  ...(web ? [{ state: 'upcoming' as const, title: 'Pro on the way', meta: j.visit ?? '' }] : []),
  { state: 'upcoming', title: 'Arrived', meta: web ? undefined : j.visit },
  { state: 'upcoming', title: 'In progress' },
  ...(web ? [{ state: 'upcoming' as const, title: 'Parts needed', meta: 'Only if a part has to be ordered' }] : []),
  { state: 'upcoming', title: 'Completed', meta: 'You’ll check the work and sign off' },
];

function Timeline({ steps }: { steps: Step[] }) {
  return (
    <ol className="hc-c18-timeline">
      {steps.map((s) => (
        <TimelineStep key={s.title} state={s.state} title={s.title} meta={s.meta} />
      ))}
    </ol>
  );
}

function useBranch(): [Branch, (b: Branch) => void] {
  const [params] = useSearchParams();
  const raw = params.get('state') as Branch | null;
  return useState<Branch>(raw && BRANCHES.includes(raw) ? raw : 'default');
}

export default function JobTracker({ variant }: ScreenProps) {
  if (variant === 'Job tracker (tenant, status only)') return <TenantJobTracker />;
  return <HomeownerJobRoute />;
}

/**
 * Review change: a homeowner opening a job from Home or My jobs (?job=<id>) gets that job's details page
 * (OwnerJobDetailsPage, below); without ?job it's the sample AC repair page (J1 Job in progress step 2, its states).
 */
function HomeownerJobRoute() {
  const [params] = useSearchParams();
  const { persona } = useTenantInvite();
  const id = params.get('job');
  // Review change: the homeowner's own DIY jobs too (a finished one opens here), and their older past jobs
  const job = id ? [...tenantJobList(persona), ...OWNER_DIY_JOBS, ...OWNER_PAST_JOBS].find((j) => j.id === id) : undefined;
  if (job) return <OwnerJobDetailsPage key={job.id} job={ownerWording(job)} openedFrom={params.get('from') === 'home' ? 'home' : 'jobs'} />;
  // Review change: a job booked at checkout (prototype/ownerJobs.ts) opens the tracker at Booked
  const saved = getOwnerJob(id);
  return <HomeownerJobTracker key={saved?.id} booked={saved?.tracker ? saved : undefined} />;
}

/* ---------------------------------------------------------------- homeowner */

function HomeownerJobTracker({ booked }: { booked?: OwnerJob }) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [branch, setBranch] = useBranch();
  // Review change: work-done: the pro marked the job done (the change order was approved, $374), so the tracker leads to
  // sign-off (C20 Check the work and sign off)
  const workDone = branch === 'work-done';
  const [order, setOrder] = useState<'pending' | 'approved' | 'declined'>(workDone ? 'approved' : 'pending');
  const checkWork = () => flow.go('C20', '?from=tracker');
  // Review change: a just-booked job has its own pro, time and hold ($175 out of network), and no change order yet
  const bookedHeld = booked?.proId === 'ocotillo' ? '$175' : '$189';
  const proName = booked?.proName ?? 'Zephyrline HVAC';
  const mobileSteps = booked ? bookedSteps(booked, bookedHeld, false) : workDone ? workDoneSteps(MOBILE_STEPS) : MOBILE_STEPS;
  const webSteps = booked ? bookedSteps(booked, bookedHeld, true) : workDone ? workDoneSteps(WEB_STEPS) : WEB_STEPS;

  const banner =
    branch === 'late' ? (
      <Banner tone="warning" title="Running about 35 minutes late">
        Zephyrline HVAC’s new ETA is 9:45 AM. Want your agent to reschedule instead?
      </Banner>
    ) : workDone ? (
      <Banner tone="success" title="Zephyrline HVAC marked the work done">
        Check the photos and checklist, then sign off. Your $374 stays on hold until you do.
      </Banner>
    ) : branch === 'cancel-rebook' ? (
      <Banner tone="success" title="Rebooked automatically">
        Zephyrline HVAC cancelled. Within your spend rules, your agent booked Mesa Comfort Co. for $235, Fri 8–10 AM. You can
        cancel free until Thu 8 AM.
      </Banner>
    ) : null;

  const changeOrder =
    order === 'pending' && !booked ? (
      <ChangeOrderCard
        meta="From the pro · 10:05 AM"
        title="Replace the run capacitor (+$185)"
        body="The capacitor is failing. New total $374. Your payment hold goes up to match, and it still needs your OK."
        onApprove={() => setBranch('change-order')}
        onDecline={() => setOrder('declined')}
      />
    ) : null;

  const closeOverlay = () => setBranch('default');
  const closeOutside = (e: MouseEvent) => e.target === e.currentTarget && closeOverlay();
  const closeOnEscape = (e: KeyboardEvent) => e.key === 'Escape' && closeOverlay();

  const approveDialog = branch === 'change-order' && (
    // Review change (accessibility): focus moves into the dialog when it opens and Esc closes it
    <div className="hc-c18-overlay hc-c18-overlay--center" onClick={closeOutside} onKeyDown={closeOnEscape}>
      <div ref={focusOnMount} tabIndex={-1} className="hc-c18-dialog" role="dialog" aria-modal="true" aria-labelledby="hc-c18-dialog-title">
        <DialogClose onClick={closeOverlay} />
        <h2 id="hc-c18-dialog-title" className="hc-h4">
          Approve change order: +$86
        </h2>
        <p className="hc-medium hc-muted">
          Run capacitor replacement. The new total, $374, is over your $300 cap, so it needs your OK. Your payment hold updates to
          $374.
        </p>
        <Button
          size="large"
          fullWidth
          onClick={() => {
            setOrder('approved');
            closeOverlay();
          }}
        >
          Approve $374
        </Button>
        <Button size="large" variant="secondary" fullWidth onClick={() => (playJobDay('zephyrline-ac'), openConvoDock('zephyrline', 'zephyrline-ac'))}>
          Ask a question
        </Button>
      </div>
    </div>
  );

  const cancelSheet = branch === 'cancel-ask' && (
    <div
      className={`hc-c18-overlay hc-c18-overlay--${device === 'mobile' ? 'bottom' : 'center'}`}
      onClick={closeOutside}
      onKeyDown={closeOnEscape}
    >
      <div ref={focusOnMount} tabIndex={-1} className="hc-c18-sheet" role="dialog" aria-modal="true" aria-labelledby="hc-c18-sheet-title">
        <span className="hc-c18-sheet__grabber" aria-hidden />
        <DialogClose onClick={closeOverlay} />
        <h2 id="hc-c18-sheet-title" className="hc-h4">
          Zephyrline HVAC cancelled Thu 8–10 AM
        </h2>
        <p className="hc-medium hc-muted">
          You asked to be asked first. Book the next-ranked quote: Mesa Comfort Co., $235, Fri 8–10 AM? It’s within your spend
          rules.
        </p>
        <Button size="large" fullWidth onClick={() => setBranch('cancel-rebook')}>
          Book Mesa Comfort Co.
        </Button>
        <Button size="large" variant="secondary" fullWidth onClick={closeOverlay}>
          Not now
        </Button>
      </div>
    </div>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: booked?.title ?? 'AC repair' }} tab="jobs" className="hc-c18-mobile">
        <div className="hc-c18-stack">
          {banner}
          <p className="hc-small hc-muted">{booked ? `${proName} · ${booked.visit}` : 'Zephyrline HVAC · Thu, Nov 13'}</p>
          <Timeline steps={mobileSteps} />
          {changeOrder}
          {workDone && (
            <Button size="large" fullWidth onClick={checkWork}>
              Check the work
            </Button>
          )}
          <div className="hc-c18-row">
            <Button variant="secondary" onClick={flow.goNext}>
              Message
            </Button>
            <Button variant="secondary" onClick={() => flow.go('C32')}>
              Get help
            </Button>
          </div>
        </div>
        {approveDialog}
        {cancelSheet}
      </MobileShell>
    );
  }

  const held = booked ? bookedHeld : order === 'approved' ? '$374' : order === 'declined' ? '$189' : '$189 (+$185 if you approve)';
  const statusPill = booked ? (
    <StatusPill label="Booked" tone="info" />
  ) : workDone ? (
    <StatusPill label="Work done" tone="success" />
  ) : (
    <StatusPill label="In progress" tone="warning" />
  );

  return (
    <WebShell nav="jobs">
      <div className="hc-web">
        <header className="hc-c18-web__head">
          <h1 className="hc-h2">{booked?.title ?? 'AC repair'}</h1>
          {statusPill}
          {workDone ? <Button onClick={checkWork}>Check the work</Button> : <Button variant="secondary">Cancel project</Button>}
        </header>
        {banner}
        <div className="hc-web__cols">
          <Card className="hc-c18-web__main" padding="large" gap={1}>
            <h2 className="hc-large-bold">Status</h2>
            <Timeline steps={webSteps} />
          </Card>
          <aside className="hc-c18-web__side">
            {changeOrder}
            <Card padding="large" gap={1}>
              <DetailRow label="Pro" value={proName} />
              <DetailRow label="When" value={booked?.visit?.replace(' · ', ', ') ?? 'Thu, Nov 13, 8–10 AM'} />
              <DetailRow label="Held on your card" value={held} />
              <DetailRow label="Who’s home" value="You" actionLabel="Edit" actionDisabled />
            </Card>
            <Button variant="secondary" fullWidth onClick={flow.goNext}>
              Message the pro
            </Button>
          </aside>
        </div>
      </div>
      {approveDialog}
      {cancelSheet}
    </WebShell>
  );
}

/* ---------------------------------------------------------------- tenant */

function TenantJobTracker() {
  const [params] = useSearchParams();
  const { persona } = useTenantInvite();
  // Re-render when a request is sent, approved or cancelled, or the tenant answers "Is it fixed?"
  useTenantRequests(persona.tenantId);
  useRepairAnswers();
  // Review change: any job on the tenant's Jobs or Home (?job=<id>), or a request just sent (?request=<id>)
  const id = params.get('job') ?? params.get('request');
  const job = id ? tenantJobList(persona).find((j) => j.id === id) : undefined;
  // The page you opened it from (?from=) sets the breadcrumb and nav; otherwise where the report was started
  const fromParam = params.get('from');
  const request = getTenantRequest(id);
  const from: RequestFrom = fromParam === 'jobs' || fromParam === 'agent' || fromParam === 'home' ? fromParam : request?.from ?? 'jobs';
  if (job) return <TenantJobDetailsPage job={job} openedFrom={from} />;
  // Review change: the new tenant has only what they reported. Opened without a job (the journey step), they see their
  // latest report, or, with none, an empty state with Report an issue. They used to see the sample "Bedroom AC not
  // cooling" job (reported Nov 8 by you, approved by the landlord, Bluequail Air booked).
  if (persona.tenantId === 'new-tenant') {
    const latest = tenantJobList(persona)[0];
    return latest ? <TenantJobDetailsPage job={latest} openedFrom={from} /> : <TenantNoJobs />;
  }
  return <TenantSampleTracker />;
}

/** The new tenant hasn't reported anything yet (Jobs says the same) */
function TenantNoJobs() {
  const { device } = usePrototype();
  const flow = useFlow();
  const empty = (
    <StateBlock
      title="No projects yet"
      body="Issues you report and the visits for them show up here."
      actionLabel="Report an issue"
      onAction={() => flow.go('C13')}
    />
  );
  if (device === 'mobile') {
    return (
      <MobileShell role="tenant" tab="jobs" header={{ title: 'Project', onBack: () => flow.go('C40') }}>
        {empty}
      </MobileShell>
    );
  }
  return (
    <WebShell role="tenant" nav="jobs">
      <div className="hc-web">
        <ConsoleBreadcrumb parent="Projects" parentTo={screenPath('C40')} current="Project" />
        <h1 className="hc-h2">Project</h1>
        {empty}
      </div>
    </WebShell>
  );
}

const REQUEST_FROM = {
  jobs: { label: 'Projects', code: 'C40', nav: 'jobs' },
  agent: { label: 'Agent', code: 'C09', nav: 'agent' },
  home: { label: 'Dashboard', code: 'C84', nav: 'home' },
} as const;

/** Upkeep the landlord plans (no report from the tenant): Scheduled → Pro booked → Visit → Done */
const isUpkeep = (job: TenantJob, d: TenantJobDetails) => job.stage === 'planned' || job.stage === 'overdue' || d.reported === 'Planned by your landlord';

/** Where the job is: each step done, current or still to come, from the landlord's stage */
/** Timeline state of step i when step `current` is the one in progress */
const at = (i: number, current: number): TimelineStepState => (i < current ? 'done' : i === current ? 'current' : 'upcoming');
/** Which timeline step a routine upkeep job is on: in the plan, pro booked, visit, done */
const upkeepStep = (stage: string) => (stage === 'planned' || stage === 'overdue' ? 0 : stage === 'scheduled' ? 1 : stage === 'in-progress' || stage === 'needs-access' ? 2 : 3);
/** Which timeline step a reported job is on: 1 approval, 2 quotes, 3 booked, 4 visit, 5 sign-off, 7 done */
const JOB_STEP: Record<string, number> = {
  approval: 1, 'waiting-tenant': 1, quoting: 2, 'quotes-ready': 2, scheduled: 3, 'in-progress': 4, 'needs-access': 4, 'sign-off': 5, disputed: 5,
};
const jobStep = (stage: string) => (Object.hasOwn(JOB_STEP, stage) ? JOB_STEP[stage] : 7);

function statusSteps(job: TenantJob, d: TenantJobDetails, company: string): Step[] {
  const stage = job.stage ?? 'approval';
  const pro = job.vendor ? `${job.vendor} · ${job.next}` : undefined;
  if (stage === 'declined') {
    return [
      { state: 'done', title: 'Reported', meta: `${d.reported} · you` },
      { state: 'done', title: `Not covered by ${company}`, meta: d.reason ?? job.next },
    ];
  }
  if (isUpkeep(job, d)) {
    const current = upkeepStep(stage);
    return [
      { state: at(0, current), title: `Scheduled by ${company}`, meta: stage === 'planned' || stage === 'overdue' ? job.next : 'Routine upkeep' },
      { state: at(1, current), title: 'Pro booked', meta: pro },
      { state: at(2, current), title: 'Visit', meta: stage === 'needs-access' ? 'Visit missed: the pro needs access' : 'You get an entry notice before anyone comes' },
      { state: current >= 3 ? 'done' : 'upcoming', title: 'Done', meta: current >= 3 ? job.next : undefined },
    ];
  }
  const current = jobStep(stage);
  const steps: Step[] = [
    { state: 'done', title: 'Reported', meta: `${d.reported} · you` },
    stage === 'waiting-tenant'
      ? { state: 'current', title: 'Waiting on you', meta: 'Your landlord asked for a photo' }
      : { state: at(1, current), title: `With ${company}`, meta: current === 1 ? 'They usually reply within 1 business day. We’ll notify you.' : 'Approved' },
    { state: at(2, current), title: 'Getting bids', meta: d.bidsDue ? `Bids due ${d.bidsDue}` : undefined },
    { state: at(3, current), title: 'Pro booked', meta: pro },
    {
      state: at(4, current),
      title: 'Visit',
      meta: stage === 'needs-access' ? 'Visit missed: the pro needs access' : stage === 'in-progress' ? job.next : 'You get an entry notice before anyone comes',
    },
    {
      state: at(5, current),
      title: stage === 'disputed' ? 'Being sorted out' : 'Confirm it’s fixed',
      meta: job.answer === 'fixed' ? 'Confirmed by you today' : current === 5 && stage === 'sign-off' ? 'Waiting for you: is it fixed?' : current === 5 ? job.next : undefined,
    },
    { state: current >= 6 ? 'done' : 'upcoming', title: 'Fixed', meta: current >= 6 ? (job.answer === 'fixed' ? 'Today' : job.next) : undefined },
  ];
  // Review change: the tenant said it's not fixed: that step is answered, and the pro is asked back
  if (job.answer === 'problem') {
    steps.splice(5, 1, { state: 'done', title: 'You said it’s not fixed', meta: job.answerNote ? `“${job.answerNote}”` : 'Today' }, { state: 'current', title: 'Pro coming back', meta: `${company} asks the pro to come back` });
  }
  return steps;
}

const BID_STATUS: Record<BidStatus, { label: string; tone: 'info' | 'neutral' | 'success' }> = {
  in: { label: 'Bid in', tone: 'info' },
  waiting: { label: 'Waiting', tone: 'neutral' },
  chosen: { label: 'Chosen', tone: 'success' },
  'not-chosen': { label: 'Not chosen', tone: 'neutral' },
};

/** "HVAC · ★ 4.8 · 602-555-0152" */
const proLine = (name: string, extra?: string) => {
  const info = PRO_INFO[name];
  return [info?.trade, info?.rating ? `★ ${info.rating}` : null, extra].filter(Boolean).join(' · ');
};

/**
 * Review change: "Did this fix it?" (the Figma tenant "Confirm the repair" step, on the job page). Yes, it's fixed: an
 * optional private note, then the job is Done. Still a problem: what's wrong (required) and an optional photo; the job
 * goes back to the landlord as "Still a problem".
 */
/** The compact cards on the job pages */
const COMPACT = { className: 'hc-c18-card--compact', padding: 'large', gap: 1 } as const;

/** The pill and one line of status under a job's title */
function StatusLine({ pill, text, small }: { pill: ReactNode; text: string; small?: boolean }) {
  return (
    <div className="hc-c18-request__status">
      {pill}
      <span className={small ? 'hc-small hc-muted' : 'hc-medium hc-muted'}>{text}</span>
    </div>
  );
}

/** The pros who bid on a job and where each stands; the owner's page also shows each quote's price */
function BidList({ bids, price }: { bids: { pro: string; status: BidStatus; opening?: string }[]; price?: (pro: string, status: BidStatus) => string | undefined }) {
  return (
    <div className="hc-c18-bids">
      {bids.map((b) => (
        <div key={b.pro} className="hc-c18-bid">
          <div className="hc-c18-bid__text">
            <span className="hc-medium-semibold">{b.pro}</span>
            <span className="hc-small hc-muted">{proLine(b.pro, b.opening ? (b.status === 'chosen' ? b.opening : `Can come ${b.opening}`) : undefined)}</span>
          </div>
          {price?.(b.pro, b.status) && <span className="hc-medium-semibold">{price(b.pro, b.status)}</span>}
          <StatusPill label={BID_STATUS[b.status].label} tone={BID_STATUS[b.status].tone} />
        </div>
      ))}
    </div>
  );
}

/** The pro and the visit, or who did the work once the job is closed */
function VisitCard({ pro, closed, when }: { pro: string; closed: boolean; when: string }) {
  return (
    <Card {...COMPACT}>
      <h2 className="hc-large-bold">{closed ? 'Who did the work' : 'Visit'}</h2>
      <DetailRow label="Pro" value={pro} />
      <DetailRow label="Contact" value={proLine(pro, PRO_INFO[pro]?.phone) || '—'} />
      <DetailRow label={closed ? 'When' : 'Visit'} value={when} />
    </Card>
  );
}

function RepairCheck({ jobId, pro, when, work, company }: { jobId: string; pro: string; when: string; work?: string; company: string }) {
  const [choice, setChoice] = useState<'fixed' | 'problem' | null>(null);
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<File[] | null>(null);
  const missing = choice === 'problem' && !note.trim();
  const save = () => {
    if (!choice || missing) return;
    setRepairAnswer(jobId, { result: choice, note: note.trim() + (photos ? ` (${plural(photos.length, 'photo')})` : '') });
  };
  return (
    <Card className="hc-c18-confirm" padding="large" gap={1} aria-labelledby="hc-c18-confirm-title">
      <h2 id="hc-c18-confirm-title" className="hc-large-bold">
        Did this fix it?
      </h2>
      <p className="hc-medium">
        {/^done /i.test(when) ? `${pro} finished the work ${when.slice(5)}` : `${pro} marked the work done`}
        {work ? `: ${work.charAt(0).toLowerCase()}${work.slice(1)}.` : '.'} Only you can confirm it, since you reported it.
      </p>
      <div className="hc-c18-confirm__choices" role="radiogroup" aria-label="Is it fixed?">
        <Button variant={choice === 'fixed' ? 'primary' : 'secondary'} role="radio" aria-checked={choice === 'fixed'} onClick={() => setChoice('fixed')}>
          Yes, it’s fixed
        </Button>
        <Button variant={choice === 'problem' ? 'primary' : 'secondary'} role="radio" aria-checked={choice === 'problem'} onClick={() => setChoice('problem')}>
          Still a problem
        </Button>
      </div>
      {choice === 'fixed' && (
        <Input
          type="multiline"
          rows={2}
          label="Private note to your landlord"
          placeholder="e.g. Tech was on time and cleaned up"
          helper="Only your landlord sees this"
          value={note}
          onValueChange={setNote}
        />
      )}
      {choice === 'problem' && (
        <>
          <Input
            type="multiline"
            rows={2}
            label="What’s still wrong?" required
            placeholder="e.g. It still drips when the tap is off"
            value={note}
            onValueChange={setNote}
            error={missing ? 'Tell your landlord what’s still wrong' : undefined}
          />
          {photos ? (
            <Upload state="done" fileName={photos[0].name} meta={`${plural(photos.length, 'file')}`} onReplace={() => setPhotos(null)} />
          ) : (
            <Upload accept="image/*,video/*" multiple hint="Add a photo or video" onFiles={setPhotos} />
          )}
        </>
      )}
      {choice && (
        <div>
          <Button onClick={save} disabled={missing}>
            {choice === 'fixed' ? 'Confirm it’s fixed' : `Send to ${company}`}
          </Button>
        </div>
      )}
    </Card>
  );
}

/**
 * Review change: a job's details page, for every job on the tenant's Jobs and Home (and a request just sent): what was
 * reported (the same fields as Report an issue), where the job is (status steps), the bids (pro, bid in / chosen,
 * rating, earliest opening: never a price), the visit and how a pro gets in. A request still with the landlord can be
 * cancelled; prototype shortcuts → Landlord approves books a pro.
 */
function TenantJobDetailsPage({ job, openedFrom }: { job: TenantJob; openedFrom: RequestFrom }) {
  const company = useCompanyName();
  const { device } = usePrototype();
  const navigate = useNavigate();
  const { persona } = useTenantInvite();
  const request = isRequest(job) ? getTenantRequest(job.id) : undefined;
  const me = personaTenant(persona);
  const stage = job.stage ?? 'approval';
  useDemoActions(request && request.stage === 'sent' ? [{ label: 'Landlord approves', onClick: () => updateTenantRequest(request.id, { stage: 'booked' }) }] : []);
  const from = REQUEST_FROM[openedFrom];
  // Review change: opened from a later page of Jobs' Past jobs (?past=), Back and the breadcrumb return to that page
  const [params] = useSearchParams();
  const pastPage = params.get('past') ? `?past=${params.get('past')}` : '';
  const backTo = () => navigate(`${screenPath(from.code)}${pastPage}`);
  const cancel =
    request && request.stage === 'sent'
      ? () => {
          cancelTenantRequest(request.id);
          navigate(screenPath(from.code), { replace: true });
        }
      : undefined;

  const d: TenantJobDetails = request
    ? {
        description: request.description,
        room: request.room,
        category: request.category,
        attachments: request.attachments,
        reported: 'Just now',
        bids: request.stage === 'booked' ? [{ pro: REQUEST_BOOKING.pro, status: 'chosen', opening: REQUEST_BOOKING.visit }] : undefined,
      }
    : TENANT_JOB_DETAILS[job.id] ?? {
        description: job.title,
        room: '—',
        category: (job.vendor && PRO_INFO[job.vendor]?.trade) || 'General',
        attachments: 'None',
        reported: '—',
      };
  const closed = job.kind === 'closed';
  const upkeep = isUpkeep(job, d);

  // Review change: "Did this fix it?" for the tenant who reported the job, once the pro marks it done (Confirm it's fixed)
  const askConfirm = stage === 'sign-off' && !job.answer && !upkeep;
  const work = OTHER_JOBS.find((o) => o.id === job.id)?.facts.find(([label]) => label === 'Work')?.[1];
  const confirmCard = askConfirm ? (
    <RepairCheck jobId={job.id} pro={job.vendor ?? 'The pro'} when={job.next} work={work} company={company} />
  ) : job.answer ? (
    <Banner tone={job.answer === 'fixed' ? 'success' : 'warning'} title={job.answer === 'fixed' ? 'You confirmed it’s fixed' : `You told ${company} it’s not fixed`}>
      {job.answer === 'fixed'
        ? `Thanks. ${company} can close the project.${job.answerNote ? ` Your note: “${job.answerNote}”` : ''}`
        : `They’ll ask the pro to come back. Your note: “${job.answerNote}”`}{' '}
      <button type="button" className="hc-c18-undo" onClick={() => clearRepairAnswer(job.id)}>
        Undo
      </button>
    </Banner>
  ) : null;

  const pill = <StatusPill label={job.status} tone={groupTone(job)} />;
  const summary = request && request.stage === 'sent' ? `Sent to ${company} just now` : job.next;

  const reported = (
    <Card {...COMPACT}>
      <h2 className="hc-large-bold">{upkeep ? 'About this project' : 'What was reported'}</h2>
      <DetailRow label={upkeep ? 'Project' : 'What’s wrong'} value={d.description || '—'} />
      {d.room && d.room !== '—' && <DetailRow label="Room or item" value={d.room} />}
      <DetailRow label="Category" value={d.category} />
      {!upkeep && <DetailRow label="Photos and video" value={d.attachments} />}
      <DetailRow label={upkeep ? 'Set by' : 'Reported'} value={upkeep ? company : d.reported} />
    </Card>
  );

  // Bids: no prices, ever (they stay with the landlord)
  const bids = d.bids ?? (job.vendor && stage !== 'quoting' && stage !== 'quotes-ready' ? [{ pro: job.vendor, status: 'chosen' as const, opening: job.next }] : []);
  const bidsIn = bids.filter((b) => b.status === 'in').length;
  const bidNote =
    stage === 'declined'
      ? 'No bids: your landlord isn’t covering this request.'
      : stage === 'approval' || stage === 'waiting-tenant'
        ? 'No bids yet. Your landlord reviews the request first.'
        : upkeep && !bids.length
          ? 'No bids: routine upkeep. Your landlord books their usual pro.'
          : stage === 'quoting' || stage === 'quotes-ready'
            ? `${bidsIn} of ${bids.length} bids in${d.bidsDue ? ` · due ${d.bidsDue}` : ''}. Your landlord picks the pro.`
            : bids.length
              ? 'Your landlord picked the pro.'
              : 'No bids yet.';
  const bidsCard = (
    <Card {...COMPACT}>
      <h2 className="hc-large-bold">Bids</h2>
      <p className="hc-medium hc-muted">{bidNote}</p>
      {bids.length > 0 && stage !== 'declined' && (
        <BidList bids={bids} />
      )}
      <p className="hc-small hc-muted">Prices stay with your landlord.</p>
    </Card>
  );

  const showVisit = !!job.vendor && ['scheduled', 'in-progress', 'needs-access', 'sign-off', 'done', 'disputed'].includes(stage);
  const visit = showVisit && job.vendor && <VisitCard pro={job.vendor} closed={closed} when={job.when ?? job.next} />;

  const windows = me?.windows && me.windows !== 'Not set yet' ? me.windows : 'Not set yet';
  const entry = me?.entry ?? (persona.tenantId === 'clara' ? 'Allowed · lockbox' : 'Ask me first');
  const access = () => navigate(screenPath('C85'));
  const gettingIn = !closed && (
    <Card {...COMPACT}>
      <h2 className="hc-large-bold">Getting in</h2>
      <DetailRow label="Usual times" value={windows} actionLabel={windows === 'Not set yet' ? 'Set' : 'Edit'} onAction={access} />
      <DetailRow label="Entry when you’re out" value={entry} actionLabel="Edit" onAction={access} />
      {/* Review change: the tenant's note for pros (Access times), sent with the visit details */}
      <DetailRow label="Note for pros" value={me?.proNote || 'None yet'} actionLabel={me?.proNote ? 'Edit' : 'Add'} onAction={access} />
    </Card>
  );
  const note = <Banner tone="info">Status only: your landlord keeps prices private.</Banner>;
  const steps = statusSteps(job, d, company);

  if (device === 'mobile') {
    return (
      <MobileShell
        role="tenant"
        tab={openedFrom === 'home' ? 'home' : openedFrom === 'agent' ? 'agent' : 'jobs'}
        header={{ title: job.title, onBack: backTo }}
        bottom={
          <BottomActions
            primaryLabel={`Back to ${from.label}`}
            onPrimary={backTo}
            secondaryLabel={cancel ? 'Cancel request' : undefined}
            onSecondary={cancel}
          />
        }
      >
        <StatusLine pill={pill} text={summary} small />
        {confirmCard}
        <Timeline steps={steps} />
        {reported}
        {bidsCard}
        {visit}
        {gettingIn}
        {note}
      </MobileShell>
    );
  }

  return (
    <WebShell role="tenant" nav={from.nav}>
      <div className="hc-web">
        <ConsoleBreadcrumb parent={from.label} parentTo={`${screenPath(from.code)}${pastPage}`} current={job.title} />
        <header className="hc-c18-web__head">
          <div className="hc-c18-request__title">
            <h1 className="hc-h2">{job.title}</h1>
            <StatusLine pill={pill} text={summary} />
          </div>
          {cancel && (
            <Button variant="secondary" onClick={cancel}>
              Cancel request
            </Button>
          )}
          <Button onClick={backTo}>Back to {from.label}</Button>
        </header>
        {confirmCard}
        <div className="hc-web__cols">
          <div className="hc-c18-web__tenant-main">
            <Card {...COMPACT}>
              <h2 className="hc-large-bold">Status</h2>
              <Timeline steps={steps} />
            </Card>
            {bidsCard}
          </div>
          <aside className="hc-c18-web__side hc-c18-web__side--fill">
            {reported}
            {visit}
            {gettingIn}
            {note}
          </aside>
        </div>
      </div>
    </WebShell>
  );
}

function TenantSampleTracker() {
  const company = useCompanyName();
  const { device } = usePrototype();
  const [branch] = useBranch();
  const costs = branch === 'costs';
  // Review change: Back returns to where the job was opened (Home, Notifications), not Access times (the journey step before)
  const back = useTenantBack();

  if (device === 'mobile') {
    return (
      <MobileShell role="tenant" tab="jobs" header={{ title: 'Bedroom AC not cooling', onBack: back }}>
        <div className="hc-c18-stack">
          <Timeline steps={costs ? tenantSteps(company).filter((s) => s.title !== 'In progress') : tenantSteps(company)} />
          {costs ? (
            <>
              <MetricRow label="Approved price" value="$265.00" />
              <MetricRow label="Change orders" value="None" />
              <p className="hc-small hc-muted">Read-only. Your landlord pays; quotes aren’t shown.</p>
            </>
          ) : (
            <Banner tone="info">Status only: your landlord keeps prices private.</Banner>
          )}
        </div>
      </MobileShell>
    );
  }

  let side: ReactNode;
  if (costs) {
    side = (
      <Card {...COMPACT}>
        <h2 className="hc-large-bold">Cost</h2>
        <MetricRow label="Approved price" value="$265.00" />
        <MetricRow label="Change orders" value="None" />
        <MetricRow label="Paid by" value={company} />
        <p className="hc-small hc-muted">Read-only. Quote comparisons stay with your landlord (W54).</p>
      </Card>
    );
  } else {
    side = (
      <>
        <Card {...COMPACT}>
          <h2 className="hc-large-bold">Visit</h2>
          <DetailRow label="Vendor" value="Bluequail Air Service" />
          <DetailRow label="Visit" value="Thu Nov 13, 8–10 AM" />
          <DetailRow label="Entry" value="Allowed when you’re out · lockbox" />
          <DetailRow label="Notice" value="Sent Nov 10 (2 days)" />
        </Card>
        <Banner tone="info">Status only: your landlord keeps prices private (W54).</Banner>
      </>
    );
  }

  return (
    <WebShell role="tenant" nav="home">
      <div className="hc-web">
        {/* Review change: breadcrumb back to the tenant Home, where this page is opened from */}
        <ConsoleBreadcrumb parent="Dashboard" parentTo={screenPath('C84')} current="AC repair" />
        <header className="hc-c18-web__head">
          <h1 className="hc-h2">AC repair</h1>
          <StatusPill label="In progress" tone="warning" />
          <Button variant="secondary">Cancel project</Button>
        </header>
        <div className="hc-web__cols">
          <div className="hc-c18-web__tenant-main">
            <Timeline steps={tenantSteps(company)} />
          </div>
          <aside className="hc-c18-web__side hc-c18-web__side--fill">{side}</aside>
        </div>
      </div>
    </WebShell>
  );
}

/* ---------------------------------------------------------------- homeowner job details */

/**
 * Review change: the price each pro quoted, for the homeowner's job details page (the tenant's page never shows prices).
 * Invented sample prices for the jobs that have bids (_tenant-job-details.ts); a bid still waiting has none.
 */
const OWNER_QUOTES: Record<string, Record<string, string>> = {
  ac: { 'Bluequail Air': '$189', 'Desert Air Co.': '$225', 'Zephyrline HVAC': '$249' },
  'window-lock': { 'Copper State Locksmith': '$145' },
  'ra-patio-door': { 'Valley Fix-It': '$180', 'Copper State Locksmith': '$215' },
  'ra-faucet': { 'Sonoran Plumbing Co.': '$125', 'Roadrunner Rooter': '$160' },
  'ra-disposal': { 'Saguaro Appliance Repair': '$120', 'Roadrunner Rooter': '$145' },
  'bath-fan': { 'Copperwick Pipe Co.': '$120', 'Camelback Electric': '$150' },
  '4th-patio-light': { 'Camelback Electric': '$140', 'Mesa Spark Electrical': '$165' },
  '4th-fence': { 'Valley Fix-It': '$240' },
};

/** The homeowner has no landlord: words in the shared job details that name one are reworded for them */
const ownerText = (s: string) =>
  s
    .replace(/ \(set by your landlord\)/, '')
    .replace(/your landlord asked for a photo/, 'your agent asked for a photo')
    .replace(/^Planned by your landlord$/, 'Your care plan');

/** The job's cost lines (estimate, approved, held, paid) from the job's facts, or a report's estimate */
function ownerCosts(job: TenantJob): [string, string][] {
  // Review change: a past job from the homeowner's history has what they paid
  if (job.paid) return [['Paid', job.paid]];
  const other = OTHER_JOBS.find((o) => o.id === job.id);
  if (other) {
    const rows = other.facts.filter(([label]) => ['Estimate', 'Approved up to', 'Approved', 'Cost', 'Paid', 'Payment'].includes(label));
    return rows.length ? rows : other.cost && other.cost !== '—' ? [['Price', other.cost]] : [];
  }
  const report = reports.find((r) => r.id === job.id);
  return report ? [['Estimate', report.estimate]] : [];
}

/** The agent's read on the job ("Loose mount; not urgent; handyman"), when there is one */
const ownerTriage = (job: TenantJob) =>
  OTHER_JOBS.find((o) => o.id === job.id)?.facts.find(([label]) => label === 'Agent triage')?.[1] ?? reports.find((r) => r.id === job.id)?.triage;

/** The price held or paid ("$125"), for Sign off and pay */
const ownerPrice = (job: TenantJob) => (job.paid ?? OTHER_JOBS.find((o) => o.id === job.id)?.cost)?.match(/^\$[\d,]+/)?.[0];

/** Where the job is, in the homeowner's words: they approve, pick the pro and sign off (no landlord) */
function ownerSteps(job: TenantJob, d: TenantJobDetails): Step[] {
  const stage = job.stage ?? 'approval';
  const pro = job.vendor ? `${job.vendor} · ${job.next}` : undefined;
  // Review change: a DIY job: in the care plan, then done by you
  if (job.diy) {
    const done = job.kind === 'closed';
    return [
      { state: 'done', title: 'In your care plan', meta: `Due ${job.diy.due}` },
      { state: done ? 'done' : 'current', title: 'Done by you', meta: done ? job.next : undefined },
    ];
  }
  if (stage === 'declined') {
    return [
      { state: 'done', title: 'Reported', meta: d.reported },
      { state: 'done', title: 'Declined by you', meta: job.next },
    ];
  }
  if (isUpkeep(job, d)) {
    const current = upkeepStep(stage);
    return [
      { state: at(0, current), title: 'In your care plan', meta: stage === 'planned' || stage === 'overdue' ? job.next : 'Routine upkeep' },
      { state: at(1, current), title: 'Pro booked', meta: pro },
      { state: at(2, current), title: 'Visit', meta: stage === 'needs-access' ? 'Visit missed: the pro couldn’t get in' : undefined },
      { state: current >= 3 ? 'done' : 'upcoming', title: 'Done', meta: current >= 3 ? job.next : undefined },
    ];
  }
  const current = jobStep(stage);
  const steps: Step[] = [
    { state: 'done', title: 'Reported', meta: d.reported },
    stage === 'waiting-tenant'
      ? { state: 'current', title: 'Waiting on you', meta: 'Your agent asked for a photo' }
      : { state: at(1, current), title: current === 1 ? 'Needs your OK' : 'Approved by you', meta: current === 1 ? 'Approve it and your agent asks pros for quotes' : undefined },
    { state: at(2, current), title: 'Getting quotes', meta: d.bidsDue ? `Quotes due ${d.bidsDue}` : undefined },
    { state: at(3, current), title: 'Pro booked', meta: pro },
    { state: at(4, current), title: 'Visit', meta: stage === 'needs-access' ? 'Visit missed: the pro couldn’t get in' : stage === 'in-progress' ? job.next : undefined },
    {
      state: at(5, current),
      title: stage === 'disputed' ? 'Being sorted out' : 'Check the work',
      meta: current === 5 && stage === 'sign-off' ? 'Sign off to pay the pro' : current === 5 ? job.next : undefined,
    },
    { state: current >= 6 ? 'done' : 'upcoming', title: 'Paid', meta: current >= 6 ? job.next : undefined },
  ];
  return steps;
}

const OWNER_FROM = {
  home: { label: 'Dashboard', code: 'C08', nav: 'home' },
  jobs: { label: 'My projects', code: 'C40', nav: 'jobs' },
} as const;

/** What the homeowner did on this page this visit: approve or decline, sign off or report a problem */
type OwnerAction = 'approved' | 'declined' | 'signed-off' | 'problem';

/**
 * Review change: a job's details page for the homeowner (C18 ?job=<id>, from Home's Requests and visits or My jobs), in
 * place of the sample AC repair page every row used to open. The same jobs and layout as the tenant's job page, in the
 * homeowner's words: no landlord, prices shown (they pay), and the homeowner approves the job, picks the pro and signs
 * off. Approve / Decline and Sign off / Something's wrong only change this page until you leave it. No "Getting in"
 * card (that's the tenant's access times).
 */
function OwnerJobDetailsPage({ job: sample, openedFrom }: { job: TenantJob; openedFrom: keyof typeof OWNER_FROM }) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [action, setAction] = useState<OwnerAction | null>(null);
  // Review change (Edit Project): Edit on About this project, laid out like Add Task; what's saved shows here and in the lists
  const fresh = useNewUser() === 'homeowner';
  const edit = useProjectEdits()[sample.id];
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState('');
  // The date in the status line ("Due Nov 28"; the plan runs Nov 2026 to Apr 2027) is Needed By; an edited one replaces it
  const dueMatch = /^Due ([A-Z][a-z]{2}) (\d{1,2})\b/.exec(sample.next ?? '');
  const mi = dueMatch ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(dueMatch[1]) : -1;
  const sampleDue = mi >= 0 ? `${mi >= 10 ? 2026 : 2027}-${String(mi + 1).padStart(2, '0')}-${dueMatch![2].padStart(2, '0')}` : '';
  const base: TenantJob = {
    ...sample,
    title: edit?.title || sample.title,
    next: edit?.needBy !== undefined && sampleDue ? (edit.needBy ? `Due ${dayLabel(edit.needBy)}` : 'No date set') : sample.next,
  };
  const from = OWNER_FROM[openedFrom];
  // Review change: opened from a later page of My jobs' Past jobs (?past=), Back and the breadcrumb return to that page
  const [params] = useSearchParams();
  const pastPage = openedFrom === 'jobs' && params.get('past') ? `?past=${params.get('past')}` : '';
  const backTo = () => flow.go(from.code, pastPage || undefined);

  const job: TenantJob =
    action === 'approved'
      ? { ...base, status: 'Getting quotes', stage: 'quoting', kind: 'open', next: 'Approved by you just now' }
      : action === 'declined'
        ? { ...base, status: 'Declined', stage: 'declined', kind: 'closed', next: 'Declined by you just now' }
        : action === 'signed-off'
          ? { ...base, status: 'Done', stage: 'done', kind: 'closed', next: 'Signed off and paid today' }
          : action === 'problem'
            ? { ...base, status: 'Still a problem', next: 'Pro asked to come back' }
            : base;
  const stage = job.stage ?? 'approval';
  const diy = job.diy;
  const raw: TenantJobDetails = diy
    ? { description: diy.work ?? job.title, room: diy.room ?? '—', category: diy.category ?? 'DIY', attachments: 'None', reported: '—' }
    : TENANT_JOB_DETAILS[job.id] ?? {
    description: job.title,
    room: '—',
    category: (job.vendor && PRO_INFO[job.vendor]?.trade) || 'General',
    attachments: 'None',
    reported: '—',
  };
  const told: TenantJobDetails = { ...raw, description: ownerText(raw.description), attachments: ownerText(raw.attachments), reported: ownerText(raw.reported) };
  const d: TenantJobDetails = edit
    ? { ...told, description: edit.description ?? told.description, room: edit.room !== undefined ? edit.room || '—' : told.room, category: edit.category || told.category }
    : told;
  const closed = job.kind === 'closed';
  const upkeep = isUpkeep(job, d);
  const extras = readExtras(edit?.extras);
  const editStart = {
    title: job.title,
    category: d.category,
    priority: edit?.priority ?? 'Normal',
    needBy: edit?.needBy ?? sampleDue,
    room: d.room === '—' ? '' : d.room,
    description: d.description === '—' ? '' : d.description,
    home: edit?.home ?? [],
    extras: edit?.extras ?? '',
  } as const;
  // The rows Edit adds to About this project once they're set
  const editedRows = edit && (
    <>
      {edit.priority && edit.priority !== 'Normal' && (
        <DetailRow label="Priority" value={<span className="hc-c18-priority"><PriorityMark priority={edit.priority} decorative /> {edit.priority}</span>} />
      )}
      {edit.needBy && !sampleDue && <DetailRow label="Needed by" value={dayLabel(edit.needBy, true)} />}
      {!!edit.home?.length && <DetailRow label="You’re home" value={edit.home.join(', ')} />}
      {extras.attachments.length > 0 && <DetailRow label="Files and links" value={extras.attachments.map((a) => a.name).join(', ')} />}
    </>
  );
  const editButton = !closed && (
    <Button variant="secondary" size="small" onClick={() => setEditing(true)}>
      Edit
    </Button>
  );
  const editDialog = editing && (
    <EditProjectDialog
      id={sample.id}
      start={editStart}
      fresh={fresh}
      onDone={(m) => (setEditing(false), setSaved(m))}
      onCancel={() => setEditing(false)}
    />
  );
  const savedNote = saved && (
    <Banner tone="success" onClose={() => setSaved('')}>{saved}</Banner>
  );
  const price = ownerPrice(job);
  const triage = ownerTriage(job);

  const pill = <StatusPill label={job.status} tone={groupTone(job)} />;

  // What needs the homeowner now: approve the job, or sign off the work
  const needsOk = stage === 'approval' && !action;
  const needsSignOff = stage === 'sign-off' && !action;
  const approve = () => setAction('approved');
  const decline = () => setAction('declined');
  const signOff = () => setAction('signed-off');
  const problem = () => setAction('problem');
  const undo = (
    <button type="button" className="hc-c18-undo" onClick={() => setAction(null)}>
      Undo
    </button>
  );
  const done =
    action === 'approved' ? (
      <Banner tone="success" title="Approved">
        Your agent is asking pros near you for quotes. You pick the pro. {undo}
      </Banner>
    ) : action === 'declined' ? (
      <Banner tone="info" title="Declined">
        Nothing is booked and you won’t be charged. {undo}
      </Banner>
    ) : action === 'signed-off' ? (
      <Banner tone="success" title="Signed off">
        {price ? `${price} is paid to ${(job.vendor ?? 'the pro').replace(/\.$/, '')}.` : 'The pro is paid.'} {undo}
      </Banner>
    ) : action === 'problem' ? (
      <Banner tone="warning" title="Sent to the pro">
        The payment stays on hold, and your agent asks the pro to come back. {undo}
      </Banner>
    ) : null;

  // Review change: a DIY job shows what you did, where, and its category
  const reported = diy ? (
    <Card {...COMPACT}>
      <div className="hc-c18-card-head">
        <h2 className="hc-large-bold">What you did</h2>
        {editButton}
      </div>
      <DetailRow label="Work" value={d.description} />
      {d.room !== '—' && <DetailRow label="Room or item" value={d.room} />}
      <DetailRow label="Category" value={d.category} />
      {editedRows}
      <DetailRow label="Done by" value="You (DIY)" />
    </Card>
  ) : (
    <Card {...COMPACT}>
      <div className="hc-c18-card-head">
        <h2 className="hc-large-bold">{upkeep ? 'About this project' : 'What was reported'}</h2>
        {editButton}
      </div>
      <DetailRow label={upkeep ? 'Project' : 'What’s wrong'} value={d.description || '—'} />
      {d.room && d.room !== '—' && <DetailRow label="Room or item" value={d.room} />}
      <DetailRow label="Category" value={d.category} />
      {editedRows}
      {!upkeep && <DetailRow label="Photos and video" value={d.attachments} />}
      {triage && <DetailRow label="Agent’s read" value={triage} />}
      <DetailRow label={upkeep ? 'From' : 'Reported'} value={d.reported} />
    </Card>
  );

  // Cost: what it's expected to cost, what's approved or held, what was paid
  const costs: [string, string][] = diy ? (diy.cost ? [['Cost', diy.cost]] : []) : stage === 'declined' ? [] : ownerCosts(job);
  const costCard = costs.length > 0 && (
    <Card {...COMPACT}>
      <h2 className="hc-large-bold">Cost</h2>
      {costs.map(([label, value]) => (
        <DetailRow key={label} label={label} value={value} />
      ))}
    </Card>
  );

  // Quotes: every pro with their price (the homeowner pays), and Compare quotes while they're coming in
  const quoting = stage === 'quoting' || stage === 'quotes-ready';
  const bids = d.bids ?? (job.vendor && !quoting ? [{ pro: job.vendor, status: 'chosen' as const, opening: job.next }] : []);
  const bidsIn = bids.filter((b) => b.status === 'in').length;
  const quoteNote =
    stage === 'approval' || stage === 'waiting-tenant'
      ? 'No quotes yet. Approve the project and your agent asks pros near you.'
      : action === 'approved'
        ? 'Your agent is asking pros near you. Quotes usually come in within a day.'
        : upkeep && !d.bids
          ? 'Routine upkeep, booked with your usual pro.'
          : quoting
            ? `${bidsIn} of ${bids.length} quotes in${d.bidsDue ? ` · due ${d.bidsDue}` : ''}. You pick the pro.`
            : bids.length
              ? 'You picked the pro.'
              : 'No quotes yet.';
  const quotePrice = (pro: string, status: BidStatus) => OWNER_QUOTES[job.id]?.[pro] ?? (status === 'chosen' ? price : undefined);
  const quotesCard = stage !== 'declined' && !diy && (
    <Card {...COMPACT}>
      <h2 className="hc-large-bold">Quotes</h2>
      <p className="hc-medium hc-muted">{quoteNote}</p>
      {bids.length > 0 && action !== 'approved' && (
        <BidList bids={bids} price={quotePrice} />
      )}
      {quoting && bidsIn > 0 && (
        <Button variant="secondary" onClick={() => flow.go('C14')}>
          Compare quotes
        </Button>
      )}
    </Card>
  );

  const showVisit = !diy && !!job.vendor && ['scheduled', 'in-progress', 'needs-access', 'sign-off', 'done', 'disputed'].includes(stage);
  const visit = showVisit && job.vendor && <VisitCard pro={job.vendor} closed={closed} when={job.when ?? job.next} />;

  // Review change: Notes, as on tasks, rooms and appliances (_record-notes.tsx); the note from Add or Edit Project is the first row
  const noteTarget = { kind: 'project' as const, id: sample.id, name: job.title };
  const noteSeed = { text: extras.notes, onChange: (text: string) => saveProjectEdit(sample.id, { ...edit, extras: JSON.stringify({ ...extras, notes: text }) }) };
  const notesCard = <RecordNotes target={noteTarget} seed={noteSeed} />;
  const notesPopup = <NotesPopup target={noteTarget} seed={noteSeed} />;

  const steps = ownerSteps(job, d);
  const signOffLabel = price ? `Sign off and pay ${price}` : 'Sign off and pay';

  if (device === 'mobile') {
    const bottom = needsOk ? (
      <BottomActions primaryLabel="Approve" onPrimary={approve} secondaryLabel="Decline" onSecondary={decline} />
    ) : needsSignOff ? (
      <BottomActions primaryLabel={signOffLabel} onPrimary={signOff} secondaryLabel="Something’s wrong" onSecondary={problem} />
    ) : (
      <BottomActions primaryLabel={`Back to ${from.label}`} onPrimary={backTo} />
    );
    return (
      <MobileShell tab={from.nav} header={{ title: job.title, onBack: backTo }} bottom={bottom}>
        <StatusLine pill={pill} text={job.next} small />
        {done}
        {savedNote}
        <Timeline steps={steps} />
        {reported}
        {costCard}
        {quotesCard}
        {visit}
        {notesCard}
        {editDialog}
        {notesPopup}
      </MobileShell>
    );
  }

  return (
    <WebShell nav={from.nav}>
      <div className="hc-web">
        <ConsoleBreadcrumb parent={from.label} parentTo={`${screenPath(from.code)}${pastPage}`} current={job.title} />
        <header className="hc-c18-web__head">
          <div className="hc-c18-request__title">
            <h1 className="hc-h2">{job.title}</h1>
            <StatusLine pill={pill} text={job.next} />
          </div>
          {needsOk ? (
            <>
              <Button variant="secondary" onClick={decline}>
                Decline
              </Button>
              <Button onClick={approve}>Approve</Button>
            </>
          ) : needsSignOff ? (
            <>
              <Button variant="secondary" onClick={problem}>
                Something’s wrong
              </Button>
              <Button onClick={signOff}>{signOffLabel}</Button>
            </>
          ) : (
            <Button variant="secondary" onClick={backTo}>
              Back to {from.label}
            </Button>
          )}
        </header>
        {done}
        {savedNote}
        {editDialog}
        <div className="hc-web__cols">
          <div className="hc-c18-web__tenant-main">
            <Card {...COMPACT}>
              <h2 className="hc-large-bold">Status</h2>
              <Timeline steps={steps} />
            </Card>
            {quotesCard}
          </div>
          <aside className="hc-c18-web__side hc-c18-web__side--fill">
            {reported}
            {costCard}
            {visit}
          </aside>
        </div>
        {notesCard}
      </div>
      {notesPopup}
    </WebShell>
  );
}
