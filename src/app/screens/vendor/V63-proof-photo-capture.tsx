import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Icon } from '../../../components/Icon/Icon';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { NOT_BUILT } from '../../shells/navPaths';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProNotLivePage, useProFrom } from './_pro-signup';
import './V63-proof-photo-capture.css';

type ShotState = 'captured' | 'retake' | 'missing';
type Shot = {
  id: string;
  title: string;
  phoneTitle: string;
  must: string;
  phoneMust: string;
  /** How the assistant names it in "Which proof photos do I still need?" */
  short: string;
  state: ShotState;
  /** "Captured 10:42 · time and place match", "Retake: glare over the serial" */
  status: string;
  phoneStatus?: string;
  /** Camera guide "Must show" text (Figma draws the T&P one; the others use the row's hint) */
  guide?: string;
  frame?: string;
};

/** The water heater spec (water-heater-replace v0.1), in spec order (T&P is shot 3), as drawn: 6 of 10 done, 1 retake, 3 missing */
const SHOTS: Shot[] = [
  { id: 'as-found', title: 'Heater as found', phoneTitle: 'Heater as found', must: 'Whole heater, venting, water and gas lines, pan and floor', phoneMust: 'Whole heater, venting, lines, pan', short: 'heater as found', state: 'captured', status: 'Captured 10:42 · time and place match' },
  { id: 'plate', title: 'Data plate, old and new', phoneTitle: 'Data plate', must: 'Brand, model, serial, gallons, fuel, input — legible', phoneMust: 'Model, serial, gallons — legible', short: 'data plate', state: 'retake', status: 'Retake: glare over the serial', phoneStatus: 'Retake: glare on serial' },
  {
    id: 'tp',
    title: 'T&P valve and full discharge run',
    phoneTitle: 'T&P valve and discharge',
    must: 'Valve, the whole pipe, and where it ends',
    phoneMust: 'Whole pipe to where it ends',
    short: 'T&P discharge run',
    state: 'missing',
    status: 'Still needed',
    guide: 'The valve, the discharge pipe along its whole run, and where it ends (floor drain, pan or outside). Take a second photo if it doesn’t fit.',
    frame: 'Camera view · frame the valve and follow the pipe to where it ends',
  },
  { id: 'expansion', title: 'Expansion tank and pre-charge', phoneTitle: 'Expansion tank', must: 'Tank on the cold line plus a gauge reading', phoneMust: 'Tank plus pre-charge gauge', short: 'expansion tank pre-charge', state: 'missing', status: 'Still needed' },
  { id: 'pressure', title: 'House water pressure', phoneTitle: 'House water pressure', must: 'Gauge reading of static pressure', phoneMust: 'Gauge reading of static pressure', short: 'house water pressure', state: 'captured', status: 'Captured 10:51' },
  { id: 'gas', title: 'Gas supply', phoneTitle: 'Gas supply', must: 'Shutoff, union and drip leg', phoneMust: 'Shutoff, union and drip leg', short: 'gas supply', state: 'captured', status: 'Captured 10:55' },
  { id: 'leak', title: 'Gas leak check', phoneTitle: 'Gas leak check', must: 'Bubble test on each new joint', phoneMust: 'Bubble test on each new joint', short: 'gas leak check', state: 'captured', status: 'Captured 10:58' },
  { id: 'vent', title: 'Vent and draft', phoneTitle: 'Vent and draft', must: 'Draft hood, connector, smoke test', phoneMust: 'Draft hood, connector, smoke test', short: 'vent and draft', state: 'captured', status: 'Captured 11:03' },
  { id: 'installed', title: 'Installed heater', phoneTitle: 'Installed heater', must: 'Same framing as before shot', phoneMust: 'Same framing as before shot', short: 'installed heater', state: 'captured', status: 'Captured 11:10' },
  { id: 'temp', title: 'Hot water temperature', phoneTitle: 'Hot water temperature', must: 'Thermometer in hot water at the nearest tap', phoneMust: 'Thermometer at nearest tap', short: 'hot water temperature', state: 'missing', status: 'Still needed' },
];

/** Times for shots captured here, in order */
const NEXT_TIMES = ['11:14', '11:17', '11:21', '11:24'];

const ASSISTANT_DRAWN =
  '3 of 10 photos missing: T&P discharge run, expansion tank pre-charge, hot water temperature. The data plate photo needs a retake (glare over the serial).';

