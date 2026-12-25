import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, useProFrom } from './_pro-signup';
import './V65-review-a-proof-spec.css';

type Status = 'accepted' | 'changed' | 'todo';
type Shot = { id: string; title: string; phoneTitle: string; body: string; status: Status; suggestion: string };

/** As drawn on web (6 shots, 2 accepted, 1 change suggested, 3 to review); the phone's two drawn descriptions, the others invented */
const SHOTS: Shot[] = [
  { id: 'outdoor', title: 'Outdoor unit as found', phoneTitle: 'Outdoor unit as found', body: 'The whole condenser and the ground around it, before any work.', status: 'accepted', suggestion: '' },
  { id: 'plate', title: 'Condenser data plate', phoneTitle: 'Condenser data plate', body: 'Model, serial and refrigerant type — legible.', status: 'accepted', suggestion: '' },
  {
    id: 'capacitor',
    title: 'Capacitor reading',
    phoneTitle: 'Capacitor reading',
    body: 'Meter display with the capacitor’s printed rating in the same frame. Required on every tune-up.',
    status: 'changed',
    suggestion: 'Only require it when the fan is slow or the unit is over 5 years old.',
  },
  { id: 'charge', title: 'Refrigerant charge reading', phoneTitle: 'Refrigerant charge reading', body: 'Gauge or probe readings, with the maker’s charging method named.', status: 'todo', suggestion: '' },
  { id: 'split', title: 'Supply/return split', phoneTitle: 'Supply/return temperature split', body: 'Two thermometer readings, supply and return, probes visible.', status: 'todo', suggestion: '' },
  { id: 'condensate', title: 'Condensate pan, drain and float switch', phoneTitle: 'Condensate pan, drain and float switch', body: 'The pan, the drain line and the float switch on attic units.', status: 'todo', suggestion: '' },
];

/** The drawn answer to "For pro review" (the placeholder, and the Pro Demo fill-in) */
const ANSWER_EXAMPLE = '12–24 °F June–September; wider in monsoon humidity.';

const PILL: Record<Status,{ label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  accepted: { label: 'Accepted', tone: 'success' },
  changed: { label: 'Change suggested', tone: 'warning' },
  todo: { label: 'To review', tone: 'neutral' },
};

/**
 * V65 Review a proof spec — Figma B17 (Cross-role · Agent decisions) section 466:176: mobile 468:722, web 468:785 (plus
 * Empty / Loading / Error frames); on J2's Nov 17 "Proof photos, rating and credits" section (486:58987 / 486:59556). Under
 * Earnings as drawn (Earnings active): breadcrumb "Earnings / Fee credits / Review a proof spec" (Earnings → V16, Fee
 * credits → V66 Fee credits ledger); the phone's back arrow goes to Fee credits. Reached from V66 and from V67 once joined.
 * Each required shot gets Accept or Suggest a change (the QA Nov 17 note): "Review" on a row opens it with the shot's
 * must-show text; Accept marks it Accepted, Suggest a change opens "Your suggestion" and Save suggestion marks it Change
 * suggested. The phone opens Capacitor reading (with the suggestion) and Supply/return split as drawn. Pass criteria and
 * "For pro review" (a question with "Your answer") as drawn; $40 flat fee credit when the review is accepted.
 * Review changes: the phone's meta read "9 shots · 3 of 9 reviewed" while web draws 6 shots; both now count the 6 drawn
 * ("6 shots · 3 of 6 reviewed"). Web draws no Submit; it gets the phone's Submit review / Save and finish later. Submit stays
 * off until every shot is reviewed. Save and finish later goes to Fee credits. Descriptions for shots the phone doesn't
 * draw are invented.
 * States: ?state=submitted (Review submitted · pending acceptance, invented copy; "See your credits" → V66), ?state=empty,
 * ?state=loading, ?state=error (Try again). Figma draws Empty / Loading / Error on the phone; web shows the same content.
 */
