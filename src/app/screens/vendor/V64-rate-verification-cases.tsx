import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { screenPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { NOT_BUILT } from '../../shells/navPaths';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, ProChip, ProKeyValues, useProFrom } from './_pro-signup';
import './V64-rate-verification-cases.css';

type Rating = 'Pass' | 'Fail' | 'Unclear';
type Case = {
  photos: { web: string; phone: string; viewer: string }[];
  spec: string;
  specText: string;
  phoneSpecText: string;
};

/**
 * Review change: no plumbing cases. The signed-in pro (Copperwick Pipe Co.) is a plumber, and a rater never gets cases
 * from their own metro and trade, so Figma's case 14 (a water heater T&P discharge, which assumed a Tucson HVAC rater) is
 * swapped for an AC tune-up check in the same shape. The cases after it are invented so Submit has somewhere to go: an AC
 * tune-up and a ceiling fan install (electrical).
 */
const CASES: Case[] = [
  {
    photos: [
      { web: 'Photo 1 · condensate line and trap', phone: 'condensate line and trap', viewer: 'condensate line and trap' },
      { web: 'Photo 2 · where the condensate line ends', phone: 'where the condensate line ends', viewer: 'where the condensate line ends' },
    ],
    spec: 'Spec · ac-tune-up v0.1 · Condensate drain',
    specText:
      'The line has a trap, slopes down its whole length, has a float switch at the pan, and ends at a drain or outside, not capped or into a wall.',
    phoneSpecText: 'Trap, slopes down all the way, float switch at the pan, ends at a drain or outside.',
  },
  {
    photos: [
      { web: 'Photo 1 · capacitor with its printed rating', phone: 'capacitor with its printed rating', viewer: 'capacitor with its printed rating' },
      { web: 'Photo 2 · meter reading', phone: 'meter reading', viewer: 'meter reading' },
    ],
    spec: 'Spec · ac-tune-up v0.1 · Capacitor reading',
    specText: 'The meter reading and the capacitor’s printed rating are both legible, and the reading is within the printed tolerance.',
    phoneSpecText: 'Reading and printed rating both legible; reading within tolerance.',
  },
  {
    photos: [
      { web: 'Photo 1 · ceiling box label', phone: 'ceiling box label', viewer: 'ceiling box label' },
      { web: 'Photo 2 · fan bracket fastened to the box', phone: 'fan bracket fastened to the box', viewer: 'fan bracket fastened to the box' },
    ],
    spec: 'Spec · ceiling-fan-install v0.1 · Box rating',
    specText: 'The box label reads “acceptable for fan support” and the fan bracket is screwed to the box, not to the drywall.',
    phoneSpecText: 'Box rated for fan support; bracket screwed to the box.',
  },
];

const CAP = 25;
const CREDIT = 1.5;

/**
 * V64 Rate verification cases — Figma B17 (Cross-role · Agent decisions) section 466:175: mobile 468:448 (case),
 * 468:518 (Ratings paused), 468:565 (Case reopened), 503:3891 (Photo full screen), 505:4392 (Empty), 505:4520 (Daily cap),
 * 505:4644 (Loading), 505:4776 (Error), web 468:600; on J2's Nov 17 "Proof photos, rating and credits" section
 * (486:59908 / 486:59391). Under Earnings as drawn (Earnings active): breadcrumb "Earnings / Fee credits / Rate verification
 * cases" (Earnings → V16, Fee credits → V66 Fee credits ledger); the phone's back arrow goes to Fee credits. Reached from
 * V66 and from V67 once joined.
 * Case (the QA Nov 17 note): two photos (240pt on the phone with a 1 / 2 pager and "Swipe for photo 2" — arrows stand in
 * for the swipe), the spec line, Pass / Fail / Unclear and a note (needed for Fail or Unclear: Submit stays off until it is
 * written). Check cases look the same as real ones; no price, vendor or homeowner, never the rater's own metro and trade.
 * As drawn, Fail is picked with the note filled in (here: Pro Demo on the shortcuts panel). Submit rating counts the
 * case (+$1.50 pending) and opens the next one; Skip moves on with no credit; at 25 rated the daily cap shows. Case 14 is an AC tune-up (review change: Figma's is plumbing, the
 * sample pro's own trade); cases after it are invented (capacitor, ceiling fan box).
 * Tapping or clicking a photo opens it full screen (?state=viewer, photo 2 as drawn): arrow keys or the arrows move between
 * shots, Escape or "Back to rating" closes it.
 * Review change: dates move inside the Oct 6, 2026 – Jan 6, 2027 beta (V67): reopened rated Nov 3, reported Nov 10
 * (Figma: Mar 2 / Mar 9); paused re-check by Nov 28 (Figma: Mar 12).
 * States: ?state=paused (agreement 78%, credits on hold; "How ratings are checked" has no screen: disabled),
 * ?state=reopened (a case rated Pass came back as a warranty callback; "Back to cases"), ?state=empty,
 * ?state=daily-cap ("See your credits" → V66, "Back to Earnings" → V16), ?state=loading, ?state=error (Try again).
 * Figma draws Paused / Reopened / Full screen / Empty / Daily cap / Loading / Error on the phone only; web shows the same
 * content in its layout (review change). Review change: web's full-screen viewer is an overlay with Back to rating.
 */