/**
 * V63 Proof photo capture — Figma B17 (Cross-role · Agent decisions) section 466:174: mobile 467:170 (checklist),
 * 467:242 (Camera guide), 467:274 (Consistent with the spec), 467:327 (Flagged for review), web 467:368; on J2's Nov 17
 * "Proof photos, rating and credits" section (486:58767 / 486:58349). Launch blocker, under Jobs as drawn (Jobs active):
 * breadcrumb "Jobs / Water heater replacement / Proof photos" (Jobs → V11, the job → V12 Job detail); the phone's back
 * arrow goes to the job. Reached from the job (V12 / V14 Job completion).
 * Checklist (the QA Nov 17 note): rows in spec order; captured shots (green check, "Captured 10:42 · time and place
 * match"), a retake (counts as not done, Retake pill), missing shots (dashed warning border, Missing pill, tap opens the
 * camera); the phone collapses captured shots into "6 captured · show all"; its footer button carries the missing count
 * ("Take next shot · 3 missing"). Shadow-mode badge during the beta. Web: the HouseCue assistant panel as on V10;
 * "Which proof photos do I still need?" answers from the checklist (Figma's answer text while nothing changed).
 * Camera guide (a missing or retake shot, Take next shot, Upload from computer on web): "Shot 3 of 10", the must-show
 * hint, the time-and-place note, Capture (marks it captured with a time). Figma draws the guide for T&P only; the other
 * shots use their row's hint. "Can't take this shot? Tell us why" has no screen: disabled. Review change: on web the
 * guide's button reads Upload photo (Upload from computer opens it), with Cancel.
 * When every shot is captured the result is "Consistent with the spec" (wording only "consistent with the spec" or
 * "flagged for review", never "passes inspection"). States: ?state=camera (guide open on T&P), ?state=consistent,
 * ?state=flagged (expansion tank reading missing, 72-hour clock paused; adding it clears to consistent). Figma draws
 * Camera guide / Consistent / Flagged on the phone only; web shows the same content in its layout (review change).
 * Review change: "Draft my quote from the brief" and "Summarize this home" have no use or screen here: disabled.
 */
// Review change: the new pro (not live, no jobs) sees "No proof photos yet" with Finish setting up, under Jobs / Proof
// photos; they used to see the Pro Demo's water heater replacement checklist (6 of 10 done, 1 retake)
export default function ProofPhotoCaptureScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage
      active="jobs"
      title="Proof photos"
      subtitle="Not live yet"
      emptyTitle="No proof photos yet"
      body="Proof photos for your jobs show up here. Once you go live and book a job, its checklist tells you which shots to take."
      subPage
    />
  ) : (
    <ProofPhotoCapture {...props} />
  );
}

