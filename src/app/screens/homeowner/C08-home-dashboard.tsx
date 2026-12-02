import { AgentCard } from '../../../components/AgentCard/AgentCard';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { SetupChecklist } from '../../../components/SetupChecklist/SetupChecklist';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { agent, homeowner, money, setupChecklist } from '../../data/sample';
import { useCurrentHome } from '../../prototype/HomeContext';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { setupScreens, setupSearch, useSetupProgress } from '../../shells/SetupFlow';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { RentalAccessCard, RequestsVisitsCard } from './_tenant-home-cards';
import './C08-home-dashboard.css';

/** "Jan 1": the first of next month, when the agent's monthly budget resets */
const resetDate = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + 1, 1).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const AGENT_TIP = 'Your AC is 14 years old. Want me to get tune-up quotes before summer?';

/** C08 Home dashboard — Figma mobile 211:6284, web 211:6285 (J1 Onboarding step 11) */
export default function HomeDashboard(_: ScreenProps) {
  const { device } = usePrototype();
  const { home } = useCurrentHome();
  // "Owner · Member · 14 items" → label "Owner"
  const [role] = home.meta.split(' · ');
  const flow = useFlow();
  // Review change: steps saved in the setup flow count as done (sample data + saved steps)
  const { items: setupItems, completed: done } = useSetupProgress();
  // Review change: the card lists all 9 items, numbered (no "See all" link); each item's Edit opens its setup screen as
  // a step of the setup flow (step tracker, Cancel / Save; see shells/SetupFlow.tsx)

  const checklist = (
    <SetupChecklist
      // Review change: once all 9 items are done the title says so
      title={done >= setupChecklist.length ? 'You’re all set' : 'Finish setting up your home'}
      completed={done}
      total={setupChecklist.length}
      numbered
      // Review change: the status ("Done" / time estimate) is a tag next to the task, and each row has an Edit button
      // on the right that opens the item's setup screen
      metaAsTag
      // Review change: one list, numbered 1–9 in the order set in review (data/sample.ts setupChecklist)
      items={setupItems.map((i, n) => ({
        id: i.id,
        label: i.label,
        meta: i.meta,
        done: i.done,
        onEdit: () => flow.go(setupScreens[i.id] ?? 'C05', setupSearch(n + 1)),
      }))}
    />
  );


  const tip = <AgentCard>{AGENT_TIP}</AgentCard>;

  if (device === 'mobile') {
    return (
      <MobileShell header="home" tab="home">
        {/* Review change: the tenant Home's Requests and visits (same data, same UI; was Due soon, no See plan link),
            above the setup checklist */}
        <RequestsVisitsCard device="mobile" />
        {checklist}
        {tip}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home">
      <div className="hc-c08-web">
        <header className="hc-c08-web__head">
          {/* Review change: the tenant Home's header layout, same content: the role ("Owner", "Caregiver") is a label
              beside the greeting (it follows the home switcher), and a small line with a house icon under it reads
              the current home's full address, e.g. "2218 W Palm Ln, Phoenix, AZ 85015" (was the plan · items, then "Homeowner"). */}
          <div className="hc-c08-web__title">
            <div className="hc-c08-web__hello">
              <h1 className="hc-h2">Good morning, {homeowner.firstName}</h1>
              {role && <StatusPill label={role} tone="info" />}
            </div>
            <address className="hc-small hc-muted hc-c08-web__subline">
              <Icon name="home" size={16} />
              <span>{home.address}, {home.city}, AZ {home.zip}</span>
            </address>
          </div>
          {/* Review change: no Ask the agent button in the header (the agent is in the side nav) */}
        </header>
        <div className="hc-c08-web__cols">
          <div className="hc-c08-web__main">
            {/* Review change: the agent budget card is at the top (was the side column, now removed, so the cards run
                the full width). The HouseCue agent tip and Systems cards were already removed from the web dashboard;
                the mobile dashboard keeps the tip. */}
            {/* Review change: the budget card is expanded, with a title: Agent budget and what it means, Edit at the right,
                a meter of the cap used, then Spent this month / Monthly cap / Left this month as HC/Stat Tiles */}
            <section className="hc-c08-card hc-c08-budget" aria-labelledby="hc-c08-budget-title">
              <div className="hc-c08-budget__head">
                <div className="hc-c08-budget__title">
                  <h2 className="hc-large-bold" id="hc-c08-budget-title">
                    Agent budget
                  </h2>
                  <p className="hc-small hc-muted">What your agent can spend for you each month before it asks.</p>
                </div>
                <Button variant="secondary" size="small" onClick={() => flow.go('C07', '?from=home')}>
                  Edit
                </Button>
              </div>
              <div
                className="hc-c08-budget__track"
                role="meter"
                aria-label="Agent budget used this month"
                aria-valuemin={0}
                aria-valuemax={agent.spendCap}
                aria-valuenow={agent.spentThisMonth}
              >
                <span className="hc-c08-budget__fill" style={{ width: `${Math.min(100, (agent.spentThisMonth / agent.spendCap) * 100)}%` }} />
              </div>
              <div className="hc-c08-budget__stats">
                <StatTile
                  label="Spent this month"
                  value={money(agent.spentThisMonth)}
                  meta={`${Math.round((agent.spentThisMonth / agent.spendCap) * 100)}% of your cap`}
                />
                <StatTile label="Monthly cap" value={money(agent.spendCap)} meta="Set by you" />
                <StatTile label="Left this month" value={money(Math.max(0, agent.spendCap - agent.spentThisMonth))} meta={`Resets ${resetDate()}`} />
              </div>
            </section>
            {/* Review change: no Open plan link (Plan is in the side nav) */}
            {/* Review change: the tenant Home's two cards, Requests and visits (was Due soon) and Rental info and access:
                same data, same UI (_tenant-home-cards.tsx). Both sit above the setup checklist. */}
            <RequestsVisitsCard device="web" />
            <RentalAccessCard />
            {checklist}
          </div>
        </div>
      </div>
    </WebShell>
  );
}