export default function ReviewAProofSpec(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const [submittedNow, setSubmittedNow] = useState(false);
  const state = submittedNow ? 'submitted' : (screenState as string);

  // Review change: everyone starts with every shot to review (no drawn Accept / suggestion) and Your answer blank, the
  // drawn answers as placeholders; the drawn answers (2 accepted, the Capacitor suggestion, Your answer) are the helper
  // menu's Pro Demo fill-in; ?state=submitted is unchanged
  const [shots, setShots] = useState<Shot[]>(() =>
    state === 'submitted'
      ? SHOTS.map((s) => (s.status === 'todo' ? { ...s, status: 'accepted' } : s))
      : SHOTS.map((s) => ({ ...s, status: 'todo', suggestion: '' })),
  );
  const [open, setOpen] = useState<string[]>(mobile ? ['capacitor', 'split'] : []);
  const [suggesting, setSuggesting] = useState<string[]>([]);
  const [answer, setAnswer] = useState('');
  // The review form shows unless a state has its own page (submitted, empty, loading, error)
  useDemoActions(
    ['submitted', 'empty', 'loading', 'error'].includes(state)
      ? []
      : [
          {
            label: 'Pro Demo',
            onClick: () => {
              setShots(SHOTS);
              setSuggesting(['capacitor']);
              setAnswer(ANSWER_EXAMPLE);
            },
          },
        ],
  );

  const earnings = `${screenPath('V16', 'pro')}${keep}`;
  const credits = `${screenPath('V66', 'pro')}${keep}`;
  const reviewed = shots.filter((s) => s.status !== 'todo').length;
  const allReviewed = reviewed === shots.length;

  const update = (id: string, patch: Partial<Shot>) => setShots((all) => all.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const toggle = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const accept = (id: string) => {
    update(id, { status: 'accepted', suggestion: '' });
    setSuggesting((x) => x.filter((y) => y !== id));
    setOpen((o) => o.filter((x) => x !== id));
  };
  const saveSuggestion = (s: Shot) => {
    if (!s.suggestion.trim()) return;
    update(s.id, { status: 'changed' });
    setOpen((o) => o.filter((x) => x !== s.id));
  };
  const submit = () => setSubmittedNow(true);
  const later = () => navigate(credits);

  /* ---------------- Shot row ---------------- */
  const row = (s: Shot) => {
    const isOpen = open.includes(s.id);
    const isSuggesting = suggesting.includes(s.id);
    const pill = PILL[s.status];
    // Review change: the drawn suggestion (Capacitor reading) as the placeholder
    const example = SHOTS.find((x) => x.id === s.id)?.suggestion;
    return (
      <div key={s.id} className={`hc-v65-shot${isOpen ? ' hc-v65-shot--open' : ''}`}>
        <div className="hc-v65-shot__head">
          <span className="hc-medium-semibold hc-v65-shot__title">{mobile ? s.phoneTitle : s.title}</span>
          <StatusPill label={pill.label} tone={pill.tone} />
          <button type="button" className="hc-v65-link hc-focus-ring" aria-expanded={isOpen} onClick={() => toggle(s.id)}>
            {isOpen ? 'Close' : 'Review'}
          </button>
        </div>
        {isOpen && (
          <div className="hc-v65-shot__body">
            <p className="hc-medium">{s.body}</p>
            {isSuggesting ? (
              <>
                <Input
                  label="Your suggestion" required
                  type="multiline"
                  rows={3}
                  placeholder={example ? `e.g. ${example}` : undefined}
                  value={s.suggestion}
                  onValueChange={(v) => update(s.id, { suggestion: v })}
                />
                <div className="hc-pro-buttons">
                  <Button variant="secondary" onClick={() => saveSuggestion(s)} disabled={!s.suggestion.trim()}>
                    {s.status === 'changed' ? 'Update suggestion' : 'Save suggestion'}
                  </Button>
                  <Button variant="secondary" onClick={() => accept(s.id)}>
                    Accept as written
                  </Button>
                </div>
              </>
            ) : (
              <div className="hc-pro-buttons">
                <Button variant="secondary" onClick={() => accept(s.id)}>
                  Accept
                </Button>
                <Button variant="secondary" onClick={() => setSuggesting((x) => [...x, s.id])}>
                  Suggest a change
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  /* ---------------- Pieces ---------------- */
  const criteria = (
    <ProCard title="Pass criteria">
      <ul className="hc-v65-list hc-medium">
        <li>Capacitor within its printed tolerance</li>
        <li>Charge checked by the maker’s method</li>
        <li>Float switch on attic units</li>
        <li>Panels back on, unit running</li>
      </ul>
    </ProCard>
  );
  const forPro = (
    <ProCard title="For pro review">
      <p className="hc-medium">What supply/return split should flag for review in Phoenix summers?</p>
      <Input
        label="Your answer"
        type="multiline"
        rows={3}
        placeholder={`e.g. ${ANSWER_EXAMPLE}`}
        value={answer}
        onValueChange={setAnswer}
      />
    </ProCard>
  );
  const hint = !allReviewed && <p className="hc-small hc-muted">Review every shot to submit · {shots.length - reviewed} left</p>;

  const submitted = (
    <>
      <Banner tone="success" title="Review submitted · pending acceptance">
        Thanks. We’ll add the $40 fee credit when your review is accepted, usually within 5 business days.
      </Banner>
      <ProKeyValues
        rows={[
          { key: 'Spec', value: 'ac-tune-up v0.1' },
          { key: 'Shots reviewed', value: `${shots.length} of ${shots.length}` },
          { key: 'Changes suggested', value: `${shots.filter((s) => s.status === 'changed').length}` },
          { key: 'Fee credit', value: '$40 · pending acceptance' },
        ]}
      />
    </>
  );
  const empty = <StateBlock title="No specs to review" body="We’ll send you a draft proof spec for your trade when one is ready." />;
  const error = (
    <StateBlock
      kind="error"
      title="Couldn’t load this spec"
      body="Your answers so far are saved. Try again in a moment."
      actionLabel="Try again"
      onAction={() => setScreenState('default')}
    />
  );
  const loading = (
    <div className="hc-v65-stack" aria-busy="true">
      <SkeletonCard label="Loading the spec" avatar={false} />
      <SkeletonCard label="Loading the spec" avatar={false} />
    </div>
  );
  const byState: Record<string, ReactNode> = { submitted, empty, loading, error };
  const special = Object.hasOwn(byState, state) ? byState[state] : null;

  /* ---------------- Phone ---------------- */
  if (mobile) {
    const bottom =
      state === 'submitted' ? (
        <BottomActions primaryLabel="See your credits" onPrimary={later} />
      ) : special ? undefined : (
        <BottomActions primaryLabel="Submit review" onPrimary={submit} primaryDisabled={!allReviewed} secondaryLabel="Save and finish later" onSecondary={later} />
      );
    return (
      <ProAppMobilePage active="earnings" appTitle="Review a spec" onBack={() => navigate(credits)} bottom={bottom}>
        <h1 className="hc-visually-hidden">Review a proof spec</h1>
        {special ?? (
          <>
            <div>
              <p className="hc-large-bold">AC tune-up (split system)</p>
              <p className="hc-small hc-muted">
                ac-tune-up v0.1 · draft · {shots.length} shots · {reviewed} of {shots.length} reviewed
              </p>
            </div>
            <Banner tone="info">$40 fee credit when your review is accepted. Tell us what a pro would really look for.</Banner>
            <div className="hc-v65-shots">{shots.map(row)}</div>
            {criteria}
            {forPro}
            {hint}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="earnings"
      title="Review a proof spec: AC tune-up"
      subtitle="ac-tune-up v0.1 · draft · $40 fee credit when your review is accepted"
      breadcrumb={
        <ConsoleBreadcrumb parent="Earnings" parentTo={earnings} trail={[{ label: 'Fee credits', to: credits }]} current="Review a proof spec" />
      }
    >
      {special ? (
        <ProCard>
          {special}
          {state === 'submitted' && (
            <div>
              <Button onClick={later}>See your credits</Button>
            </div>
          )}
        </ProCard>
      ) : (
        <div className="hc-v65-web__cols hc-web__cols">
          <div className="hc-v65-web__main">
            <ProCard title="Required shots · accept or suggest a change" aside={<span className="hc-small hc-muted">{reviewed} of {shots.length} reviewed</span>}>
              <div className="hc-v65-shots">{shots.map(row)}</div>
            </ProCard>
            <div className="hc-v65-actions">
              <div className="hc-pro-buttons">
                <Button onClick={submit} disabled={!allReviewed}>
                  Submit review
                </Button>
                <Button variant="secondary" onClick={later}>
                  Save and finish later
                </Button>
              </div>
              {hint}
            </div>
          </div>
          <div className="hc-v65-web__side">
            {criteria}
            {forPro}
          </div>
        </div>
      )}
    </ProAppWebPage>
  );
}
