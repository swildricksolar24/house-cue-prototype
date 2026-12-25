import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { useDemoActions } from '../../prototype/DemoTools';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProNotLivePage, useProFrom } from './_pro-signup';
import './V14-job-completion.css';

/** Checklist from the Care Library task, as drawn */
const CHECKLIST = ['Lower element replaced', 'Tank flushed', 'Leak test passed'];

/** The drawn partial-completion reason (the placeholder, and the Pro Demo fill-in) */
const PARTIAL_REASON = 'Thermostat on back order; return visit Fri, Nov 21';

/**
 * V14 Job completion — Figma B7 masters mobile 211:24533 / web 211:24534 (section 50:3125; J2 instances 486:57823 /
 * 486:58217 in the Nov 17 "Proof photos, rating and credits" section, which the master already draws: proof-spec shot
 * checklist, release copy, Shadow mode badge). P0, under Jobs: opened from V12 Job detail for that job (?job=, default the
 * water heater repair in progress today); breadcrumb "Jobs / Water heater repair / Complete job" and the phone's back
 * arrow go to V12.
 * Web: "Complete job · water heater repair" with the release note, Submit for sign-off; Proof photos · repair set
 * (Data plate retake, T&P valve missing); Checklist (from the Care Library task); Final invoice ($373 quoted + $48
 * approved change order = $421, as V33 / V16); Parts and equipment; Warranty (1 year, parts and labor, V10's terms) with
 * Attach permit; Shadow mode badge. Phone: the badge, Proof photos · 6 of 10 done, 1 retake, the retake row, "3 shots
 * still needed · submit locked", the checklist, the invoice, Submit for sign-off / Partial completion.
 * QA Nov 17 (the note): Submit stays disabled with the reason until every required shot is in; shot rows (Retake /
 * Missing) open V63 Proof photos. Review change: Submit also needs every checklist item ticked.
 * The note's key states: ?state=offline (photos queued offline); Partial completion (web: a header button, not drawn;
 * phone: the link) → partial invoice with a reason; ?state=permit (permit needed → attach permit and inspection; Attach
 * permit marks it attached); ?state=shots-done (all 10 shots in, Submit unlocked) → Submitted (banner: homeowner sign-off
 * on C20, or 72 h once photos are consistent with the spec, clock paused in review); ?state=problem (the homeowner
 * reported a problem → return visit or dispute, V21). Banner copy for those not drawn is written to the note.
 */
// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of completion photos, checklist and invoice for the water heater job
export default function JobCompletionScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="jobs" title="Complete job" subtitle="Not live yet" emptyTitle="No jobs yet" body="Once you go live, you finish each job here with photos, the checklist and your invoice." />
  ) : (
    <JobCompletion {...props} />
  );
}

