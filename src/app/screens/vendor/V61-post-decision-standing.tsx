import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { getProPlan, hasProPlan, inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProNotLivePage, ProTable, useProFrom } from './_pro-signup';
import './V61-post-decision-standing.css';

/** The quote, as V10 Quote builder builds it */
const LINES = [
  { item: 'Labor, 2 hours', phone: 'Labor · 2 h', type: 'Labor', amount: '$230' },
  { item: 'Heating element, 4500 W', phone: 'Part · heating element', type: 'Part', amount: '$64' },
  { item: 'Trip fee', phone: 'Trip fee', type: 'Fee (100% yours)', amount: '$79' },
];

type Outcome = 'lost' | 'won' | 'no-winner';
type Standing = {
  pill: string;
  tone: StatusTone;
  summary: string;
  subtitle: string;
  rows: { key: string; value: string }[];
  activity: { key: string; value: string }[];
  note: string;
};

const STANDING: Record<Outcome, Standing> = {
  lost: {
    pill: 'Lost',
    tone: 'danger',
    summary: 'Lost: 12.4% above winner; customer prefers price',
    subtitle: 'Decided Thu, Nov 21 · the homeowner booked another pro. Your quote: $373, revision 2.',
    rows: [
      { key: 'Final rank', value: '#2 of 5' },
      { key: 'Price vs winner', value: '12.4% higher' },
      { key: 'Start date', value: '1 day after the winner' },
      { key: 'Warranty', value: 'Same as the winner' },
      { key: 'Deciding factor', value: 'Price' },
      // Review change: what the homeowner told them
      { key: 'What the homeowner said', value: '“The price is too high. We liked your answers.”' },
    ],
    activity: [
      { key: 'Homeowner views of your quote', value: '4' },
      { key: 'Messages and questions', value: '3 exchanged' },
    ],
    note: 'The winning pro is not named. Price vs the winner is exact, not rounded. The deciding factor is the part of the homeowner’s ranking that made the biggest difference.',
  },
  won: {
    pill: 'Won',
    tone: 'success',
    summary: 'Won: best warranty; customer prefers quality',
    subtitle: 'Decided Thu, Nov 21 · the homeowner booked your quote. Your quote: $373, revision 2.',
    rows: [
      { key: 'Final rank', value: '#1 of 5' },
      { key: 'Price vs runner-up', value: '3.8% higher' },
      { key: 'Start date', value: 'Same as the runner-up' },
      { key: 'Warranty', value: '2 years longer than the runner-up' },
      { key: 'Deciding factor', value: 'Warranty' },
    ],
    activity: [
      { key: 'Homeowner views of your quote', value: '9' },
      { key: 'Messages and questions', value: '5 exchanged' },
    ],
    note: 'The runner-up is not named. Price vs the runner-up is exact, not rounded. The deciding factor is the part of the homeowner’s ranking that made the biggest difference.',
  },
  // Not drawn; the note: "no winner: final rank only, no price % or deciding factor"
  'no-winner': {
    pill: 'No winner',
    tone: 'neutral',
    summary: 'No winner: the request expired without a booking',
    subtitle: 'Closed Thu, Nov 21 · the request expired without a booking. Your quote: $373, revision 2.',
    rows: [{ key: 'Final rank', value: '#2 of 5' }],
    activity: [
      { key: 'Homeowner views of your quote', value: '4' },
      { key: 'Messages and questions', value: '3 exchanged' },
    ],
    note: 'No pro was booked, so there’s no price comparison or deciding factor.',
  },
};

