import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProJobsBreadcrumb, ProKeyValues, ProNotLivePage, useProFrom } from './_pro-signup';
import './V57-rate-the-homeowner.css';

type Key = 'access' | 'communication' | 'payment';
const QUESTIONS: { key: Key; label: string; hint: string }[] = [
  { key: 'access', label: 'Access', hint: 'Could you get in and work as agreed?' },
  { key: 'communication', label: 'Communication', hint: 'Clear scope, replies, kept appointments' },
  { key: 'payment', label: 'Payment', hint: 'Change orders and sign-off handled promptly' },
];
type Ratings = Record<Key, number>;
const NONE: Ratings = { access: 0, communication: 0, payment: 0 };

/** 1–5 stars as a radio group (the note: Icon/Material Star and Rating Hollow) */
function Stars({ label, value, onChange, disabled }: { label: string; value: number; onChange: (n: number) => void; disabled?: boolean }) {
  return (
    <div className="hc-v57-stars" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} of 5`}
          className={`hc-v57-star${n <= value ? ' is-on' : ''}`}
          disabled={disabled}
          onClick={() => onChange(n)}
        >
          <Icon name={n <= value ? 'star' : 'rating-hollow'} size={24} />
        </button>
      ))}
    </div>
  );
}

/**
 * V57 Rate the homeowner — Figma B11 section 121:3834: masters mobile 211:44892 / web 211:44893; Held (dispute open)
 * 121:4140, Incomplete (submit disabled) 126:11678, Rating held until review window closes 126:11874 (the J2 Reputation
 * and Rental job sections reuse the masters). P0, under Jobs (Jobs active, as drawn): breadcrumb "Jobs / Rate the
 * homeowner"; the phone's back goes to Jobs. Jobs' completed rows / Job detail would open it.
 * Web: the job line, How was working with this homeowner? (Access, Communication, Payment: 1–5 stars each), Private
 * note to HouseCue (optional), Submit rating / Skip for now; Private, How ratings are used, Review window. Phone: the
 * same form with Submit rating / Skip and the window note.
 * The note's key states: all three ratings required, Submit disabled until set, and the hint names what's missing
 * ("Rate Payment to submit."); Submitted → "Rating held until review window closes" with your ratings; Skipped → asked
 * once more before the window closes (copy written to the note); ?state=held (homeowner opened a dispute: held, as
 * drawn), ?state=closed (window closed: read-only, copy written to the note), ?state=flagged (note flagged, held for
 * staff review, AD14; copy written to the note).
 * Review changes: the job is Jobs' Faucet replacement (Mesa, signed off Nov 17, so the window closes Dec 1) rather than
 * Figma's water heater repair signed off Nov 13, which Jobs (V11) doesn't list; the street address is invented in the
 * prototype's style. "Reviews (V19)" reads "Reviews" and links to V19.
 */
// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of a rating for the homeowner of the demo pro’s signed-off faucet job
export default function RateTheHomeownerScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="jobs" title="Rate the homeowner" subtitle="Not live yet" emptyTitle="No jobs yet" body="Once you go live, you can rate the homeowner after each job is signed off." />
  ) : (
    <RateTheHomeowner {...props} />
  );
}

function RateTheHomeowner(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;

  const [ratings, setRatings] = useState<Ratings>(
    state === 'held' ? { access: 5, communication: 2, payment: 1 } : state === 'flagged' ? { access: 2, communication: 1, payment: 3 } : NONE,
  );
  const [note, setNote] = useState('');
  const [result, setResult] = useState<'submitted' | 'skipped' | null>(null);

  const closed = state === 'closed';
  const held = state === 'held' || state === 'flagged' || result === 'submitted';
  const missing = QUESTIONS.filter((q) => ratings[q.key] === 0).map((q) => q.label);
  const canSubmit = missing.length === 0 && !closed;
  const jobs = `${screenPath('V11', 'pro')}${keep}`;
  const reviews = `${screenPath('V19', 'pro')}${keep}`;

  const jobLine = mobile
    ? 'Faucet replacement · Mesa 85201 · signed off Nov 17'
    : 'Faucet replacement · 1406 S Example Ave, Mesa · signed off Nov 17 · closes Dec 1';

  const hint =
    missing.length === 0
      ? 'All three ratings are required. Closes Dec 1, 14 days after sign-off.'
      : missing.length === 3
        ? 'All three ratings are required. Closes Dec 1, 14 days after sign-off.'
        : `Rate ${missing.join(' and ')} to submit. All three ratings are required. Closes Dec 1.`;

  const privateNote = (
    <Banner tone="info" title="Private">
      The homeowner never sees your rating. It feeds their customer score once they review or the window closes.
    </Banner>
  );

  /* ---------------- Held / submitted: read-only summary ---------------- */
  const summary = (
    <>
      {state === 'held' ? (
        <Banner tone="warning" title="Rating received, held for review">
          The homeowner opened a dispute on this job. Your rating stays out of their score until the dispute closes and it
          passes a retaliation check.
        </Banner>
      ) : state === 'flagged' ? (
        <Banner tone="warning" title="Rating held for review">
          HouseCue staff are reviewing your note. The rating stays out of the homeowner’s score until it’s reviewed.
        </Banner>
      ) : (
        <Banner tone="success" title="Rating held until review window closes">
          Thanks. Your rating counts toward the homeowner&apos;s score once they post their review or the window closes on Dec 1.
          We don&apos;t share whether they have reviewed.
        </Banner>
      )}
      <ProCard title="Your ratings">
        <p className="hc-medium">
          Access {ratings.access} · Communication {ratings.communication} · Payment {ratings.payment}
        </p>
      </ProCard>
      <p className="hc-small hc-muted">
        You can still reply to the homeowner’s public review on{' '}
        <Link className="hc-v57-link hc-focus-ring" to={reviews}>
          Reviews
        </Link>
        .
      </p>
      {!mobile && (
        <div>
          <Button variant="secondary" onClick={() => navigate(jobs)}>
            Back to Jobs
          </Button>
        </div>
      )}
    </>
  );

  const form = (
    <>
      {closed && (
        <Banner tone="info" title="Review window closed">
          It closed Dec 1, 14 days after sign-off. You didn’t rate this homeowner, so nothing was added to their score.
        </Banner>
      )}
      {result === 'skipped' && (
        <Banner tone="info" title="Skipped for now">
          We’ll ask once more before the window closes on Dec 1.
        </Banner>
      )}
      {QUESTIONS.map((q) => (
        <div key={q.key} className="hc-v57-question">
          <p className="hc-medium-semibold">
            {q.label}
            <RequiredMark />
          </p>
          <p className="hc-small hc-muted">{q.hint}</p>
          <Stars
            label={q.label}
            value={ratings[q.key]}
            disabled={closed}
            onChange={(n) => setRatings((r) => ({ ...r, [q.key]: n }))}
          />
        </div>
      ))}
      <Input
        label="Private note to HouseCue"
        placeholder="Staff only. Never shown to the homeowner."
        value={note}
        onValueChange={setNote}
        disabled={closed}
      />
    </>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active="jobs"
        appTitle="Rate the homeowner"
        onBack={() => navigate(jobs)}
        bottom={
          held || closed ? undefined : (
            <BottomActions
              primaryLabel="Submit rating"
              primaryDisabled={!canSubmit}
              onPrimary={() => setResult('submitted')}
              secondaryLabel="Skip"
              onSecondary={() => setResult('skipped')}
            />
          )
        }
      >
        <h1 className="hc-visually-hidden">Rate the homeowner</h1>
        <p className="hc-medium-semibold">{jobLine}</p>
        {held ? (
          summary
        ) : (
          <>
            {privateNote}
            {form}
            {!closed && <p className="hc-small hc-muted">{hint}</p>}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="jobs"
      title="Rate the homeowner"
      subtitle={jobLine}
      breadcrumb={<ProJobsBreadcrumb current="Rate the homeowner" />}
    >
      {held ? (
        summary
      ) : (
        <div className="hc-web__cols">
          <div className="hc-web__col">
            <ProCard title="How was working with this homeowner?">
              {form}
              {!closed && (
                <>
                  <div className="hc-pro-buttons">
                    <Button disabled={!canSubmit} onClick={() => setResult('submitted')}>
                      Submit rating
                    </Button>
                    <Button variant="secondary" onClick={() => setResult('skipped')}>
                      Skip for now
                    </Button>
                  </div>
                  {!canSubmit && missing.length < 3 && <p className="hc-small hc-muted">{hint}</p>}
                </>
              )}
            </ProCard>
          </div>
          <div className="hc-web__col">
            {privateNote}
            <ProCard title="How ratings are used">
              <ul className="hc-v57-list hc-small">
                <li>Scored 1–5 on access, communication and payment.</li>
                <li>Combined with platform events (late cancellations, no-shows, late payments).</li>
                <li>Disputes the homeowner raises and chargebacks never count.</li>
                <li>Notes are screened for abusive or discriminatory wording; flagged ratings are left out until reviewed (AD14).</li>
              </ul>
            </ProCard>
            <ProKeyValues rows={[{ key: 'Review window', value: '14 days after sign-off · closes Dec 1' }]} />
          </div>
        </div>
      )}
    </ProAppWebPage>
  );
}