function ProofPhotoCapture(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;

  const flaggedStart = state === 'flagged';
  const [shots, setShots] = useState<Shot[]>(() =>
    state === 'consistent'
      ? SHOTS.map((s, i) => ({ ...s, state: 'captured', status: s.state === 'captured' ? s.status : `Captured ${NEXT_TIMES[i % NEXT_TIMES.length]}` }))
      : flaggedStart
        ? SHOTS.map((s) => (s.id === 'expansion' ? s : { ...s, state: 'captured', status: s.state === 'captured' ? s.status : 'Captured 11:12' }))
        : SHOTS,
  );
  const [camera, setCamera] = useState<string | null>(state === 'camera' ? 'tp' : null);
  const [showAll, setShowAll] = useState(false);
  // Web shows the assistant's answer as drawn; the phone opens it from "Ask the assistant what's missing"
  const [answer, setAnswer] = useState(!mobile);
  const [captures, setCaptures] = useState(0);

  const job = `${screenPath('V12', 'pro')}${keep}`;
  const jobs = `${screenPath('V11', 'pro')}${keep}`;
  const backToJob = () => navigate(job);

  const notDone = shots.filter((s) => s.state !== 'captured');
  const missing = shots.filter((s) => s.state === 'missing');
  const retakes = shots.filter((s) => s.state === 'retake');
  const done = shots.length - notDone.length;
  const allDone = notDone.length === 0;
  const flagged = flaggedStart && !allDone;
  const summary = `${done} of ${shots.length} done${mobile ? ' · ' : ', '}${retakes.length} retake${retakes.length === 1 ? '' : 's'}${mobile ? ' · ' : ', '}${missing.length} missing`;

  const capture = (id: string) => {
    const time = NEXT_TIMES[captures % NEXT_TIMES.length];
    setShots((all) => all.map((s) => (s.id === id ? { ...s, state: 'captured', status: `Captured ${time} · time and place match`, phoneStatus: undefined } : s)));
    setCaptures((c) => c + 1);
    setCamera(null);
  };

  const assistantAnswer =
    captures === 0 && !flaggedStart && state !== 'consistent'
      ? ASSISTANT_DRAWN
      : allDone
        ? 'All 10 photos are in. Nothing else is needed for this spec.'
        : [
            missing.length > 0 ? `${missing.length} of ${shots.length} photos missing: ${missing.map((s) => s.short).join(', ')}.` : '',
            retakes.length > 0 ? `The ${retakes.map((s) => s.short).join(', ')} photo needs a retake.` : '',
          ]
            .filter(Boolean)
            .join(' ');

  const badge = (
    <span className="hc-v63-badge hc-small">
      <Icon name="visibility" size={16} />
      Shadow Mode · A Person Checks This
    </span>
  );

  /* ---------------- Shot row ---------------- */
  const row = (s: Shot) => {
    const open = s.state !== 'captured';
    const body = (
      <>
        <span className={`hc-v63-shot__icon hc-v63-shot__icon--${s.state}`}>
          <Icon name={s.state === 'captured' ? 'success' : 'caution'} size={20} />
        </span>
        <span className="hc-v63-shot__text">
          <span className="hc-medium-semibold">{mobile ? s.phoneTitle : s.title}</span>
          <span className="hc-small hc-muted">{mobile ? s.phoneMust : s.must}</span>
          <span className={`hc-small hc-v63-shot__status hc-v63-shot__status--${s.state}`}>{mobile ? (s.phoneStatus ?? s.status) : s.status}</span>
        </span>
        {s.state === 'retake' && <StatusPill label="Retake" tone="warning" />}
        {s.state === 'missing' && <StatusPill label="Missing" tone="warning" />}
      </>
    );
    return open ? (
      <button key={s.id} type="button" className={`hc-v63-shot hc-v63-shot--${s.state}`} onClick={() => setCamera(s.id)}>
        {body}
      </button>
    ) : (
      <div key={s.id} className="hc-v63-shot hc-v63-shot--captured">
        {body}
      </div>
    );
  };

  /* ---------------- Camera guide ---------------- */
  const guideShot = camera ? shots.find((s) => s.id === camera) : undefined;
  const guide = guideShot && (
    <div className="hc-v63-guide">
      <p className="hc-small hc-muted">
        Shot {shots.indexOf(guideShot) + 1} of {shots.length}
      </p>
      <h2 className="hc-large-bold">{guideShot.title}</h2>
      <ImagePlaceholder label={guideShot.frame ?? `Camera view · frame the ${guideShot.short}`} height={mobile ? 280 : 220} />
      <div className="hc-v63-guide__must">
        <p className="hc-medium-semibold">Must show</p>
        <p className="hc-medium">{guideShot.guide ?? `${guideShot.must}.`}</p>
      </div>
      <p className="hc-small hc-muted">
        We check each photo’s time and place against this job and compare it with earlier photos of this heater.
      </p>
      {!mobile && (
        <div className="hc-pro-buttons">
          <Button onClick={() => capture(guideShot.id)}>Upload photo</Button>
          <Button variant="secondary" onClick={() => setCamera(null)}>
            Cancel
          </Button>
        </div>
      )}
      <button type="button" className="hc-v63-link" disabled title={NOT_BUILT}>
        Can’t take this shot? Tell us why
      </button>
    </div>
  );

  /* ---------------- Results ---------------- */
  const consistent = (
    <>
      <Banner tone="success" title="Consistent with the spec">
        The photos and readings for this water heater replacement job are consistent with the HouseCue proof spec
        (water-heater-replace v0.1).
      </Banner>
      <ProKeyValues
        rows={[
          { key: 'Shots', value: `${shots.length} of ${shots.length}` },
          { key: 'Time and place', value: 'Match this job' },
          { key: 'Payment', value: 'Held until the homeowner signs off or 72 hours pass' },
        ]}
      />
      <p className="hc-small hc-muted">During the beta a person also checks every job. This check is not a code or permit inspection.</p>
    </>
  );
  const flaggedBlock = (
    <>
      <Banner tone="warning" title="Flagged for review">
        This water heater replacement job is flagged for review: expansion tank pre-charge reading missing. A person will look at it.
      </Banner>
      <p className="hc-medium">
        The homeowner’s 72-hour sign-off clock is paused while a person reviews the photos. Adding the missing shot now usually
        clears it the same day.
      </p>
      <div className="hc-v63-shots">{notDone.map(row)}</div>
    </>
  );

  const assistant = (
    <section className="hc-v63-assistant" aria-label="HouseCue assistant">
      <div className="hc-v63-assistant__head">
        <Icon name="chat" size={20} />
        <h2 className="hc-medium-semibold">HouseCue assistant</h2>
      </div>
      <p className="hc-small hc-muted">Drafts only. You review and send.</p>
      <Button variant="secondary" fullWidth disabled title={NOT_BUILT}>
        Draft my quote from the brief
      </Button>
      <Button variant="secondary" fullWidth onClick={() => setAnswer(true)}>
        Which proof photos do I still need?
      </Button>
      <Button variant="secondary" fullWidth disabled title={NOT_BUILT}>
        Summarize this home
      </Button>
      {answer && (
        <div className="hc-v63-answer" role="status">
          <p className="hc-small hc-muted">Answer</p>
          <p className="hc-medium">{assistantAnswer}</p>
        </div>
      )}
    </section>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    const nextShot = notDone[0];
    const bottom = guideShot ? (
      <BottomActions primaryLabel="Capture" onPrimary={() => capture(guideShot.id)} />
    ) : allDone ? (
      <BottomActions primaryLabel="Back to job" onPrimary={backToJob} />
    ) : flagged ? (
      <BottomActions primaryLabel="Add the expansion tank reading" onPrimary={() => setCamera('expansion')} secondaryLabel="Back to job" onSecondary={backToJob} />
    ) : (
      <BottomActions
        primaryLabel={`Take next shot · ${missing.length} missing`}
        onPrimary={() => nextShot && setCamera(nextShot.id)}
        secondaryLabel="Ask the assistant what’s missing"
        onSecondary={() => setAnswer((a) => !a)}
      />
    );
    const captured = shots.filter((s) => s.state === 'captured');
    return (
      <ProAppMobilePage active="jobs" appTitle="Proof photos" onBack={() => (guide ? setCamera(null) : backToJob())} backInPage={!!guide} bottom={bottom}>
        <h1 className="hc-visually-hidden">Proof photos</h1>
        {guide ?? (
          <>
            {!flagged && badge}
            {allDone ? (
              consistent
            ) : flagged ? (
              flaggedBlock
            ) : (
              <>
                <div>
                  <p className="hc-medium-semibold">Water heater replacement</p>
                  <p className="hc-small hc-muted">Spec water-heater-replace v0.1</p>
                  <p className="hc-small hc-muted">{summary}</p>
                </div>
                {answer && (
                  <Banner tone="info" title="HouseCue assistant">
                    {assistantAnswer}
                  </Banner>
                )}
                <div className="hc-v63-shots">
                  {showAll ? (
                    shots.map(row)
                  ) : (
                    <>
                      <button type="button" className="hc-v63-collapsed" onClick={() => setShowAll(true)}>
                        <Icon name="success" size={20} />
                        <span className="hc-medium-semibold">{captured.length} captured · show all</span>
                      </button>
                      {notDone.map(row)}
                    </>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="jobs"
      title="Proof photos"
      subtitle={`4127 E Example Ave, Phoenix · spec water-heater-replace v0.1 · ${summary}`}
      breadcrumb={
        <ConsoleBreadcrumb parent="Jobs" parentTo={jobs} trail={[{ label: 'Water heater replacement', to: job }]} current="Proof photos" />
      }
    >
      {!flagged && <div>{badge}</div>}
      <div className="hc-v63-web__cols hc-web__cols">
        <div className="hc-v63-web__main">
          {guide ? (
            <ProCard>{guide}</ProCard>
          ) : allDone ? (
            <ProCard>
              {consistent}
              <div>
                <Button onClick={backToJob}>Back to job</Button>
              </div>
            </ProCard>
          ) : flagged ? (
            <ProCard>
              {flaggedBlock}
              <div className="hc-pro-buttons">
                <Button onClick={() => setCamera('expansion')}>Add the expansion tank reading</Button>
                <Button variant="secondary" onClick={backToJob}>
                  Back to job
                </Button>
              </div>
            </ProCard>
          ) : (
            <ProCard title="Required shots">
              <div className="hc-v63-grid">{shots.map(row)}</div>
            </ProCard>
          )}
        </div>
        <div className="hc-v63-web__side">
          {assistant}
          {!allDone && (
            <Button variant="secondary" fullWidth onClick={() => notDone[0] && setCamera(notDone[0].id)}>
              Upload from computer
            </Button>
          )}
        </div>
      </div>
    </ProAppWebPage>
  );
}
