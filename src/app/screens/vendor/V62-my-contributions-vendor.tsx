import { Button } from '../../../components/Button/Button';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { useNewUserState } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { NOT_BUILT } from '../../shells/navPaths';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, useProFrom } from './_pro-signup';
import './V62-my-contributions-vendor.css';

type Tab = 'recommendations' | 'guide';

/** Recommendations per month; the last three months are the last 90 days (+5), the three before them 3 */
const MONTHS: { month: string; count: number; recent: boolean }[] = [
  { month: 'Jun', count: 1, recent: false },
  { month: 'Jul', count: 1, recent: false },
  { month: 'Aug', count: 1, recent: false },
  { month: 'Sep', count: 1, recent: true },
  { month: 'Oct', count: 2, recent: true },
  { month: 'Nov', count: 2, recent: true },
];

/** De-identified: area and month only, never the recommender */
const RECENT: { who: string; weight: 'Verified' | 'Partial weight'; quote?: string }[] = [
  { who: 'A homeowner in 85254 · Nov 2026', weight: 'Verified', quote: '“Fixed our leaking water heater the same day and explained everything.”' },
  { who: 'A homeowner in 85018 · Oct 2026', weight: 'Verified', quote: '“Fair price, cleaned up after.”' },
  { who: 'A homeowner in 85251 · Oct 2026', weight: 'Partial weight' },
];

type Suggestion = { id: string; title: string; status: string; tone: StatusTone; meta: string; body: string; pending?: boolean };
const SUGGESTIONS: Suggestion[] = [
  { id: 'toilet', title: 'Fix a running toilet · step 2', status: 'Accepted · credited', tone: 'success', meta: 'Tip accepted Oct 2', body: 'Footnote: “Thanks to Copperwick Pipe Co.”' },
  { id: 'flush', title: 'Flush the water heater · step 4', status: 'Credit removed', tone: 'danger', meta: 'Accepted Aug 14 · text replaced Nov 18', body: 'An approved change replaced your credited text, so your business name came off the footnote.' },
  { id: 'anode', title: 'Water heater anode check · step 1', status: 'Pending review', tone: 'warning', meta: 'Warning wording · sent Nov 6', body: 'Checked by the Care Library agent; an admin decides next.', pending: true },
  { id: 'sink', title: 'Unclog a bathroom sink · step 3', status: 'Declined', tone: 'neutral', meta: 'Text change · sent Oct 12', body: 'Reason: needs a safety note about chemical drain cleaners.' },
];

const HOW_IT_WORKS = [
  'The Care Library agent checks each suggestion for safety and accuracy; an admin approves or declines.',
  'Accepted changes carry a footnote with your business name.',
  'If your credited text is later changed, your name comes off that footnote.',
  'Credited edits show on your public profile.',
];

/**
 * V62 My contributions (vendor) — Figma B16 masters mobile 292:514 / web 292:640 (section 287:8; Guide suggestions tab
 * 308:3656 / 308:3784; Empty / Loading / Error per tab 310:6165… / 312:8562…; J2 "Recommendations & guide credits"
 * 300:52812 / 300:53363). P0, under Account as drawn (Account active): breadcrumb "Account / My contributions" and the
 * phone's back arrow go to V24 Settings.
 * Tabs (#203): Recommendations — Recommended by 14, Last 90 days +5, Verified recommenders 11 of 14, Credited guide
 * edits 1; Recommendations per month (the last 90 days in the dark bars); Recent recommendations (de-identified: area
 * and month, never a name); How it feeds your score; Credited guide edits. Guide suggestions — accepted and credited,
 * credit removed, pending (Edit / Withdraw), declined; Credited / Pending tiles; How guide credits work.
 * Pending's Withdraw takes the suggestion off with a banner; Edit opens the Care Library guide editor, which has no
 * screen yet: disabled, as is See public profile (the pro's public profile, like V22's Preview as homeowner).
 * The Guide suggestions tab opens from ?tab=guide or ?state=guide-suggestions. States per tab: empty, loading, error
 * (as drawn; Guide suggestions keeps its tiles at 0 / "—" and How guide credits work).
 * Review change: the chart's bars carry a text alternative (each month's count) and a legend for the dark "last 90
 * days" bars, which Figma marks by colour only.
 */
