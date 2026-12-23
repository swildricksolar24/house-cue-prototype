import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { readReviews, reviewsChanged, scoreOf, ZEPHYRLINE_SCORE, type ScoreBase } from '../../feedback/feedback';
import { Scorecard } from '../../feedback/Scorecard';
import { useFlow } from '../../prototype/flow';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import './C15-vendor-profile.css';

/**
 * C15 Vendor profile — Figma mobile 217:29236, web 217:30149 (J1 Review & book step 2).
 * Variant "Vendor profile (recommendations)" — 300:31943 / 300:32528 (Community contributions step 1).
 * ?state=pending — "Pending verification (Book disabled)" 231:24979 / 242:13611.
 *
 * Review change: rebuilt to the trust-first design ("HouseCue Vendor Profile — Design Review" artifact, customer
 * profile, Nov 25 2026): what HouseCue has checked comes before who the pro is. Every fact says who confirmed it and
 * when; gaps are listed as "Not yet verified"; reviews are read into themes (praised for / complaints), not a score.
 * Review change (richer reviews): After the Job is what HouseCue homeowners answered when they closed out a job with
 * this pro (feedback/feedback.ts): the work, the price, how quickly they responded. A review you leave is added in.
 * The pending state is Desert Peak Cooling, the pro whose background check is still running on C14.
 */

type Fact = { label: string; value: string; state: string };
type Theme = { text: string; level: 'many' | 'several' | 'few' };
type Pro = {
  name: string;
  tradeLine: string;
  tier: string;
  tierTone: StatusTone;
  sub: string;
  subTone: StatusTone;
  rating: string;
  reviews: string;
  readLine: string;
  verified: Fact[];
  notyet: Fact[];
  praise: Theme[];
  complaints: Theme[];
  more: { title: string; text: string }[];
  /** What homeowners answered after their jobs (none yet: new on HouseCue) */
  score?: ScoreBase;
};

const NOT_YET = 'Not yet verified by HouseCue';
const ACC: Fact = { label: 'Arizona Corporation Commission', value: 'Business entity record not checked yet', state: NOT_YET };
const WC: Fact = { label: 'Workers’ comp', value: 'No certificate or exemption on file yet', state: NOT_YET };

const ZEPHYRLINE: Pro = {
  score: ZEPHYRLINE_SCORE,
  name: 'Zephyrline HVAC',
  tradeLine: 'Heating and cooling · Phoenix, AZ',
  tier: 'Preferred',
  tierTone: 'success',
  sub: 'License verified',
  subTone: 'success',
  rating: '4.8',
  reviews: '312 Google reviews',
  readLine: 'Read by HouseCue · Nov 4, 2026 · reviews from 2025–2026',
  verified: [
    { label: 'Arizona ROC license', value: 'ROC 312904 · Air conditioning and refrigeration (CR-39) · Active through Jun 2027', state: 'Verified by HouseCue · Nov 15, 2026 · Arizona ROC' },
    { label: 'ROC complaints', value: '0 open · 0 disciplined · 1 resolved', state: 'Verified by HouseCue · Nov 15, 2026 · Arizona ROC' },
    { label: 'Contractor bond', value: '$15,000 surety bond · $0 paid out', state: 'Verified by HouseCue · Nov 15, 2026 · Arizona ROC' },
    { label: 'Liability insurance', value: '$1M general liability · certificate on file through Mar 2027', state: 'Verified by HouseCue · Nov 10, 2026 · insurer' },
    { label: 'Background check', value: 'Owner and field techs passed', state: 'Verified by HouseCue · Oct 30, 2026' },
    { label: 'Better Business Bureau', value: 'A · 1 complaint in 3 years, resolved', state: 'Verified by HouseCue · Nov 2, 2026 · bbb.org' },
  ],
  notyet: [ACC, WC],
  praise: [
    { text: 'Same-day AC repairs in the summer heat', level: 'many' },
    { text: 'Techs who explain the problem and show photos', level: 'many' },
    { text: 'On time, tidy, and clean up after the job', level: 'several' },
    { text: 'Clear, upfront prices before work starts', level: 'several' },
  ],
  complaints: [
    { text: 'Waits of several days in the busy season', level: 'several' },
    { text: 'Tune-ups that turned into pitches for a new system', level: 'few' },
  ],
  more: [
    { title: 'Services', text: 'Licensed for air conditioning and refrigeration · AC repair and tune-ups, heat pumps, duct cleaning' },
    { title: 'HouseCue track record', text: '126 HouseCue jobs · ★ 4.8 from homeowners · 1 job with you: AC tune-up, Mar 12, 2025' },
    { title: 'About', text: 'Zephyrline HVAC LLC · Arizona license first issued Apr 2014' },
    { title: 'Reports & recourse', text: 'Report to HouseCue, Arizona ROC complaint (ROC 312904), Recovery Fund' },
  ],
};