export default function RateVerificationCases(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;

  // Review change: the new pro hasn't rated any cases: they start at case 1 of 25 with 0 rated and $0.00 pending (they
  // used to start at the Pro Demo's case 14, 13 rated, $19.50 pending); the cases themselves are the same
  const newPro = useNewUser() === 'pro';
  const firstCase = newPro ? 1 : 14;
  const [caseNo, setCaseNo] = useState(firstCase);
  const [rated, setRated] = useState(state === 'daily-cap' ? CAP : newPro ? 0 : 13);
  const [pending, setPending] = useState(state === 'daily-cap' ? CAP * CREDIT : newPro ? 0 : 19.5);
  // Review change: everyone starts with no rating picked and the note blank (the drawn note is the placeholder), as
  // each next case does; the drawn answer (Fail with its note) is the helper menu's Pro Demo fill-in
  const drawnNote = mobile
    ? 'No trap; line ends capped at the pan'
    : 'No trap, and the line ends in a cap at the pan; can’t see where it drains.';
  const [rating, setRating] = useState<Rating | null>(null);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState(0);
  const [viewer, setViewer] = useState<number | null>(state === 'viewer' ? 1 : null);

  const earnings = `${screenPath('V16', 'pro')}${keep}`;
  const credits = `${screenPath('V66', 'pro')}${keep}`;
  const current = CASES[(caseNo - firstCase) % CASES.length];
  const capped = rated >= CAP || state === 'daily-cap';
  const needsNote = rating === 'Fail' || rating === 'Unclear';
  const canSubmit = rating !== null && (!needsNote || note.trim().length > 0);
  const money = (n: number) => `$${n.toFixed(2)}`;

  const next = (counted: boolean) => {
    if (counted) {
      setRated((r) => r + 1);
      setPending((p) => p + CREDIT);
    }
    setCaseNo((c) => c + 1);
    setRating(null);
    setNote('');
    setPhoto(0);
  };

  // Web viewer: arrow keys move between shots, Escape closes
  useEffect(() => {
    if (viewer === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setViewer((v) => (v === null ? v : Math.min(v + 1, current.photos.length - 1)));
      if (e.key === 'ArrowLeft') setViewer((v) => (v === null ? v : Math.max(v - 1, 0)));
      if (e.key === 'Escape') setViewer(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewer, current.photos.length]);

  /* ---------------- Pieces ---------------- */
  const ratingForm = (
    <div className="hc-v64-rate">
      <span className="hc-input__label">
        Rating
        <RequiredMark />
      </span>
      <div className="hc-pro-chips" role="group" aria-label="Rating">
        {(['Pass', 'Fail', 'Unclear'] as Rating[]).map((r) => (
          <ProChip key={r} label={r} selected={rating === r} onClick={() => setRating(r)} />
        ))}
      </div>
      <Input
        label="Note"
        required={needsNote}
        helper="Needed for Fail or Unclear"
        type="multiline"
        rows={3}
        placeholder={`e.g. ${drawnNote}`}
        value={note}
        onValueChange={setNote}
      />
    </div>
  );

  const specBlock = (
    <div className="hc-v64-spec">
      <p className="hc-small hc-muted">{current.spec}</p>
      <p className="hc-medium">{mobile ? current.phoneSpecText : current.specText}</p>
    </div>
  );

  const pager = (n: number, set: (i: number) => void, label: string) => (
    <div className="hc-v64-pager">
      <button type="button" className="hc-v64-pager__btn" aria-label={`Previous ${label}`} disabled={n === 0} onClick={() => set(n - 1)}>
        <span aria-hidden="true">←</span>
      </button>
      <span className="hc-small">
        {n + 1} / {current.photos.length}
      </span>
      <button
        type="button"
        className="hc-v64-pager__btn"
        aria-label={`Next ${label}`}
        disabled={n === current.photos.length - 1}
        onClick={() => set(n + 1)}
      >
        <span aria-hidden="true">→</span>
      </button>
    </div>
  );

  const viewerBody =
    viewer !== null ? (
      <div className="hc-v64-viewer__body">
        <ImagePlaceholder
          label={`Photo ${viewer + 1} of ${current.photos.length} · ${current.photos[viewer].viewer}${mobile ? ' · pinch to zoom' : ''}`}
          height={mobile ? 420 : 480}
        />
        {pager(viewer, (i) => setViewer(i), 'photo')}
        <p className="hc-small hc-muted">
          {mobile ? 'Swipe left or right between shots · double-tap to zoom' : 'Arrow keys move between shots · Escape closes'}
        </p>
      </div>
    ) : null;

  const paused = (
    <>
      <Banner tone="warning" title="Your ratings are paused">
        Your agreement with check cases is 78%, below the 85% needed. Credits from the last 14 days are on hold while a person
        re-checks your past ratings.
      </Banner>
      <ProKeyValues
        rows={[
          { key: 'Agreement, last 50 cases', value: '78%' },
          { key: 'Credits on hold', value: '$12.00' },
          { key: 'Re-check finishes by', value: 'Nov 28' },
        ]}
      />
      <button type="button" className="hc-v64-link" disabled title={NOT_BUILT}>
        How ratings are checked
      </button>
    </>
  );

  const reopened = (
    <>
      <Banner tone="info" title="A case you rated was reopened">
        You rated this AC tune-up Pass on Nov 3. On Nov 10 the homeowner reported water under the air handler (warranty
        callback), so the case is open again.
      </Banner>
      <ImagePlaceholder label="Photo you rated · condensate trap, Nov 3" height={240} />
      <p className="hc-medium">This doesn’t change your credits on its own. Reopened cases help us tune the spec and the checks.</p>
    </>
  );
  const backToCases = () => setScreenState('default');

  const empty = (
    <StateBlock title="No cases right now" body="New verification cases show up here. You never get cases from your own metro and trade." />
  );
  const cap = (
    <div className="hc-v64-cap">
      <StateBlock
        title="Daily cap reached"
        body="You’ve rated 25 cases today. New cases open tomorrow at 6 AM; today’s credits are pending agreement checks."
        icon="clock"
      />
      <div className="hc-pro-buttons hc-v64-cap__buttons">
        <Button onClick={() => navigate(credits)}>See your credits</Button>
        <Button variant="secondary" onClick={() => navigate(earnings)}>
          Back to Earnings
        </Button>
      </div>
    </div>
  );
  const error = (
    <StateBlock
      kind="error"
      title="Couldn’t load cases"
      body="Check your connection and try again. Ratings you already sent are saved."
      actionLabel="Try again"
      onAction={() => setScreenState('default')}
    />
  );
  const loading = (
    <div className="hc-v64-stack" aria-busy="true">
      <SkeletonCard label="Loading cases" avatar={false} />
      <SkeletonCard label="Loading cases" avatar={false} />
    </div>
  );

  // A state from ?state= shows its own page; otherwise the daily cap, once it is reached
  const byState: Record<string, ReactNode> = { paused, reopened, empty, loading, error };
  const special = Object.hasOwn(byState, state) ? byState[state] : capped ? cap : null;
  // The rating form shows on a case (not a state's own page, nor the phone's full-screen photo)
  const ratingShowing =!special && !(mobile && viewer !== null);
  useDemoActions(
    ratingShowing
      ? [
          {
            label: 'Pro Demo',
            onClick: () => {
              setRating('Fail');
              setNote(drawnNote);
            },
          },
        ]
      : [],
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    if (viewer !== null) {
      return (
        <ProAppMobilePage
          active="earnings"
          appTitle="Rate cases"
          onBack={() => setViewer(null)}
          backInPage
          bottom={<BottomActions primaryLabel="Back to rating" onPrimary={() => setViewer(null)} />}
        >
          <h1 className="hc-visually-hidden">Photo full screen</h1>
          {viewerBody}
        </ProAppMobilePage>
      );
    }
    const bottom =
      state === 'reopened' ? (
        <BottomActions primaryLabel="Back to cases" onPrimary={backToCases} />
      ) : special ? undefined : (
        <BottomActions
          primaryLabel="Submit rating"
          onPrimary={() => next(true)}
          primaryDisabled={!canSubmit}
          secondaryLabel="Skip this case"
          onSecondary={() => next(false)}
        />
      );
    return (
      <ProAppMobilePage active="earnings" appTitle="Rate cases" onBack={() => navigate(credits)} bottom={bottom}>
        <h1 className="hc-visually-hidden">Rate verification cases</h1>
        {special ?? (
          <>
            <div>
              <p className="hc-medium-semibold">
                Case {caseNo} of {CAP} today
              </p>
              <p className="hc-small hc-muted">$1.50 per case · never your own metro and trade</p>
            </div>
            <button type="button" className="hc-v64-photo" onClick={() => setViewer(photo)} aria-label="Open photo full screen">
              <ImagePlaceholder
                label={`Photo ${photo + 1} of ${current.photos.length} · ${current.photos[photo].phone} · tap to zoom`}
                height={240}
              />
            </button>
            {pager(photo, setPhoto, 'photo')}
            <p className="hc-small hc-muted hc-v64-center">
              Swipe for photo {photo === 0 ? 2 : 1} · tap to open full screen
            </p>
            {specBlock}
            {ratingForm}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="earnings"
      title="Rate verification cases"
      subtitle={`Case ${caseNo} of ${CAP} today · $1.50 fee credit per case · you never see cases from your own metro and trade`}
      breadcrumb={
        <ConsoleBreadcrumb parent="Earnings" parentTo={earnings} trail={[{ label: 'Fee credits', to: credits }]} current="Rate verification cases" />
      }
    >
      <div className="hc-v64-web__cols hc-web__cols">
        <div className="hc-v64-web__main">
          {special ? (
            <ProCard>
              {special}
              {state === 'reopened' && (
                <div>
                  <Button onClick={backToCases}>Back to cases</Button>
                </div>
              )}
            </ProCard>
          ) : (
            <ProCard>
              <div className="hc-v64-photos">
                {current.photos.map((p, i) => (
                  <button key={p.web} type="button" className="hc-v64-photo" onClick={() => setViewer(i)} aria-label={`Open ${p.web} full screen`}>
                    <ImagePlaceholder label={p.web} height={240} />
                  </button>
                ))}
              </div>
              <p className="hc-small hc-muted">
                Click a photo to open it full screen; arrow keys move between shots. Time and place checks passed; no price, vendor
                or homeowner shown.
              </p>
              {specBlock}
              {ratingForm}
              <div className="hc-pro-buttons">
                <Button onClick={() => next(true)} disabled={!canSubmit}>
                  Submit rating
                </Button>
                <Button variant="secondary" onClick={() => next(false)}>
                  Skip
                </Button>
              </div>
            </ProCard>
          )}
        </div>
        <div className="hc-v64-web__side">
          <ProCard>
            <ProKeyValues
              rows={[
                { key: 'Today', value: `${rated} rated · ${money(pending)} pending` },
                { key: 'Daily cap', value: `${CAP} cases` },
              ]}
            />
          </ProCard>
        </div>
      </div>

      {viewer !== null && (
        <div className="hc-v64-viewer" role="dialog" aria-modal="true" aria-label="Photo full screen">
          <div className="hc-v64-viewer__panel">
            {viewerBody}
            <div>
              <Button onClick={() => setViewer(null)}>Back to rating</Button>
            </div>
          </div>
        </div>
      )}
    </ProAppWebPage>
  );
}