function JobCompletion(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const jobId = params.get('job') ?? 'water-heater';

  const shotsDone = state === 'shots-done';
  const permitNeeded = state === 'permit';
  // Review change: the form starts blank for everyone: the checklist unticked and the partial-completion reason, part
  // used and serial empty (the drawn answers as placeholders). The drawn answers are the helper menu's Pro Demo fill-in
  // (until it's submitted)
  const [checked, setChecked] = useState<string[]>([]);
  const [permitAttached, setPermitAttached] = useState(false);
  const [partial, setPartial] = useState(false);
  const [partialReason, setPartialReason] = useState('');
  const [partUsed, setPartUsed] = useState('');
  const [serial, setSerial] = useState('');
  const [submitted, setSubmitted] = useState<'full' | 'partial' | null>(null);
  useDemoActions(
    submitted === null
      ? [
          {
            label: 'Pro Demo',
            onClick: () => {
              setChecked(CHECKLIST);
              setPartialReason(PARTIAL_REASON);
              setPartUsed('Heating element');
              setSerial('None installed');
            },
          },
        ]
      : [],
  );
  // A new ?state= from the prototype bar starts the screen fresh.
  useEffect(() => {
    setSubmitted(null);
    setPartial(false);
    setPermitAttached(false);
  }, [screenState]);

  const q = [from ? `from=${from}` : '', `job=${jobId}`].filter(Boolean).join('&');
  const jobDetail = `${screenPath('V12', 'pro')}?${q}`;
  const jobs = `${screenPath('V11', 'pro')}${from ? `?from=${from}` : ''}`;
  const shots = `${screenPath('V63', 'pro')}?${q}`;
  const dispute = `${screenPath('V21', 'pro')}?${q}`;
  const returnVisit = `${screenPath('V32', 'pro')}?${q}`;

  const allChecked = CHECKLIST.every((c) => checked.includes(c));
  const permitOk = !permitNeeded || permitAttached;
  const reason = !shotsDone
    ? '3 shots still needed · submit locked'
    : !allChecked
      ? 'Tick every checklist item to submit'
      : !permitOk
        ? 'Attach the permit and inspection to submit'
        : null;
  const canSubmit = reason === null && submitted === null && state !== 'problem';
  const canSubmitPartial = partialReason.trim() !== '' && submitted === null && permitOk;
  const toggle = (c: string) => setChecked((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]));

  const shadow = (
    <span className="hc-v14-shadow">
      <Icon name="visibility" size={16} />
      Shadow Mode · A Person Checks This
    </span>
  );

  const retakeRow = (
    <Link className="hc-v14-shot hc-v14-shot--retake" to={shots}>
      <Icon name="caution" size={20} />
      <span className="hc-v14-shot__text">
        <span className="hc-medium-semibold">Data plate, old and new</span>
        <span className="hc-small hc-muted">Brand, model, serial, gallons, fuel, input</span>
        <span className="hc-small hc-v14-shot__note">Retake: glare over the serial</span>
      </span>
      <span className="hc-small hc-v14-shot__action">Retake</span>
    </Link>
  );
  const missingRow = (
    <Link className="hc-v14-shot hc-v14-shot--missing" to={shots}>
      <Icon name="caution" size={20} />
      <span className="hc-v14-shot__text">
        <span className="hc-medium-semibold">T&amp;P valve and full discharge run</span>
        <span className="hc-small hc-muted">Valve, the whole pipe, and where it ends</span>
        <span className="hc-small hc-v14-shot__note">Still needed · 2 more after this</span>
      </span>
      <span className="hc-v14-shot__pill hc-small">Missing</span>
    </Link>
  );
  const allShots = (
    <Banner tone="success" title="All 10 shots in">
      The photos go to review when you submit.{' '}
      <Link className="hc-v14-link hc-focus-ring" to={shots}>
        See the shot list
      </Link>
    </Banner>
  );

  const stateBanner =
    state === 'offline' ? (
      <Banner tone="info" title="Photos queued · you’re offline">
        3 photos upload when you’re back online. You can keep working; submit unlocks once they’re in.
      </Banner>
    ) : permitNeeded && !permitAttached ? (
      <Banner tone="warning" title="Permit needed">
        This job needs a permit. Attach the permit and the inspection result before you submit.
      </Banner>
    ) : state === 'problem' ? (
      <Banner tone="warning" title="The homeowner reported a problem">
        “Still no hot water upstairs.” Offer a{' '}
        <Link className="hc-v14-link hc-focus-ring" to={returnVisit}>
          return visit
        </Link>{' '}
        or{' '}
        <Link className="hc-v14-link hc-focus-ring" to={dispute}>
          respond in a dispute
        </Link>
        . Payment stays held until it’s settled.
      </Banner>
    ) : null;

  const submittedBanner =
    submitted === 'full' ? (
      <Banner tone="success" title="Submitted for sign-off">
        The homeowner signs off on their job tracker. If they don’t, payment releases after 72 hours once the photos are
        consistent with the spec; the clock pauses while a person reviews photos.{' '}
        <Link className="hc-v14-link hc-focus-ring" to={jobs}>
          Back to Jobs
        </Link>
      </Banner>
    ) : submitted === 'partial' ? (
      <Banner tone="success" title="Partial invoice sent · $373">
        The homeowner signs off on the work done. Reason: {partialReason}.{' '}
        <Link className="hc-v14-link hc-focus-ring" to={jobs}>
          Back to Jobs
        </Link>
      </Banner>
    ) : null;

  const lockedNote = reason && !shotsDone && (
    <Banner tone="warning" title="3 shots still needed · submit locked">
      Missing: T&amp;P valve and discharge · Expansion tank · Hot water temperature. Capture them from the{' '}
      <Link className="hc-v14-link hc-focus-ring" to={shots}>
        shot list
      </Link>
      . Payment releases on sign-off, or after 72 h once photos are consistent with the spec.
    </Banner>
  );

  const checklist = (
    <div className="hc-v14-checklist">
      {CHECKLIST.map((c) => (
        <Checkbox key={c} label={c} checked={checked.includes(c)} onChange={() => toggle(c)} disabled={submitted !== null} />
      ))}
    </div>
  );

  const invoiceRows = (labelTotal: string) => [
    { key: mobile ? 'Quoted' : 'Quoted lines', value: '$373' },
    { key: mobile ? 'Change order: thermostat' : 'Change order: thermostat (approved)', value: '$48' },
    { key: labelTotal, value: '$421' },
  ];

  const partialCard = partial && submitted === null && (
    <ProCard title="Partial completion">
      <Input
        label="Reason" required
        placeholder={`e.g. ${PARTIAL_REASON}`}
        value={partialReason}
        onValueChange={setPartialReason}
      />
      <ProKeyValues
        rows={[
          { key: 'Quoted lines (done)', value: '$373' },
          { key: 'Change order: thermostat (not done)', value: '$0' },
          { key: 'Partial invoice', value: '$373' },
        ]}
      />
      <div className="hc-pro-buttons">
        <Button disabled={!canSubmitPartial} onClick={() => setSubmitted('partial')}>
          Send partial invoice
        </Button>
        <Button variant="secondary" onClick={() => setPartial(false)}>
          Cancel
        </Button>
      </div>
    </ProCard>
  );

  const permitButton = (
    <div>
      <Button variant="secondary" disabled={permitAttached || submitted !== null} onClick={() => setPermitAttached(true)}>
        {permitAttached ? 'Permit and inspection attached' : 'Attach permit'}
      </Button>
    </div>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active="jobs"
        appTitle="Complete job"
        onBack={() => navigate(jobDetail)}
        bottom={
          submitted || partial ? undefined : (
            <BottomActions
              primaryLabel="Submit for sign-off"
              primaryDisabled={!canSubmit}
              onPrimary={() => setSubmitted('full')}
              secondaryLabel="Partial completion"
              onSecondary={() => setPartial(true)}
            />
          )
        }
      >
        <h1 className="hc-visually-hidden">Complete job · water heater repair</h1>
        {submittedBanner}
        {stateBanner}
        <div>{shadow}</div>
        <p className="hc-medium-semibold">Proof photos · {shotsDone ? '10 of 10 done' : '6 of 10 done, 1 retake'}</p>
        {shotsDone ? allShots : retakeRow}
        {lockedNote}
        {reason && shotsDone && <p className="hc-small hc-muted">{reason}</p>}
        {checklist}
        {permitNeeded && permitButton}
        <ProKeyValues rows={invoiceRows('Final invoice')} />
        {partialCard}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="jobs"
      title="Complete job · water heater repair"
      subtitle="Submit unlocks when all spec shots are in. Submitting starts the homeowner’s sign-off. Payment releases on sign-off, or after 72 hours once the photos are consistent with the spec. The clock pauses while a person reviews photos."
      breadcrumb={
        <ConsoleBreadcrumb parent="Jobs" parentTo={jobs} trail={[{ label: 'Water heater repair', to: jobDetail }]} current="Complete job" />
      }
      actions={
        submitted ? undefined : (
          <>
            <Button variant="secondary" disabled={partial} onClick={() => setPartial(true)}>
              Partial completion
            </Button>
            <Button disabled={!canSubmit} title={reason ?? undefined} onClick={() => setSubmitted('full')}>
              Submit for sign-off
            </Button>
          </>
        )
      }
    >
      {submittedBanner}
      {stateBanner}
      {reason && submitted === null && (
        <p className="hc-small hc-muted" role="status">
          {reason}
        </p>
      )}
      {partialCard}
      <div className="hc-v14-web__cols hc-web__cols">
        <div className="hc-web__col">
          <ProCard
            title={`Proof photos · repair set (reduced set pending) · ${shotsDone ? '10 of 10' : '6 of 10, 1 retake'}`}
          >
            {shotsDone ? (
              allShots
            ) : (
              <>
                {retakeRow}
                {missingRow}
              </>
            )}
          </ProCard>
          <ProCard title="Checklist (from the Care Library task)">{checklist}</ProCard>
          <div>{shadow}</div>
        </div>
        <div className="hc-web__col">
          <ProCard title="Final invoice">
            <ProKeyValues rows={invoiceRows('Final total')} />
          </ProCard>
          <ProCard title="Parts and equipment">
            <Input
              label="Part used"
              placeholder="e.g. Heating element"
              value={partUsed}
              onValueChange={setPartUsed}
              disabled={submitted !== null}
            />
            <Input
              label="New equipment serial"
              placeholder="e.g. None installed"
              value={serial}
              onValueChange={setSerial}
              disabled={submitted !== null}
            />
          </ProCard>
          <ProCard title="Warranty">
            <p className="hc-medium">1 year, parts and labor (your terms)</p>
            {permitButton}
          </ProCard>
        </div>
      </div>
    </ProAppWebPage>
  );
}
