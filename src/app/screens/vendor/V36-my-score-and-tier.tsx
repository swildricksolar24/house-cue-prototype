import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProTable, useProFrom } from './_pro-signup';
import './V36-my-score-and-tier.css';

type Tier = 'Preferred' | 'Approved' | 'Probationary' | 'Below 60' | 'Provisional';
type Standing = {
  score: number;
  tier: Tier;
  range: string;
  /** Reputation, Complaints, Compliance, Stability, Operations (they add up to the score) */
  parts: [number, number, number, number, number];
  /** Web "How to raise it" */
  raise: string;
  /** Phone: the line under the parts */
  phone: string;
};

const WEIGHTS = [
  ['Reputation', 30],
  ['Complaints', 25],
  ['Compliance', 20],
  ['Stability', 15],
  ['Operations', 10],
] as const;

/** As drawn (Approved, 78) and the note's other tiers; figures written to the tier lines 85 / 70 / 60 */
const STANDING: Record<string, Standing> = {
  default: {
    score: 78,
    tier: 'Approved',
    range: '70–84',
    parts: [24, 21, 14, 12, 7],
    raise: 'Renew insurance before Dec 1 (+4). Reply to requests within 4 hours (+3).',
    phone: '7 points to Preferred: renew insurance on time and reply to requests within 4 hours.',
  },
  preferred: {
    score: 87,
    tier: 'Preferred',
    range: '85+',
    parts: [27, 23, 18, 12, 7],
    raise: 'Keep insurance current and reply to requests within 4 hours to stay at 85 or above.',
    phone: 'You’re Preferred: keep insurance current and reply to requests within 4 hours to stay there.',
  },
  probationary: {
    score: 64,
    tier: 'Probationary',
    range: '60–69',
    parts: [20, 17, 11, 10, 6],
    raise: 'Renew insurance before Dec 1 (+4). Reply to requests within 4 hours (+3). That reaches Approved.',
    phone: '6 points to Approved: renew insurance on time and reply to requests within 4 hours.',
  },
  'below-60': {
    score: 55,
    tier: 'Below 60',
    range: 'under 60',
    parts: [18, 14, 10, 8, 5],
    raise: 'To reach 60: renew insurance before Dec 1 (+4) and send complete proof photos on your next job (+2).',
    phone: '5 points to 60: renew insurance on time and send complete proof photos on your next job.',
  },
  'provisional-beta': {
    score: 58,
    tier: 'Provisional',
    range: 'beta seat',
    parts: [18, 16, 10, 8, 6],
    raise: 'Keep proof photos complete (+1) and reply to requests within 4 hours (+1).',
    phone: '2 points to 60: keep proof photos complete and reply to requests within 4 hours.',
  },
};

const UNLOCKS: { tier: Tier; title: string; description: string }[] = [
  { tier: 'Preferred', title: 'Preferred (85+)', description: 'Top-performer badge, no holdback, ranked higher, service plans' },
  { tier: 'Approved', title: 'Approved (70–84)', description: 'In-network requests, service plans' },
  { tier: 'Probationary', title: 'Probationary (60–69)', description: 'In-network requests' },
  { tier: 'Below 60', title: 'Below 60', description: '“Building standing”, mostly out-of-network leads' },
];

/**
 * V36 My score and tier — Figma B11 mobile / web masters 211:44862 / 211:44863 (section 57:807; J2 Reputation & standing
 * 217:10860 / 217:11999; "Provisional with beta seat" 481:15111). P0, under Account (Account active, as drawn).
 * Web: "My score and tier · Score 78 · Approved · updated daily", Score / Tier tiles, the Part / Weight / You table, What
 * each tier unlocks, How to raise it (Disagree with an input? File it in Help → V28), the proof-photo note. Phone: "My
 * standing", the two tiles, the parts with their weights, how many points to the next tier, the proof-photo note.
 * Breadcrumb "Account / My score and tier" (Account → V24); the phone's back goes to V24.
 * Review changes: the current tier's row in What each tier unlocks carries a "Your tier" pill; the Preferred state shows
 * the Top performer badge (the note: "Preferred → badge").
 * States (the note's key states; only Approved and Provisional are drawn, the rest written to the tier lines 85 / 70 / 60):
 * ?state=preferred (87, badge), probationary (64), below-60 (55, how to reach 60), provisional-beta (as drawn: "Phoenix
 * beta seat · HVAC", 58; review change: Figma keeps the 78 parts and says "2 points to Approved": the parts add up to 58
 * here and it says "2 points to 60", the line where Provisional ends), tier-changed (notice), input-disputed (pending).
 */
