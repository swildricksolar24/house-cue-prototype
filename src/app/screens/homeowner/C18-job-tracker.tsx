import { useState, type ReactNode } from 'react';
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
import { DialogClose } from '../../shells/DialogClose';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Input } from '../../../components/Input/Input';
import { Upload } from '../../../components/Upload/Upload';
import { clearRepairAnswer, setRepairAnswer, useRepairAnswers } from '../../prototype/tenantConfirmations';
import { OTHER_JOBS } from './_jobs';
import { useDemoActions } from '../../prototype/DemoTools';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { cancelTenantRequest, getTenantRequest, REQUEST_BOOKING, updateTenantRequest, useTenantRequests, type RequestFrom } from '../../prototype/tenantRequests';
import { useTenantBack } from './_tenant-back';
import { PRO_INFO } from './_property-alerts-vendors';
import { TENANT_JOB_DETAILS, type BidStatus, type TenantJobDetails } from './_tenant-job-details';
import { groupTone, isRequest, personaTenant, tenantJobList, type TenantJob } from './_tenant-jobs';
import './C18-job-tracker.css';
import { useCompanyName } from '../../prototype/portfolio';

/*
 * C18 Job tracker — Figma batch B4 (33:6).
 * Homeowner: J1 Job in progress step 2 (mobile 217:30955, web 217:31621) and Emergency step 2 (218:16083 / 218:16498, same frame).
 * Tenant: "Job tracker (tenant, status only)" J1 Tenant step 6 (272:34412 / 272:35524).
 * Branch states (?state=…): late (231:25599 / 242:17076), cancel-ask (231:25764, sheet), cancel-rebook (231:25925 / 242:17564),
 * change-order (231:26067 / 242:18084, dialog; also opens from Approve); tenant: costs (271:14297 / 271:14617).
 */

type Branch = 'default' | 'late' | 'cancel-ask' | 'cancel-rebook' | 'change-order' | 'costs';
const BRANCHES: Branch[] = ['late', 'cancel-ask', 'cancel-rebook', 'change-order', 'costs'];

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
  return <HomeownerJobTracker />;
}

/* ---------------------------------------------------------------- homeowner */

