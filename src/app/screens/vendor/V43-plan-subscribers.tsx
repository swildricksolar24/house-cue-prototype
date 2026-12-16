import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { screenPath } from '../../prototype/journeys';
import { useNewUser, useNewUserState } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProTable, useProFrom } from './_pro-signup';
import './V43-plan-subscribers.css';

const PLAN = 'Plumbing care plan';

/** Subscribers as drawn (street only, the open question's "street only" option, as Figma shows) */
const ROWS = [
  { home: 'Mesa Verde Dr', next: 'Mar 4', status: 'Scheduled' },
  { home: 'Camino Seco', next: 'Mar 6', status: 'Needs a slot' },
  { home: 'E Lester St', next: 'Mar 9', status: 'Scheduled' },
  { home: 'N Swan Rd', next: '—', status: 'Cancelled' },
];

/**
 * V43 Plan subscribers — Figma J2 mobile 217:14358, web 217:16336 (W2 masters 211:54194 / 211:54195, section 70:3373).
 * P1, Wave 2, under Jobs (the note, and the web frame's active item; the phone frame highlights Earnings: Jobs here).
 * Entry: V42's "See subscribers" (?via=plan: breadcrumb "Account / Service plan builder / Plan subscribers", back to
 * V42); otherwise breadcrumb "Jobs / Plan subscribers" and back to V11 Job list.
 * Web: "Plan subscribers" with the plan in the subtitle; a Home / Plan / Next visit / Status table; Subscribers 38 and
 * Plan revenue $570/mo tiles; Renewals (Renewing in 30 days 5, Cancelled this month 1) and the renewal price note.
 * Phone: Subscribers 38 / Visits this month 12 tiles, a Task Row per visit, This month (Renewing in 30 days, Cancelled).
 * Review changes: the plan is V42's "Plumbing care plan" (Figma: HVAC care plan) and the visits are "Spring check-up"
 * (Figma: Spring tune-up); no DIY tag on the phone's rows (a pro's job, as on V08 / V11); an "Edit plan" button (web)
 * and link (phone) open V42's live plan (?state=published), which Figma doesn't draw.
 * Not drawn: the note's "Visit needs a slot → schedule" (V32 Visit scheduling isn't built), renewal and cancellation
 * flows. States: ?state=below-approved (tier below 70 → no new sales; copy written to the note), empty ("No subscribers
 * yet", opens V42), loading, error.
 */
export default function PlanSubscribers(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  // Review change: the new pro sees the empty page ("No subscribers yet", Open the plan builder) in place of the Pro
  // Demo's 38 subscribers, its visits and renewals; its note says homeowners can subscribe once they're live (the Pro
  // Demo's reads "we offer it to your past customers", which a new pro doesn't have)
  const newPro = useNewUser() === 'pro';
  const state = useNewUserState(screenState, ['pro']) as string;
  const viaPlan = params.get('via') === 'plan';

  const builder = `${screenPath('V42', 'pro')}${keep}`;
  const editPlan = `${screenPath('V42', 'pro')}?${from ? `from=${from}&` : ''}state=published`;
  const jobs = `${screenPath('V11', 'pro')}${keep}`;
  const account = `${screenPath('V24', 'pro')}${keep}`;
  const back = () => navigate(viaPlan ? builder : jobs);

  const stateContent =
    state === 'empty' ? (
      <StateBlock
        title="No subscribers yet"
        body={
          newPro
            ? 'Publish a service plan and homeowners can subscribe once you’re live.'
            : 'Publish a service plan and we offer it to your past customers.'
        }
        actionLabel="Open the plan builder"
        onAction={() => navigate(builder)}
      />
    ) : state === 'error' ? (
      <StateBlock
        kind="error"
        title="Couldn’t load subscribers"
        body="Check your connection and try again. Nothing was lost."
        actionLabel="Try again"
        onAction={() => setScreenState('default')}
      />
    ) : state === 'loading' ? (
      <>
        <SkeletonCard label="Loading subscribers" />
        <SkeletonCard label="Loading subscribers" />
      </>
    ) : null;

  const tierBanner = state === 'below-approved' && (
    <Banner tone="warning" title="No new plan sales">
      Your score is below Approved (70), so homeowners can’t buy your plan right now. Current subscribers keep their visits.
    </Banner>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active={viaPlan ? 'account' : 'jobs'} appTitle="Plan subscribers" onBack={back}>
        <h1 className="hc-visually-hidden">Plan subscribers</h1>
        {stateContent ?? (
          <>
            {tierBanner}
            <div className="hc-v43-stats">
              <StatTile label="Subscribers" value="38" />
              <StatTile label="Visits this month" value="12" />
            </div>
            <div className="hc-v43-rows">
              {ROWS.filter((r) => r.status !== 'Cancelled').map((r) => (
                <TaskRow
                  key={r.home}
                  title={`${r.home} · ${r.next}`}
                  meta={`Spring check-up · ${r.status.toLowerCase()}`}
                />
              ))}
            </div>
            <ProCard title="This month">
              <ProKeyValues
                rows={[
                  { key: 'Renewing in 30 days', value: '5' },
                  { key: 'Cancelled', value: '1' },
                ]}
              />
            </ProCard>
            <Button variant="link" leadingIcon="edit" onClick={() => navigate(editPlan)}>
              Edit plan
            </Button>
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active={viaPlan ? 'account' : 'jobs'}
      title="Plan subscribers"
      subtitle={`${PLAN} · subscribers, upcoming visits, renewals and cancellations`}
      breadcrumb={
        viaPlan ? (
          <ConsoleBreadcrumb
            parent="Account"
            parentTo={account}
            trail={[{ label: 'Service plan builder', to: builder }]}
            current="Plan subscribers"
          />
        ) : (
          <ConsoleBreadcrumb parent="Jobs" parentTo={jobs} current="Plan subscribers" />
        )
      }
      actions={
        stateContent ? undefined : (
          <Button variant="secondary" leadingIcon="edit" onClick={() => navigate(editPlan)}>
            Edit plan
          </Button>
        )
      }
    >
      {stateContent ?? (
        <>
          {tierBanner}
          <div className="hc-v43-web__cols hc-web__cols">
            <div className="hc-web__col">
              <ProTable
                head={['Home', 'Plan', 'Next visit', 'Status']}
                rows={ROWS.map((r) => [<strong key="h">{r.home}</strong>, PLAN, r.next, r.status])}
              />
            </div>
            <div className="hc-web__col hc-v43-web__side">
              <div className="hc-v43-stats">
                <StatTile label="Subscribers" value="38" />
                <StatTile label="Plan revenue" value="$570/mo" />
              </div>
              <ProCard title="Renewals">
                <ProKeyValues
                  rows={[
                    { key: 'Renewing in 30 days', value: '5' },
                    { key: 'Cancelled this month', value: '1' },
                  ]}
                />
                <p className="hc-small hc-muted">A price change at renewal needs each homeowner’s approval.</p>
              </ProCard>
            </div>
          </div>
        </>
      )}
    </ProAppWebPage>
  );
}