export default function MyScoreAndTier(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;
  const s = STANDING[state] ?? STANDING.default;
  // Review change: a new pro (prototype/newUser.ts) has no score yet: dashes, "Not rated yet", and how the score starts
  const fresh = inProSetup() && state === 'default';
  const score = fresh ? '—' : String(s.score);
  const tierName = fresh ? 'Not rated yet' : s.tier;
  const part = (i: number) => (fresh ? '—' : String(s.parts[i]));
  const startNote = 'Your score starts with your first jobs: reply to requests within 4 hours, send complete proof photos and keep your insurance current.';
  const account = `${screenPath('V24', 'pro')}${keep}`;
  // ?via=score: Help's breadcrumb reads Account / My score and tier / Help and support
  const help = `${screenPath('V28', 'pro')}?${[from ? `from=${from}` : '', 'via=score'].filter(Boolean).join('&')}`;

  const notice =
    state === 'tier-changed' ? (
      <Banner tone="success" title="Tier changed: Probationary → Approved">
        Your score passed 70 on Nov 15. In-network requests and service plans are open to you.
      </Banner>
    ) : state === 'input-disputed' ? (
      <Banner tone="info" title="Input in review · Complaints">
        You disputed a complaint from Nov 3. We review it within 5 business days; your score stays as it is until then.
      </Banner>
    ) : state === 'provisional-beta' ? (
      <Banner tone="info" title="Phoenix beta seat · HVAC">
        You joined after your ROC license and insurance were verified. You stay Provisional in the app until your score
        qualifies.
      </Banner>
    ) : state === 'below-60' ? (
      <Banner tone="warning" title="Building standing">
        Below 60 you get mostly out-of-network leads. Reach 60 for in-network requests.
      </Banner>
    ) : null;

  const badge = s.tier === 'Preferred' && <StatusPill label="Top performer" tone="success" />;
  const tiles = (
    <div className="hc-v36-tiles">
      <StatTile label="Score" value={score} meta={mobile ? undefined : 'of 100'} />
      <StatTile label="Tier" value={tierName} meta={mobile ? undefined : fresh ? 'after your first jobs' : s.range} />
    </div>
  );
  const proofNote = <p className="hc-small hc-muted">Clear, complete proof photos on every job earn Operations points.</p>;

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active="account" appTitle="My standing" onBack={() => navigate(account)}>
        <h1 className="hc-visually-hidden">My score and tier</h1>
        {notice}
        {tiles}
        {badge}
        <ProKeyValues rows={WEIGHTS.map(([name, weight], i) => ({ key: `${name} (${weight})`, value: part(i) }))} />
        <p className="hc-small hc-muted">{fresh ? startNote : s.phone}</p>
        {proofNote}
        {!fresh && (
          <Link className="hc-v36-link hc-focus-ring hc-small" to={help}>
            Disagree with an input? File it in Help.
          </Link>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="account"
      title="My score and tier"
      subtitle={fresh ? 'Not rated yet · starts with your first jobs' : `Score ${s.score} · ${s.tier} · updated daily`}
      breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={account} current="My score and tier" />}
    >
      {notice}
      <div className="hc-v36-web__cols hc-web__cols">
        <div className="hc-web__col">
          {tiles}
          {badge}
          <ProTable head={['Part', 'Weight', 'You']} rows={WEIGHTS.map(([name, weight], i) => [name, String(weight), part(i)])} />
        </div>
        <div className="hc-web__col">
          <ProCard title="What each tier unlocks">
            {UNLOCKS.map((u) => (
              <div key={u.tier} className="hc-v36-unlock">
                <ListRow icon="check" title={u.title} description={u.description} />
                {!fresh && u.tier === s.tier && <StatusPill label="Your tier" tone="info" />}
              </div>
            ))}
          </ProCard>
          <ProCard title="How to raise it">
            <p className="hc-medium">{fresh ? startNote : s.raise}</p>
            {!fresh && (
              <Link className="hc-v36-link hc-focus-ring hc-medium-semibold" to={help}>
                Disagree with an input? File it in Help.
              </Link>
            )}
          </ProCard>
        </div>
      </div>
      {proofNote}
    </ProAppWebPage>
  );
}