const DESERT_PEAK: Pro = {
  name: 'Desert Peak Cooling',
  tradeLine: 'Cooling · Phoenix, AZ',
  tier: 'Provisional',
  tierTone: 'warning',
  sub: 'Background check running',
  subTone: 'warning',
  rating: '4.6',
  reviews: '38 Google reviews',
  readLine: 'Read by HouseCue · Nov 12, 2026 · reviews from 2024–2026',
  verified: [
    { label: 'Arizona ROC license', value: 'ROC 340118 · Air conditioning and refrigeration (CR-39) · Active through Feb 2027', state: 'Verified by HouseCue · Nov 12, 2026 · Arizona ROC' },
    { label: 'ROC complaints', value: '0 open · 0 disciplined · 0 resolved', state: 'Verified by HouseCue · Nov 12, 2026 · Arizona ROC' },
  ],
  notyet: [
    { label: 'Background check', value: 'Running · started Nov 10, 2026', state: 'Not yet verified · booking unlocks when it clears' },
    { label: 'Liability insurance', value: 'No certificate on file yet', state: 'Not yet verified · ask the pro for one' },
    { label: 'Court and Attorney General search', value: 'Not run yet', state: NOT_YET },
    { label: 'Better Business Bureau', value: 'Not checked yet', state: NOT_YET },
    ACC,
    WC,
  ],
  praise: [
    { text: 'Quick replies and next-day visits', level: 'many' },
    { text: 'Friendly, patient technicians', level: 'several' },
    { text: 'Fair prices on small repairs', level: 'few' },
  ],
  complaints: [],
  more: [
    { title: 'Services', text: 'Licensed for air conditioning and refrigeration · AC repair, refrigerant, thermostats' },
    { title: 'HouseCue track record', text: 'New on HouseCue: no jobs yet' },
    { title: 'About', text: 'Desert Peak Cooling LLC · Arizona license first issued Feb 2023' },
    { title: 'Reports & recourse', text: 'Report to HouseCue, Arizona ROC complaint (ROC 340118), Recovery Fund' },
  ],
};

const LEVEL = { many: 'Many reviews mention this', several: 'Several reviews mention this', few: 'A few reviews mention this' };
const GAP_SOME = 'HouseCue hasn’t checked these yet. A gap isn’t a red flag, but ask the pro if it matters to you.';
const GAP_ALL = 'HouseCue hasn’t confirmed anything about this business yet. Treat what it says as unverified until we do.';

const PENDING_TITLE = 'Vendor verification in progress';
const PENDING_BODY = 'This pro’s background check is still running. You can compare and message them; booking unlocks once it clears.';
const RECOMMENDED_TITLE = 'Recommended by 9 HouseCue homeowners';