function HomeownerJobTracker() {
  const { device } = usePrototype();
  const flow = useFlow();
  const [branch, setBranch] = useBranch();
  const [order, setOrder] = useState<'pending' | 'approved' | 'declined'>('pending');

  const banner =
    branch === 'late' ? (
      <Banner tone="warning" title="Running about 35 minutes late">
        Zephyrline HVAC’s new ETA is 9:45 AM. Want your agent to reschedule instead?
      </Banner>
    ) : branch === 'cancel-rebook' ? (
      <Banner tone="success" title="Rebooked automatically">
        Zephyrline HVAC cancelled. Within your spend rules, your agent booked Mesa Comfort Co. for $235, Fri 8–10 AM. You can
        cancel free until Thu 8 AM.
      </Banner>
    ) : null;

  const changeOrder =
    order === 'pending' ? (
      <ChangeOrderCard
        meta="From the pro · 10:05 AM"
        title="Replace the run capacitor (+$185)"
        body="The capacitor is failing. New total $374. Your payment hold goes up to match, and it still needs your OK."
        onApprove={() => setBranch('change-order')}
        onDecline={() => setOrder('declined')}
      />
    ) : null;

  const closeOverlay = () => setBranch('default');

  const approveDialog = branch === 'change-order' && (
    <div className="hc-c18-overlay hc-c18-overlay--center" onClick={closeOverlay}>
      <div
        className="hc-c18-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hc-c18-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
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
        <Button size="large" variant="secondary" fullWidth onClick={() => flow.go('C19')}>
          Ask a question
        </Button>
      </div>
    </div>
  );

  const cancelSheet = branch === 'cancel-ask' && (
    <div className={`hc-c18-overlay hc-c18-overlay--${device === 'mobile' ? 'bottom' : 'center'}`} onClick={closeOverlay}>
      <div
        className="hc-c18-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hc-c18-sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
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
      <MobileShell header={{ title: 'AC repair' }} tab="jobs" className="hc-c18-mobile">
        <div className="hc-c18-stack">
          {banner}
          <p className="hc-small hc-muted">Zephyrline HVAC · Thu, Nov 13</p>
          <Timeline steps={MOBILE_STEPS} />
          {changeOrder}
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

  const held = order === 'approved' ? '$374' : order === 'declined' ? '$189' : '$189 (+$185 if you approve)';

  return (
    <WebShell nav="jobs">
      <div className="hc-c18-web">
        <header className="hc-c18-web__head">
          <h1 className="hc-h2">AC repair</h1>
          <StatusPill label="In progress" tone="warning" />
          <Button variant="secondary">Cancel job</Button>
        </header>
        {banner}
        <div className="hc-c18-web__cols">
          <section className="hc-c18-card hc-c18-web__main">
            <h2 className="hc-large-bold">Status</h2>
            <Timeline steps={WEB_STEPS} />
          </section>
          <aside className="hc-c18-web__side">
            {changeOrder}
            <section className="hc-c18-card">
              <DetailRow label="Pro" value="Zephyrline HVAC" />
              <DetailRow label="When" value="Thu, Nov 13, 8–10 AM" />
              <DetailRow label="Held on your card" value={held} />
              <DetailRow label="Who’s home" value="You" actionLabel="Edit" actionDisabled />
            </section>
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
  return <TenantSampleTracker />;
}

const REQUEST_FROM = {
  jobs: { label: 'Jobs', code: 'C40', nav: 'jobs' },
  agent: { label: 'Agent', code: 'C09', nav: 'agent' },
  home: { label: 'Home', code: 'C84', nav: 'home' },
} as const;

/** Upkeep the landlord plans (no report from the tenant): Scheduled → Pro booked → Visit → Done */
const isUpkeep = (job: TenantJob, d: TenantJobDetails) => job.stage === 'planned' || job.stage === 'overdue' || d.reported === 'Planned by your landlord';

/** Where the job is: each step done, current or still to come, from the landlord's stage */
function statusSteps(job: TenantJob, d: TenantJobDetails, company: string): Step[] {
  const stage = job.stage ?? 'approval';
  const pro = job.vendor ? `${job.vendor} · ${job.next}` : undefined;
  if (stage === 'declined') {
    return [
      { state: 'done', title: 'Reported', meta: `${d.reported} · you` },
      { state: 'done', title: `Not covered by ${company}`, meta: d.reason ?? job.next },
    ];
  }
  const at = (i: number, current: number): TimelineStepState => (i < current ? 'done' : i === current ? 'current' : 'upcoming');
  if (isUpkeep(job, d)) {
    const current = stage === 'planned' || stage === 'overdue' ? 0 : stage === 'scheduled' ? 1 : stage === 'in-progress' || stage === 'needs-access' ? 2 : 3;
    return [
      { state: at(0, current), title: `Scheduled by ${company}`, meta: stage === 'planned' || stage === 'overdue' ? job.next : 'Routine upkeep' },
      { state: at(1, current), title: 'Pro booked', meta: pro },
      { state: at(2, current), title: 'Visit', meta: stage === 'needs-access' ? 'Visit missed: the pro needs access' : 'You get an entry notice before anyone comes' },
      { state: current >= 3 ? 'done' : 'upcoming', title: 'Done', meta: current >= 3 ? job.next : undefined },
    ];
  }
  const current =
    stage === 'approval' || stage === 'waiting-tenant'
      ? 1
      : stage === 'quoting' || stage === 'quotes-ready'
        ? 2
        : stage === 'scheduled'
          ? 3
          : stage === 'in-progress' || stage === 'needs-access'
            ? 4
            : stage === 'sign-off' || stage === 'disputed'
              ? 5
              : 7;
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

/** "HVAC · ★ 4.8 · (602) 555-0152" */
const proLine = (name: string, extra?: string) => {
  const info = PRO_INFO[name];
  return [info?.trade, info?.rating ? `★ ${info.rating}` : null, extra].filter(Boolean).join(' · ');
};

/**
 * Review change: "Did this fix it?" (the Figma tenant "Confirm the repair" step, on the job page). Yes, it's fixed: an
 * optional private note, then the job is Done. Still a problem: what's wrong (required) and an optional photo; the job
 * goes back to the landlord as "Still a problem".
 */
function RepairCheck({ jobId, pro, when, work, company }: { jobId: string; pro: string; when: string; work?: string; company: string }) {
  const [choice, setChoice] = useState<'fixed' | 'problem' | null>(null);
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<File[] | null>(null);
  const missing = choice === 'problem' && !note.trim();
  const save = () => {
    if (!choice || missing) return;
    setRepairAnswer(jobId, { result: choice, note: note.trim() + (photos ? ` (${photos.length} ${photos.length === 1 ? 'photo' : 'photos'})` : '') });
  };
  return (
    <section className="hc-c18-card hc-c18-confirm" aria-labelledby="hc-c18-confirm-title">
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
          label="Private note to your landlord (optional)"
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
            label="What’s still wrong?"
            placeholder="e.g. It still drips when the tap is off"
            value={note}
            onValueChange={setNote}
            error={missing ? 'Tell your landlord what’s still wrong' : undefined}
          />
          {photos ? (
            <Upload state="done" fileName={photos[0].name} meta={`${photos.length} ${photos.length === 1 ? 'file' : 'files'}`} onReplace={() => setPhotos(null)} />
          ) : (
            <Upload accept="image/*,video/*" multiple hint="Add a photo or video (optional)" onFiles={setPhotos} />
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
    </section>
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
  const backTo = () => navigate(screenPath(from.code));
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
        ? `Thanks. ${company} can close the job.${job.answerNote ? ` Your note: “${job.answerNote}”` : ''}`
        : `They’ll ask the pro to come back. Your note: “${job.answerNote}”`}{' '}
      <button type="button" className="hc-c18-undo" onClick={() => clearRepairAnswer(job.id)}>
        Undo
      </button>
    </Banner>
  ) : null;

  const pill = <StatusPill label={job.status} tone={groupTone(job)} />;
  const summary = request && request.stage === 'sent' ? `Sent to ${company} just now` : job.next;

  const reported = (
    <section className="hc-c18-card hc-c18-card--compact">
      <h2 className="hc-large-bold">{upkeep ? 'About this job' : 'What was reported'}</h2>
      <DetailRow label={upkeep ? 'Job' : 'What’s wrong'} value={d.description || '—'} />
      {d.room && d.room !== '—' && <DetailRow label="Room or item" value={d.room} />}
      <DetailRow label="Category" value={d.category} />
      {!upkeep && <DetailRow label="Photos and video" value={d.attachments} />}
      <DetailRow label={upkeep ? 'Set by' : 'Reported'} value={upkeep ? company : d.reported} />
    </section>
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
    <section className="hc-c18-card hc-c18-card--compact">
      <h2 className="hc-large-bold">Bids</h2>
      <p className="hc-medium hc-muted">{bidNote}</p>
      {bids.length > 0 && stage !== 'declined' && (
        <div className="hc-c18-bids">
          {bids.map((b) => (
            <div key={b.pro} className="hc-c18-bid">
              <div className="hc-c18-bid__text">
                <span className="hc-medium-semibold">{b.pro}</span>
                <span className="hc-small hc-muted">{proLine(b.pro, b.opening ? (b.status === 'chosen' ? b.opening : `Can come ${b.opening}`) : undefined)}</span>
              </div>
              <StatusPill label={BID_STATUS[b.status].label} tone={BID_STATUS[b.status].tone} />
            </div>
          ))}
        </div>
      )}
      <p className="hc-small hc-muted">Prices stay with your landlord.</p>
    </section>
  );

  const showVisit = !!job.vendor && ['scheduled', 'in-progress', 'needs-access', 'sign-off', 'done', 'disputed'].includes(stage);
  const visit = showVisit && job.vendor && (
    <section className="hc-c18-card hc-c18-card--compact">
      <h2 className="hc-large-bold">{closed ? 'Who did the work' : 'Visit'}</h2>
      <DetailRow label="Pro" value={job.vendor} />
      <DetailRow label="Contact" value={proLine(job.vendor, PRO_INFO[job.vendor]?.phone) || '—'} />
      <DetailRow label={closed ? 'When' : 'Visit'} value={job.when ?? job.next} />
    </section>
  );

  const windows = me?.windows && me.windows !== 'Not set yet' ? me.windows : 'Not set yet';
  const entry = me?.entry ?? (persona.tenantId === 'clara' ? 'Allowed · lockbox' : 'Ask me first');
  const access = () => navigate(screenPath('C85'));
  const gettingIn = !closed && (
    <section className="hc-c18-card hc-c18-card--compact">
      <h2 className="hc-large-bold">Getting in</h2>
      <DetailRow label="Usual times" value={windows} actionLabel={windows === 'Not set yet' ? 'Set' : 'Edit'} onAction={access} />
      <DetailRow label="Entry when you’re out" value={entry} actionLabel="Edit" onAction={access} />
      {/* Review change: the tenant's note for pros (Access times), sent with the visit details */}
      <DetailRow label="Note for pros" value={me?.proNote || 'None yet'} actionLabel={me?.proNote ? 'Edit' : 'Add'} onAction={access} />
    </section>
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
        <div className="hc-c18-request__status">
          {pill}
          <span className="hc-small hc-muted">{summary}</span>
        </div>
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
      <div className="hc-c18-web">
        <ConsoleBreadcrumb parent={from.label} parentTo={screenPath(from.code)} current={job.title} />
        <header className="hc-c18-web__head">
          <div className="hc-c18-request__title">
            <h1 className="hc-h2">{job.title}</h1>
            <div className="hc-c18-request__status">
              {pill}
              <span className="hc-medium hc-muted">{summary}</span>
            </div>
          </div>
          {cancel && (
            <Button variant="secondary" onClick={cancel}>
              Cancel request
            </Button>
          )}
          <Button onClick={backTo}>Back to {from.label}</Button>
        </header>
        {confirmCard}
        <div className="hc-c18-web__cols">
          <div className="hc-c18-web__tenant-main">
            <section className="hc-c18-card hc-c18-card--compact">
              <h2 className="hc-large-bold">Status</h2>
              <Timeline steps={steps} />
            </section>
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
      <section className="hc-c18-card hc-c18-card--compact">
        <h2 className="hc-large-bold">Cost</h2>
        <MetricRow label="Approved price" value="$265.00" />
        <MetricRow label="Change orders" value="None" />
        <MetricRow label="Paid by" value={company} />
        <p className="hc-small hc-muted">Read-only. Quote comparisons stay with your landlord (W54).</p>
      </section>
    );
  } else {
    side = (
      <>
        <section className="hc-c18-card hc-c18-card--compact">
          <h2 className="hc-large-bold">Visit</h2>
          <DetailRow label="Vendor" value="Bluequail Air Service" />
          <DetailRow label="Visit" value="Thu Nov 13, 8–10 AM" />
          <DetailRow label="Entry" value="Allowed when you’re out · lockbox" />
          <DetailRow label="Notice" value="Sent Nov 10 (2 days)" />
        </section>
        <Banner tone="info">Status only: your landlord keeps prices private (W54).</Banner>
      </>
    );
  }

  return (
    <WebShell role="tenant" nav="home">
      <div className="hc-c18-web">
        {/* Review change: breadcrumb back to the tenant Home, where this page is opened from */}
        <ConsoleBreadcrumb parent="Home" parentTo={screenPath('C84')} current="AC repair" />
        <header className="hc-c18-web__head">
          <h1 className="hc-h2">AC repair</h1>
          <StatusPill label="In progress" tone="warning" />
          <Button variant="secondary">Cancel job</Button>
        </header>
        <div className="hc-c18-web__cols">
          <div className="hc-c18-web__tenant-main">
            <Timeline steps={tenantSteps(company)} />
          </div>
          <aside className="hc-c18-web__side hc-c18-web__side--fill">{side}</aside>
        </div>
      </div>
    </WebShell>
  );
}