export default function MyContributionsVendor(_: ScreenProps) {
  const { device, screenState: rawState, setScreenState } = usePrototype();
  // Review change: a new user (prototype/newUser.ts) sees the empty state, not the sample data
  const screenState = useNewUserState(rawState, ['pro']);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;

  const [tab, setTab] = useState<Tab>(params.get('tab') === 'guide' || state === 'guide-suggestions' ? 'guide' : 'recommendations');
  const [withdrawn, setWithdrawn] = useState<string[]>([]);
  const settings = `${screenPath('V24', 'pro')}${keep}`;
  const guide = tab === 'guide';

  const empty = state === 'empty';
  const loading = state === 'loading';
  const error = state === 'error';

  const subtitle = guide
    ? 'Homeowner recommendations and your Care Library guide suggestions. Credited edits show your business name.'
    : 'Homeowner recommendations and your credited Care Library guide edits. Both show on your public profile.';

  const tabs = (
    <div className="hc-v62-tabs" role="tablist" aria-label="My contributions">
      {(['recommendations', 'guide'] as const).map((t) => (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={tab === t}
          className={['hc-v62-tab', tab === t && 'is-selected'].filter(Boolean).join(' ')}
          onClick={() => setTab(t)}
        >
          {t === 'guide' ? 'Guide Suggestions' : 'Recommendations'}
        </button>
      ))}
    </div>
  );

  const profileLink = (
    <button type="button" className="hc-v62-link hc-focus-ring" disabled title={NOT_BUILT}>
      See public profile ›
    </button>
  );

  const skeleton = (
    <>
      <SkeletonCard label="Loading contributions" />
      <SkeletonCard label="Loading contributions" />
    </>
  );

  /* ---------------- Recommendations ---------------- */
  const max = Math.max(...MONTHS.map((m) => m.count));
  const chart = (
    <figure className="hc-v62-chart">
      <ol className="hc-v62-bars" aria-label="Recommendations per month">
        {MONTHS.map((m) => (
          <li key={m.month} className="hc-v62-bar">
            <span className="hc-v62-bar__count">{m.count}</span>
            <span
              className={['hc-v62-bar__fill', m.recent && 'is-recent'].filter(Boolean).join(' ')}
              style={{ height: `calc((100% - 44px) * ${m.count / max})` }}
              aria-hidden="true"
            />
            <span className="hc-small hc-muted">{m.month}</span>
            <span className="hc-visually-hidden">
              {m.month}: {m.count}
              {m.recent ? ', last 90 days' : ''}
            </span>
          </li>
        ))}
      </ol>
      <figcaption className="hc-v62-legend hc-small hc-muted">
        <span className="hc-v62-swatch is-recent" aria-hidden="true" /> Last 90 days
        <span className="hc-v62-swatch" aria-hidden="true" /> The 90 days before
      </figcaption>
    </figure>
  );

  const scoreRows = (
    <ProKeyValues
      rows={[
        { key: 'Verified, with HouseCue jobs', value: '11 · full weight' },
        { key: 'Other homeowners', value: '3 · partial weight' },
      ]}
    />
  );

  const recRow = (r: (typeof RECENT)[number]) => (
    <li key={r.who} className="hc-v62-rec">
      <div className="hc-v62-rec__head">
        <p className="hc-medium-semibold">{r.who}</p>
        <StatusPill label={r.weight} tone={r.weight === 'Verified' ? 'success' : 'neutral'} />
      </div>
      {r.quote && <p className="hc-small hc-muted">{r.quote}</p>}
    </li>
  );

  const recEmpty = <StateBlock title="No recommendations yet" body="When homeowners recommend you, the count shows here and on your profile." />;
  const recError = (
    <StateBlock
      kind="error"
      title="Couldn’t load recommendations"
      body="Check your connection and try again."
      actionLabel="Try again"
      onAction={() => setScreenState('default')}
    />
  );

  const creditedEdits = (
    <ProCard title="Credited guide edits">
      <p className="hc-medium">Fix a running toilet · step 2 — “Thanks to Copperwick Pipe Co.”</p>
      <p className="hc-medium">
        Flush the water heater · step 4 — credit removed Nov 18 (your text was replaced by an approved change)
      </p>
      <p className="hc-small hc-muted">Credit stays while your accepted text is unchanged.</p>
    </ProCard>
  );

  /* ---------------- Guide suggestions ---------------- */
  const shown = SUGGESTIONS.filter((s) => !withdrawn.includes(s.id));
  const pendingCount = shown.filter((s) => s.pending).length;
  const lastWithdrawn = withdrawn.length > 0 && SUGGESTIONS.find((s) => s.id === withdrawn[withdrawn.length - 1]);

  const guideTiles = (
    <div className="hc-v62-tiles hc-v62-tiles--two">
      <StatTile
        label="Credited"
        value={error ? '—' : empty ? '0' : '1'}
        meta={error ? 'unavailable' : empty ? 'nothing yet' : 'on your public profile'}
      />
      <StatTile
        label="Pending"
        value={error ? '—' : empty ? '0' : String(pendingCount)}
        meta={error ? 'unavailable' : empty ? 'nothing yet' : 'admin decides'}
      />
    </div>
  );
  const howItWorks = (
    <ProCard title="How guide credits work">
      <ul className="hc-v62-bullets hc-medium">
        {HOW_IT_WORKS.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
    </ProCard>
  );
  const suggestionCards = (
    <ul className="hc-v62-cards">
      {shown.map((s) => (
        <li key={s.id}>
          <ProCard title={s.title} aside={<StatusPill label={s.status} tone={s.tone} />}>
            <p className="hc-small hc-muted">{s.meta}</p>
            <p className="hc-small">{s.body}</p>
            {s.pending && (
              <div className="hc-v62-actions">
                <Button variant="tertiary" size="small" icon="edit" aria-label={`Edit ${s.title}`} disabled title={NOT_BUILT} />
                <button type="button" className="hc-v62-link hc-focus-ring" onClick={() => setWithdrawn((w) => [...w, s.id])}>
                  Withdraw
                </button>
              </div>
            )}
          </ProCard>
        </li>
      ))}
    </ul>
  );
  const withdrawnBanner = lastWithdrawn && (
    <Banner tone="info" title={`Withdrawn: ${lastWithdrawn.title}`}>
      The suggestion won’t be reviewed. You can suggest a change on that step again any time.
    </Banner>
  );
  const guideEmpty = (
    <StateBlock
      title="No guide suggestions yet"
      body="Open any Care Library guide and choose Suggest a change on a step. Credited edits show your business name."
    />
  );
  const guideError = (
    <StateBlock
      kind="error"
      title="Couldn’t load your guide suggestions"
      body="Check your connection and try again."
      actionLabel="Try again"
      onAction={() => setScreenState('default')}
    />
  );
  const guideMain = empty ? guideEmpty : error ? guideError : (
    <>
      {withdrawnBanner}
      {suggestionCards}
    </>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active="account" appTitle="My contributions" onBack={() => navigate(settings)}>
        <h1 className="hc-visually-hidden">My contributions</h1>
        {tabs}
        {loading ? (
          skeleton
        ) : guide ? (
          <>
            {guideTiles}
            {guideMain}
          </>
        ) : empty ? (
          recEmpty
        ) : error ? (
          recError
        ) : (
          <>
            <div>
              <p className="hc-large-bold">Recommended by 14 HouseCue homeowners</p>
              <p className="hc-small hc-muted">+5 in the last 90 days</p>
            </div>
            {chart}
            {scoreRows}
            <p className="hc-small hc-muted">Recommendations are part of Reputation, 30% of your Network score. Names are never shown.</p>
            <ul className="hc-v62-recs">{recRow(RECENT[0])}</ul>
            {profileLink}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="account"
      title="My contributions"
      subtitle={subtitle}
      breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={settings} current="My contributions" />}
    >
      {tabs}
      {loading ? (
        skeleton
      ) : guide ? (
        <div className="hc-v62-web__cols">
          <div className="hc-web__col">{guideMain}</div>
          <div className="hc-web__col hc-v62-web__side">
            {guideTiles}
            {howItWorks}
          </div>
        </div>
      ) : empty ? (
        recEmpty
      ) : error ? (
        recError
      ) : (
        <>
          <div className="hc-v62-tiles">
            <StatTile label="Recommended by" value="14" meta="HouseCue homeowners" />
            <StatTile label="Last 90 days" value="+5" meta="3 in the 90 days before" />
            <StatTile label="Verified recommenders" value="11 of 14" meta="full weight" />
            <StatTile label="Credited guide edits" value="1" meta="1 credit removed Nov 18" />
          </div>
          <div className="hc-v62-web__cols">
            <div className="hc-web__col">
              <ProCard title="Recommendations per month">{chart}</ProCard>
              <ProCard title="Recent recommendations">
                <ul className="hc-v62-recs">{RECENT.map(recRow)}</ul>
              </ProCard>
            </div>
            <div className="hc-web__col hc-v62-web__side">
              <ProCard title="How it feeds your score">
                {scoreRows}
                <p className="hc-small hc-muted">
                  Recommendations are part of Reputation, 30% of your Network score. Homeowners with a verified home and
                  completed HouseCue jobs count fully; others count partly, up to a cap. One per homeowner.
                </p>
              </ProCard>
              {creditedEdits}
              {profileLink}
            </div>
          </div>
        </>
      )}
    </ProAppWebPage>
  );
}