export default function VendorProfile({ variant }: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [params] = useSearchParams();
  const fromUrl = params.get('state') === 'pending';
  const [pending, setPending] = useState(fromUrl);
  useEffect(() => setPending(fromUrl), [fromUrl]);
  const mobile = device === 'mobile';
  const fresh = useNewUser() === 'homeowner';
  reviewsChanged.useChanges();

  const recommendations = variant === 'Vendor profile (recommendations)';
  const pro = pending && !recommendations ? DESERT_PEAK : ZEPHYRLINE;
  // Review & book: Choose is the next step (C16). Community contributions: next step is C90 Recommend a vendor.
  const chooseThisQuote = recommendations ? () => flow.go('C16') : flow.goNext;
  const recommend = recommendations ? flow.goNext : () => flow.go('C90');
  const askQuestion = () => flow.go('C74');

  const header = (
    <div className="hc-c15-head">
      <h1 className="hc-h3">{pro.name}</h1>
      <p className="hc-medium hc-muted">{pro.tradeLine}</p>
      <div className="hc-c15-pills">
        <StatusPill label={pro.tier} tone={pro.tierTone} />
        <StatusPill label={pro.sub} tone={pro.subTone} />
      </div>
      <p className="hc-medium-semibold">
        ★ {pro.rating} · {pro.reviews}
      </p>
    </div>
  );

  const recommendCard = recommendations && (
    <section className="hc-c15-recommend">
      <h2 className="hc-medium-semibold">{RECOMMENDED_TITLE}</h2>
      <p className="hc-small hc-muted">
        {mobile
          ? '2 credited Care Library guide edits · Replace HVAC filter, Clear the condensate line'
          : 'Credited guide edits: Replace HVAC filter · step 4; Clear the condensate line · step 2'}
      </p>
      <Button variant="secondary" size={mobile ? 'medium' : 'small'} onClick={recommend} className="hc-c15-recommend__button">
        Recommend this pro
      </Button>
    </section>
  );

  const pendingBanner = pending && (
    <Banner tone="warning" title={PENDING_TITLE}>
      {PENDING_BODY}
    </Banner>
  );

  const fact = (f: Fact, verified: boolean) => (
    <li key={f.label} className="hc-c15-fact">
      <span className={`hc-c15-fact__icon hc-c15-fact__icon--${verified ? 'verified' : 'notyet'}`}>
        <Icon name={verified ? 'success' : 'in-process'} size={20} />
      </span>
      <span className="hc-c15-fact__text">
        <span className="hc-small hc-muted">{f.label}</span>
        <span className="hc-medium-semibold">{f.value}</span>
        <span className={`hc-small hc-c15-fact__state hc-c15-fact__state--${verified ? 'verified' : 'notyet'}`}>{f.state}</span>
      </span>
    </li>
  );

  const nV = pro.verified.length;
  const nN = pro.notyet.length;
  const checked = (
    <section className="hc-c15-checked" aria-labelledby="hc-c15-checked">
      <h2 className="hc-h4" id="hc-c15-checked">
        Checked by HouseCue
      </h2>
      <p className="hc-small hc-muted">Every fact shows who confirmed it, and when</p>
      <div className="hc-c15-pills hc-c15-checked__tally">
        <StatusPill label={`${nV} verified`} tone={nV > 0 ? 'success' : 'neutral'} />
        <StatusPill label={`${nN} not yet verified`} tone="warning" />
      </div>
      {nV > 0 && <ul className="hc-c15-facts">{pro.verified.map((f) => fact(f, true))}</ul>}
      <h3 className="hc-medium-semibold hc-c15-checked__gap">Not yet verified ({nN})</h3>
      <p className="hc-small hc-muted">{nV > 0 ? GAP_SOME : GAP_ALL}</p>
      <ul className="hc-c15-facts">{pro.notyet.map((f) => fact(f, false))}</ul>
      <button type="button" className="hc-c15-link" onClick={() => flow.go('C32')}>
        How HouseCue checks pros
      </button>
    </section>
  );

  const themes = (list: Theme[], complaint: boolean) => (
    <ul className="hc-c15-themes">
      {list.map((t) => (
        <li key={t.text} className="hc-c15-theme">
          <span className="hc-medium-semibold">
            <span className={complaint ? 'hc-c15-theme__mark--complaint' : 'hc-c15-theme__mark'} aria-hidden>
              {complaint ? '!' : '✓'}
            </span>{' '}
            {t.text}
          </span>
          <span className="hc-small hc-muted">{LEVEL[t.level]}</span>
          <span className="hc-small hc-muted hc-c15-theme__quote">Dated quote not yet available</span>
        </li>
      ))}
    </ul>
  );

  const score = pro.score && scoreOf(pro.score, readReviews(fresh).filter((r) => r.isNew && (r.pro === pro.name || r.pro === 'zephyrline')));
  const afterJob = (
    <section className="hc-c15-card" aria-labelledby="hc-c15-after">
      <h2 className="hc-h4" id="hc-c15-after">
        After the Job
      </h2>
      {score ? (
        <>
          <p className="hc-small hc-muted">
            What {score.count} HouseCue homeowners said when their job was done{score.mine ? ', including you' : ''}
          </p>
          <Scorecard score={score} />
        </>
      ) : (
        <p className="hc-medium">No HouseCue jobs yet. After the first ones, homeowners’ answers about the work, the price and how quickly this pro responded show here.</p>
      )}
    </section>
  );

  const say = (
    <section className="hc-c15-card" aria-labelledby="hc-c15-say">
      <h2 className="hc-h4" id="hc-c15-say">
        What people say
      </h2>
      <div className="hc-c15-score">
        <span className="hc-c15-score__value">{pro.rating}</span>
        <span className="hc-c15-score__text">
          <span className="hc-medium-semibold">{pro.reviews}</span>
          <span className="hc-small hc-muted">{pro.readLine}</span>
        </span>
      </div>
      <h3 className="hc-medium-semibold">Praised for</h3>
      {themes(pro.praise, false)}
      <h3 className="hc-medium-semibold">Complaints</h3>
      {pro.complaints.length > 0 ? (
        themes(pro.complaints, true)
      ) : (
        <p className="hc-medium">
          <strong>No recurring complaints found.</strong> There were no low-rated reviews to read, so this summary rests on
          positive reviews only.
        </p>
      )}
      <details className="hc-c15-sources">
        <summary className="hc-c15-link">See where each theme comes from</summary>
        <p className="hc-small hc-muted">
          HouseCue reads the public reviews and groups what they say. Each theme will link to the dated reviews it comes
          from. {pro.readLine}.
        </p>
      </details>
    </section>
  );

  const more = (
    <section className="hc-c15-card" aria-labelledby="hc-c15-more">
      <h2 className="hc-h4" id="hc-c15-more">
        More about this pro
      </h2>
      <ul className="hc-c15-more">
        {pro.more.map((m) => (
          <li key={m.title} className="hc-c15-more__row">
            <span className="hc-medium-semibold">{m.title}</span>
            <span className="hc-small hc-muted">{m.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );

  // ───────────── Mobile ─────────────
  if (mobile) {
    return (
      <MobileShell
        header={{ title: 'Pro profile' }}
        bottom={
          <BottomActions
            primaryLabel="Choose this quote"
            onPrimary={chooseThisQuote}
            primaryDisabled={pending}
            secondaryLabel="Ask a question"
            onSecondary={askQuestion}
          />
        }
      >
        {header}
        {pendingBanner}
        {recommendCard}
        {checked}
        {afterJob}
        {say}
        {more}
      </MobileShell>
    );
  }

  // ───────────── Web ─────────────
  return (
    <WebShell nav="plan">
      {/* One column in the design's reading order (signed-in web pages stack their columns, shells.css) */}
      <div className="hc-c15-web">
        {pendingBanner}
        <section className="hc-c15-card hc-c15-card--profile">
          {header}
          {recommendCard}
          <div className="hc-c15-web__actions">
            <Button onClick={chooseThisQuote} disabled={pending}>
              Choose this quote
            </Button>
            <Button variant="secondary" onClick={askQuestion}>
              Ask a question
            </Button>
          </div>
        </section>
        {checked}
        {afterJob}
        {say}
        {more}
      </div>
    </WebShell>
  );
}
