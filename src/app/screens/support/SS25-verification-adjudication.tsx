import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { stepPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { RadioList, SupportPage, useCrumb } from './_console';
import { setMark, useSupportState } from './_support-data';
import './SS25-verification-adjudication.css';

type Decision = 'consistent' | 'fix' | 'retake';
type Verdict = { who: string; label: string; tone: StatusTone; note: string };
type Case = {
  id: string;
  title: string;
  meta: string;
  split: boolean;
  /** A Phoenix job checked by Tucson raters (raters never check their own metro) */
  tucsonRaters: boolean;
  job?: string;
  spec: string;
  photos: [string, string];
  verdicts: Verdict[];
};

const CASES: Case[] = [
  {
    id: 'wh',
    title: 'Water heater repair · Phoenix',
    meta: 'Raters 1–1 · agent 62% · paused 20 h',
    split: true,
    tucsonRaters: true,
    job: 'J-20931',
    spec: 'Spec water-heater-replace v0.1 · T&P discharge: at least 3/4 in, no cap or threaded end, slopes down, ends ≤ 6 in above a drain or outside.',
    photos: ['T&P valve and discharge run', 'Where the discharge ends'],
    verdicts: [
      { who: 'Rater A · Tucson pro', label: 'Pass', tone: 'success', note: 'Pipe runs to the floor drain.' },
      { who: 'Rater B · Tucson pro', label: 'Fail', tone: 'danger', note: 'Ends in a threaded cap at the pan.' },
      { who: 'Agent', label: 'Flagged · 62%', tone: 'warning', note: 'Low confidence on the end of the pipe.' },
    ],
  },
  {
    id: 'ac',
    title: 'AC tune-up · Phoenix',
    meta: 'Unclear ×2 · charge reading cut off · paused 9 h',
    split: false,
    tucsonRaters: true,
    spec: 'Spec ac-tune-up v0.3 · refrigerant charge reading on the gauges, filter replaced, condenser coil rinsed.',
    photos: ['Gauge reading', 'New filter in place'],
    verdicts: [
      { who: 'Rater A · Tucson pro', label: 'Unclear', tone: 'neutral', note: 'Gauge reading is cut off.' },
      { who: 'Rater B · Tucson pro', label: 'Unclear', tone: 'neutral', note: 'Can’t read the suction side.' },
      { who: 'Agent', label: 'Flagged · 48%', tone: 'warning', note: 'Charge reading not visible.' },
    ],
  },
  {
    id: 'gd',
    title: 'Garage door spring · Phoenix',
    meta: 'Photo repeats an earlier upload · paused 4 h',
    split: false,
    tucsonRaters: true,
    spec: 'Spec garage-spring v0.2 · new torsion spring, winding cones set, door balanced halfway up.',
    photos: ['New spring', 'Door balanced halfway'],
    verdicts: [
      { who: 'Rater A · Tucson pro', label: 'Fail', tone: 'danger', note: 'Same photo as the before shot.' },
      { who: 'Rater B · Tucson pro', label: 'Fail', tone: 'danger', note: 'Duplicate image.' },
      { who: 'Agent', label: 'Flagged · duplicate', tone: 'warning', note: 'Image matches an upload from Nov 2.' },
    ],
  },
  {
    id: 'dc',
    title: 'Drain clearing · Phoenix',
    meta: 'Time mismatch 3 h · paused 2 h',
    split: false,
    tucsonRaters: false,
    spec: 'Spec drain-clear v0.4 · camera shot of the cleared line, water running freely.',
    photos: ['Camera shot of the line', 'Water running'],
    verdicts: [
      { who: 'Rater A · Phoenix pro', label: 'Pass', tone: 'success', note: 'Line looks clear.' },
      { who: 'Rater B · Phoenix pro', label: 'Pass', tone: 'success', note: 'Water drains.' },
      { who: 'Agent', label: 'Flagged · time', tone: 'warning', note: 'Photos taken 3 h after the job closed.' },
    ],
  },
  {
    id: 'fr',
    title: 'Faucet replacement · Phoenix',
    meta: 'Raters 1–1 · agent 71% · paused 6 h',
    split: true,
    tucsonRaters: false,
    spec: 'Spec faucet-replace v0.2 · supply lines connected, no drips under the sink, aerator fitted.',
    photos: ['Under the sink', 'Faucet running'],
    verdicts: [
      { who: 'Rater A · Phoenix pro', label: 'Pass', tone: 'success', note: 'Dry under the sink.' },
      { who: 'Rater B · Phoenix pro', label: 'Fail', tone: 'danger', note: 'Drip on the cold line.' },
      { who: 'Agent', label: 'Flagged · 71%', tone: 'warning', note: 'Possible drip on the cold line.' },
    ],
  },
  {
    id: 'ws',
    title: 'Water softener install · Phoenix',
    meta: 'Raters 1–1 · agent 55% · paused 1 h',
    split: true,
    tucsonRaters: false,
    spec: 'Spec softener-install v0.1 · bypass valve set to service, drain line with an air gap.',
    photos: ['Bypass valve', 'Drain line air gap'],
    verdicts: [
      { who: 'Rater A · Phoenix pro', label: 'Pass', tone: 'success', note: 'Air gap is there.' },
      { who: 'Rater B · Phoenix pro', label: 'Fail', tone: 'danger', note: 'Bypass set to bypass, not service.' },
      { who: 'Agent', label: 'Flagged · 55%', tone: 'warning', note: 'Valve position unclear.' },
    ],
  },
];
const LABEL: Record<Decision, string> = { consistent: 'Consistent with the spec', fix: 'Flagged: needs a fix', retake: 'Ask for a retake' };

/**
 * SS25 Verification adjudication — Figma web 486:65308 (J3 Support, SW31). Proof-photo cases the agent and the raters
 * couldn't settle; the homeowner's 72-hour sign-off clock stays paused while a case is open. Pick a case, compare the
 * photos with the spec and the raters' and agent's calls, then record a decision (and maybe save it as a labeled
 * example); the clock resumes and the case leaves the list.
 * - Review changes: the tiles count the cases (Figma: Open 9 over four cases drawn; two more split cases are added); the
 *   water heater case is job J-20931, whose timeline (the next step, SS08 with the paused and resumed clock) shows the
 *   rater review (Figma: J-2291, a job with no timeline).
 * - The decision starts blank; Support Demo on the helper menu fills it (Consistent, labeled example).
 */
export default function VerificationAdjudication(_: ScreenProps) {
  const state = useSupportState();
  const open = CASES.filter((c) => !state.marks[`adjudicate:${c.id}`]);
  const [picked, setPicked] = useState(open[0]?.id ?? '');
  const [decision, setDecision] = useState<Decision | ''>('');
  const [example, setExample] = useState(false);
  const [done, setDone] = useState<Case | null>(null);
  const current = open.find((c) => c.id === picked) ?? open[0];
  const labeled = 41 + Object.keys(state.marks).filter((k) => k.startsWith('adjudicate:') && state.marks[k].endsWith('|example')).length;

  useDemoActions(
    current
      ? [
          {
            label: 'Support Demo',
            onClick: () => {
              setDecision('consistent');
              setExample(true);
            },
          },
        ]
      : [],
  );

  const pick = (id: string) => {
    setPicked(id);
    setDecision('');
    setExample(false);
  };

  return (
    <SupportPage
      active="jobs"
      breadcrumb={useCrumb('Verification adjudication')}
      title="Verification adjudication"
      subtitle="Cases the agent and raters couldn’t settle. The homeowner’s 72-hour clock stays paused while a case is open."
      actions={<StatusPill label="Shadow mode · a person checks this" tone="info" />}
    >
      <div className="hc-support__tiles">
        <StatTile label="Open" value={open.length} meta="oldest 20 h" />
        <StatTile label="Raters split" value={open.filter((c) => c.split).length} meta="1 pass, 1 fail" />
        <StatTile label="Phoenix cases, Tucson raters" value={open.filter((c) => c.tucsonRaters).length} meta="own-metro rule" />
        <StatTile label="Labeled examples" value={labeled} meta="this week" />
      </div>
      {done && (
        <Banner tone="success" title="Decision recorded" onClose={() => setDone(null)}>
          {done.title}: {LABEL[state.marks[`adjudicate:${done.id}`].split('|')[0] as Decision].toLowerCase()}. The clock resumed.
          {done.job && (
            <>
              {' '}
              <Link className="hc-ss25-link" to={`${stepPath('support-verification', 2, 'support')}?job=${done.job}&from=verification`}>
                Open the job timeline
              </Link>
            </>
          )}
        </Banner>
      )}
      {!current ? (
        <Card>
          <p className="hc-medium hc-muted">No open cases. Every clock is running.</p>
        </Card>
      ) : (
        <div className="hc-ss25">
          <Card className="hc-ss25-list" gap={0} aria-label="Open cases">
            {open.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`hc-ss25-list__row hc-focus-ring${c.id === current.id ? ' is-current' : ''}`}
                aria-current={c.id === current.id ? 'true' : undefined}
                onClick={() => pick(c.id)}
              >
                <span className="hc-medium-semibold">{c.title}</span>
                <span className="hc-small hc-muted">{c.meta}</span>
              </button>
            ))}
          </Card>
          <Card gap={4}>
            <h2 className="hc-large-bold">
              {current.title}
              {current.job ? ` · job ${current.job}` : ''}
            </h2>
            <p className="hc-small hc-muted">{current.spec}</p>
            <div className="hc-support__grid2">
              {current.photos.map((p) => (
                <ImagePlaceholder key={p} label={p} height={160} />
              ))}
            </div>
            <div className="hc-support__grid3">
              {current.verdicts.map((v) => (
                <div key={v.who} className="hc-ss25-verdict">
                  <span className="hc-small hc-muted">{v.who}</span>
                  <StatusPill label={v.label} tone={v.tone} />
                  <span className="hc-small">{v.note}</span>
                </div>
              ))}
            </div>
            <RadioList
              legend="Decision" required
              name="ss25-decision"
              value={decision}
              onChange={setDecision}
              options={(Object.keys(LABEL) as Decision[]).map((d) => ({ value: d, label: LABEL[d] }))}
            />
            <Checkbox label="Save as a labeled example" checked={example} onChange={(e) => setExample(e.target.checked)} />
            <div className="hc-support-actions hc-ss25-record">
              <Button
                disabled={!decision}
                onClick={() => {
                  setMark(`adjudicate:${current.id}`, `${decision}${example ? '|example' : ''}`);
                  setDone(current);
                  pick(open.find((c) => c.id !== current.id)?.id ?? '');
                }}
              >
                Record decision
              </Button>
              <span className="hc-small hc-muted">Clock resumes when you record a decision.</span>
            </div>
          </Card>
        </div>
      )}
    </SupportPage>
  );
}
