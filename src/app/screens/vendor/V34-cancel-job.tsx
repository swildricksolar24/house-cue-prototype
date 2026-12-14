import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { screenPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProNotLivePage, useProFrom } from './_pro-signup';
import './V34-cancel-job.css';

/** The reasons offered; the first is drawn ("Reason: emergency elsewhere") */
const REASONS = [
  { value: 'emergency', label: 'Reason: emergency elsewhere' },
  { value: 'sick', label: 'Reason: sick or injured' },
  { value: 'vehicle', label: 'Reason: vehicle trouble' },
  { value: 'part', label: 'Reason: part didn’t arrive' },
  { value: 'other', label: 'Reason: other' },
];

const HOLD_NOTE =
  'The homeowner’s hold is voided in full. Their agent rebooks the next quote or asks them first, as they chose.';

/**
 * V34 Cancel job — Figma B11 masters mobile 211:44858 / web 211:44859 (section 57:419; J2 Job instances 232:18282 /
 * 216:8906). P0, under Jobs: "cancel only from job detail", so V12 Job detail opens it for that job (?job=, default the
 * Fri, Nov 21 faucet replacement, V11's Upcoming row); breadcrumb "Jobs / Faucet replacement / Cancel job" (Jobs → V11,
 * the job → V12); Keep the job and the phone's back arrow go to V12.
 * Web: "Cancel job · faucet replacement · Fri, Nov 21 · 1–3 PM · cancel only from job detail"; Cancel this job (Reason,
 * Notice to the homeowner, Keep the job / Cancel job); If the homeowner cancels instead; Late cancellation. Phone: the
 * late-cancellation warning, Reason, Notice, the hold note, Cancel this job / Keep the job.
 * Review changes: the faucet replacement is 3 days out, so the late warning (Figma's phone default) shows with
 * ?state=late, and the web's late note drops "(2 hours is the late line, assumption)" (the note's open question: 24 h is
 * what both frames use); the hold note (phone only in Figma) shows on web too.
 * The note's key states: vendor cancels (default; Cancel job → "Job cancelled" banner, the form read-only, link to Jobs);
 * ?state=late (late cancellation warning); ?state=partly-done (work partly done → open a dispute, V49, instead). "Homeowner
 * cancelled → fee due" shows on V12, not here.
 */
// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of cancelling the demo pro’s faucet replacement job
export default function CancelJobScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="jobs" title="Cancel job" subtitle="Not live yet" emptyTitle="No jobs yet" body="Once you go live, you can cancel a booked job here if you need to." />
  ) : (
    <CancelJob {...props} />
  );
}

function CancelJob(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const jobId = params.get('job') ?? 'faucet';

  // Review change: everyone starts with no reason picked; the drawn reason (emergency elsewhere) is the helper menu's
  // Pro Demo fill-in
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const [cancelled, setCancelled] = useState(false);
  // A new ?state= from the prototype bar starts the screen fresh.
  useEffect(() => setCancelled(false), [screenState]);
  useDemoActions(cancelled ? [] : [{ label: 'Pro Demo', onClick: () => setReason('emergency') }]);

  const q = [from ? `from=${from}` : '', `job=${jobId}`].filter(Boolean).join('&');
  const jobDetail = `${screenPath('V12', 'pro')}?${q}`;
  const jobs = `${screenPath('V11', 'pro')}${from ? `?from=${from}` : ''}`;
  const dispute = `${screenPath('V49', 'pro')}${from ? `?from=${from}` : ''}`;
  const keep = () => navigate(jobDetail);
  const late = state === 'late';
  const partlyDone = state === 'partly-done';

  const lateBanner = late && !cancelled && (
    <Banner tone="warning" title="Less than 24 hours before the slot">
      This counts as a late cancellation on your operations score.
    </Banner>
  );
  const partlyBanner = partlyDone && !cancelled && (
    <Banner tone="warning" title="Work already started">
      Part of the job is done, so cancelling isn’t the right step. Close it out with the homeowner, or{' '}
      <Link className="hc-v34-link hc-focus-ring" to={dispute}>
        open a dispute
      </Link>{' '}
      if you can’t agree.
    </Banner>
  );
  const doneBanner = cancelled && (
    <Banner tone="success" title="Job cancelled · faucet replacement">
      {HOLD_NOTE} We sent your notice.{' '}
      <Link className="hc-v34-link hc-focus-ring" to={jobs}>
        Back to Jobs
      </Link>
    </Banner>
  );

  const form = (
    <>
      <Select
        label="Reason"
        hideLabel
        placeholder="Reason"
        options={REASONS}
        value={reason}
        onValueChange={setReason}
      />
      <Input
        label="Notice to the homeowner"
        type="multiline"
        rows={2}
        placeholder="Sorry, an emergency came up…"
        value={notice}
        onValueChange={setNotice}
        disabled={cancelled}
      />
    </>
  );
  const canCancel = !cancelled && !partlyDone;

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active="jobs"
        appTitle="Cancel job"
        onBack={keep}
        bottom={
          cancelled ? undefined : (
            <BottomActions
              primaryLabel="Cancel this job"
              primaryDisabled={!canCancel}
              onPrimary={() => setCancelled(true)}
              secondaryLabel="Keep the job"
              onSecondary={keep}
            />
          )
        }
      >
        <h1 className="hc-visually-hidden">Cancel job · faucet replacement</h1>
        {doneBanner}
        {lateBanner}
        {partlyBanner}
        {!cancelled && form}
        <p className="hc-small hc-muted">{HOLD_NOTE}</p>
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="jobs"
      title="Cancel job · faucet replacement"
      subtitle="Fri, Nov 21 · 1–3 PM · cancel only from job detail"
      breadcrumb={
        <ConsoleBreadcrumb parent="Jobs" parentTo={jobs} trail={[{ label: 'Faucet replacement', to: jobDetail }]} current="Cancel job" />
      }
    >
      {doneBanner}
      {lateBanner}
      {partlyBanner}
      <div className="hc-v34-web__cols hc-web__cols">
        <div className="hc-web__col">
          {!cancelled && (
            <ProCard title="Cancel this job">
              {form}
              <p className="hc-small hc-muted">{HOLD_NOTE}</p>
              <div className="hc-pro-buttons">
                <Button variant="secondary" onClick={keep}>
                  Keep the job
                </Button>
                <Button disabled={!canCancel} onClick={() => setCancelled(true)}>
                  Cancel job
                </Button>
              </div>
            </ProCard>
          )}
        </div>
        <div className="hc-web__col">
          <ProCard title="If the homeowner cancels instead">
            <p className="hc-medium">
              You see the cancellation and any fee due under your terms, plus the trip fee if you were on your way.
              Cancellation and trip fees are paid to you in full.
            </p>
          </ProCard>
          <Banner tone="warning" title="Late cancellation">
            Under 24 hours before the slot counts on your operations score.
          </Banner>
        </div>
      </div>
    </ProAppWebPage>
  );
}