/**
 * V61 Post-decision standing — Figma J2 mobile 216:4686, web 216:6653 (B11 masters 212:6071 / 212:6072, section
 * 193:5592; Won frames 194:17345… / 194:17513…). P0, Pro only, under Requests (Requests active, as drawn): the quote
 * history of a decided request. Breadcrumb "Requests / Quote history" and the phone's back arrow go to V09 Requests.
 * Web: "Quote history · water heater not heating" with the decision line, Open request (V09 with the request selected) /
 * Back to requests; Line items (V10's quote, $373) and Final standing (pill, summary, rank, price vs the winner, start
 * date, warranty, deciding factor; views and messages; the note). Phone: "Quote history", the request line, the lines
 * and total, Final standing.
 * States (the note): Lost (default, as drawn), ?state=won (as drawn: vs the runner-up), ?state=no-winner (request
 * cancelled or expired: final rank only; copy written to the note). Free plan → V60 locked: when the pro picked Free at
 * sign-up (or ?state=free) the standing is replaced by a short locked card that opens V60 (what Pro shows) and V54
 * Manage subscription; the copy is written to the note. With no plan picked this session the page shows as drawn.
 */
// Review change: a new pro who isn't live yet has no requests, so they see this page empty (ProNotLivePage, Finish setting up) instead of the final standing of a water heater quote they never sent
export default function PostDecisionStandingScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="requests" title="Quote history" subtitle="Not live yet" emptyTitle="No quotes yet" body="Once you go live, see how each quote you sent ended here: won, lost or no winner." />
  ) : (
    <PostDecisionStanding {...props} />
  );
}

function PostDecisionStanding(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const outcome: Outcome = state === 'won' ? 'won' : state === 'no-winner' ? 'no-winner' : 'lost';
  const locked = state === 'free' || (hasProPlan() && getProPlan() === 'free');
  const s = STANDING[outcome];
  const requestId = params.get('request') ?? 'water-heater';

  const keep = from ? `?from=${from}` : '';
  const requests = `${screenPath('V09', 'pro')}${keep}`;
  const openRequest = `${screenPath('V09', 'pro')}?${from ? `from=${from}&` : ''}request=${requestId}`;

  const standing = locked ? (
    <ProCard title="Final standing" aside={<StatusPill label="Pro" tone="info" />}>
      <p className="hc-medium">
        See where your quote finished, the exact price gap and what decided it. Final standing comes with Pro.
      </p>
      <div className="hc-pro-buttons">
        <Button variant="secondary" onClick={() => navigate(`${screenPath('V60', 'pro')}${keep}`)}>
          See what Pro shows
        </Button>
        <Button variant="secondary" onClick={() => navigate(`${screenPath('V54', 'pro')}${keep}`)}>
          Manage subscription
        </Button>
      </div>
    </ProCard>
  ) : (
    <ProCard title="Final standing" aside={<StatusPill label={s.pill} tone={s.tone} />}>
      <p className="hc-medium-semibold">{s.summary}</p>
      <ProKeyValues rows={s.rows} />
      <hr className="hc-v61-rule" />
      <ProKeyValues rows={s.activity} />
      <p className="hc-small hc-muted">{s.note}</p>
    </ProCard>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active="requests" appTitle="Quote history" onBack={() => navigate(requests)}>
        <h1 className="hc-visually-hidden">Quote history · water heater not heating</h1>
        <p className="hc-medium-semibold">Water heater not heating · Phoenix 85016 · decided Thu, Nov 21</p>
        <ProKeyValues rows={[...LINES.map((l) => ({ key: l.phone, value: l.amount })), { key: 'Total', value: '$373' }]} />
        {standing}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="requests"
      title="Quote history · water heater not heating"
      subtitle={s.subtitle}
      breadcrumb={<ConsoleBreadcrumb parent="Requests" parentTo={requests} current="Quote history" />}
      actions={
        <>
          <Button variant="secondary" onClick={() => navigate(openRequest)}>
            Open request
          </Button>
          <Button onClick={() => navigate(requests)}>Back to requests</Button>
        </>
      }
    >
      <div className="hc-web__cols">
        <div className="hc-web__col">
          <ProCard title="Line items">
            <ProTable head={['Item', 'Type', 'Amount']} rows={LINES.map((l) => [l.item, l.type, l.amount])} />
            <div className="hc-v61-total">
              <span className="hc-medium hc-muted">Total</span>
              <span className="hc-medium-semibold">$373</span>
            </div>
          </ProCard>
        </div>
        <div className="hc-v61-web__side">{standing}</div>
      </div>
    </ProAppWebPage>
  );
}
