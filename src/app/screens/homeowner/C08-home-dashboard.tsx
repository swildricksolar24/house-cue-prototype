import { AgentCard } from '../../../components/AgentCard/AgentCard';
import { Explainer } from '../../shells/Explainer';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { SetupChecklist } from '../../../components/SetupChecklist/SetupChecklist';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { agent, homeowner, money, setupChecklist } from '../../data/sample';
import { homeItemsFor } from './_items';
import { loadRooms } from './_rooms';
import { useCurrentHome } from '../../prototype/HomeContext';
import { useHomeNickname } from '../../prototype/homeNickname';
import { newHomeowner, useNewUser } from '../../prototype/newUser';
import { getHomeRole } from '../../prototype/properties';
import { RentalsWaitingNote } from './_rental-projects';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { setupScreens, setupSearch, useSetupProgress } from '../../shells/SetupFlow';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { RoomIcon } from './_c63-room-icon';
import { TaskIcon } from './_task-icon';
import { RequestsVisitsCard } from './_tenant-home-cards';
import { QuotesToReviewCard } from './_quotes';
import { Card } from '../../../components/Card/Card';
import './C08-home-dashboard.css';

/** "Jan 1": the first of next month, when the agent's monthly budget resets */
const resetDate = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + 1, 1).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const AGENT_TIP = 'Your AC is 14 years old. Want me to get tune-up quotes before summer?';
const NEW_TIP = 'Add your home’s systems and appliances and I’ll keep track of their upkeep for you.';

/** C08 Home dashboard — Figma mobile 211:6284, web 211:6285 (J1 Onboarding step 11) */
export default function HomeDashboard(_: ScreenProps) {
  const { device } = usePrototype();
  const { home } = useCurrentHome();
  // Review change: the home's nickname (My Home, Property tab) shows in place of the address under the greeting when set
  const nickname = useHomeNickname();
  // "Owner · Member · 14 items" → label "Owner"
  // Review change: your role on the property (prototype/properties.ts getHomeRole: from the invite; Change Role is gone)
  const role = getHomeRole(useNewUser() === 'homeowner', home);
  const flow = useFlow();
  // Review change: steps saved in the setup flow count as done (sample data + saved steps)
  const { items: setupItems, completed: done } = useSetupProgress();
  // Review change: the new homeowner (prototype/newUser.ts) starts empty: their own name, no rooms or items yet, nothing
  // spent by the agent, a tip about getting started
  const fresh = useNewUser() === 'homeowner';
  const firstName = fresh ? newHomeowner().firstName : homeowner.firstName;
  // Review change: the rooms kept on Rooms and materials (_rooms.ts), so ones added there are counted here
  const rooms = loadRooms(fresh).map((r) => r.name);
  // Review change: and the items added on Add an item (_items.ts)
  const items = homeItemsFor(fresh);
  const spent = fresh ? 0 : agent.spentThisMonth;
  // Review change: the card lists all 9 items, numbered (no "See all" link); each item's Edit opens its setup screen as
  // a step of the setup flow (step tracker, Cancel / Save; see shells/SetupFlow.tsx)

  const checklist = (
    <SetupChecklist
      // Review change: once all 9 items are done the title says so
      title={done >= setupChecklist.length ? 'You’re All Set' : 'Finish Setting Up Your Home'}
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


  const tip = <AgentCard name="HouseCue Agent">{fresh ? NEW_TIP : AGENT_TIP}</AgentCard>;

  // Review change: a homeowner has no landlord, so Home doesn't show the tenant's Rental info and access card. In its
  // place, Your home: the permanent way in to the home's rooms (C63 Rooms and materials) and its systems and appliances
  // (C05 ?view=items, the list; each item opens C23), outside the setup checklist.
  // Review change (redesign): two tiles instead of two detail rows. Each tile is one button: an icon, the label, the count
  // large ("5 rooms", "14 items"), Edit at the top right, and a strip along the bottom: the rooms' icons, or the icons of
  // the items that need attention (the "6 need attention" pill sits next to the count). Side by side on web, stacked on the phone.
  const attentionItems = items.filter((i) => i.tone !== 'success');
  // Review change: Records is split up (_home-records.tsx): Money Saved is a card here; the other pages are on the
  // property's page, Plan and Documents
  const moneySaved = !fresh && (
    <Card className="hc-c08-saved" padding="large" gap={1} aria-labelledby="hc-c08-saved-title">
      <div className="hc-c08-saved__head">
        <div>
          <h2 className="hc-large-bold" id="hc-c08-saved-title">
            Money Saved
          </h2>
          <p className="hc-small hc-muted">What HouseCue has saved you this membership year.</p>
        </div>
        <Button variant="tertiary" size="small" onClick={() => flow.go('C51')}>
          See details
        </Button>
      </div>
      <StatTile label="Saved this year" value="$86" meta="Warranty claim · dishwasher pump" />
    </Card>
  );
  const homeTiles = (
    <div className="hc-c08-home">
      <button type="button" className="hc-c08-home__tile" onClick={() => flow.go('C95', '?tab=rooms')} aria-label={`Edit rooms and materials: ${rooms.length} ${rooms.length === 1 ? 'room' : 'rooms'}`}>
        <span className="hc-c08-home__icon" aria-hidden>
          <Icon name="home" size={24} />
        </span>
        <span className="hc-c08-home__text">
          <span className="hc-medium-semibold">Rooms and Materials</span>
          <span className="hc-c08-home__count">
            <span className="hc-h3">{rooms.length}</span>
            <span className="hc-medium hc-muted">{rooms.length === 1 ? 'room' : 'rooms'}</span>
          </span>
        </span>
        {/* Review change: Edit is a pencil icon */}
        <span className="hc-c08-home__edit" title="Edit" aria-hidden>
          <Icon name="edit" size={20} />
        </span>
        <span className="hc-c08-home__strip" aria-hidden>
          {rooms.map((r) => (
            <span key={r} title={r}>
              <RoomIcon name={r} />
            </span>
          ))}
        </span>
      </button>
      <button
        type="button"
        className="hc-c08-home__tile"
        // Review change: the home's rooms and appliances live on My Home (its tabs), not under the Dashboard
        onClick={() => flow.go('C95', '?tab=appliances')}
        aria-label={`Edit systems and appliances: ${items.length} ${items.length === 1 ? 'item' : 'items'}, ${attentionItems.length} need attention`}
      >
        <span className="hc-c08-home__icon" aria-hidden>
          <TaskIcon kind="ac-unit" />
        </span>
        <span className="hc-c08-home__text">
          <span className="hc-medium-semibold">Systems and Appliances</span>
          <span className="hc-c08-home__count">
            <span className="hc-h3">{items.length}</span>
            <span className="hc-medium hc-muted">{items.length === 1 ? 'item' : 'items'}</span>
            {attentionItems.length > 0 && <StatusPill label={`${attentionItems.length} need attention`} tone="warning" />}
          </span>
        </span>
        <span className="hc-c08-home__edit" title="Edit" aria-hidden>
          <Icon name="edit" size={20} />
        </span>
        <span className="hc-c08-home__strip" aria-hidden>
          {attentionItems.map((i) => (
            <span key={i.id} className="hc-c08-home__item" title={`${i.name}: ${i.status}`}>
              <TaskIcon kind={i.icon} />
            </span>
          ))}
        </span>
      </button>
    </div>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header="home" tab="home">
        {/* Review change: quotes waiting on you (ready to compare or about to expire), each opening on Projects */}
        <QuotesToReviewCard />
        {/* Review change: the tenant Home's Requests and visits (same data, same UI; was Due soon, no See plan link),
            above the setup checklist */}
        <RequestsVisitsCard owner device="mobile" />
        {/* Review change: a note when a rental's projects wait for you (tenant requests, cleanings to book) */}
        <RentalsWaitingNote />
        <h2 className="hc-large-bold">Your Home</h2>
        {homeTiles}
        {moneySaved}
        {checklist}
        {tip}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home">
      <div className="hc-web">
        <header className="hc-c08-web__head">
          {/* Review change: the tenant Home's header layout, same content: the role ("Owner", "Caregiver") is a label
              beside the greeting (it follows the home switcher), and a small line with a house icon under it reads
              the current home's full address, e.g. "2218 W Palm Ln, Phoenix, AZ 85015" (was the plan · items, then "Homeowner"). */}
          <div className="hc-c08-web__title">
            <div className="hc-c08-web__hello">
              <h1 className="hc-h2">Good morning, {firstName}</h1>
              {role && <StatusPill label={role} tone="info" />}
            </div>
            <address className="hc-small hc-muted hc-c08-web__subline">
              <Icon name="home" size={16} />
              <span>{nickname || `${home.address}, ${home.city}, AZ ${home.zip}`}</span>
            </address>
            <Explainer k="dashboard" />
          </div>
          {/* Review change: no Ask the agent button in the header (the agent is in the side nav) */}
        </header>
        <div className="hc-web__cols">
          <div className="hc-c08-web__main">
            {/* Review change: the agent budget card is at the top (was the side column, now removed, so the cards run
                the full width). The HouseCue agent tip and Systems cards were already removed from the web dashboard;
                the mobile dashboard keeps the tip. */}
            {/* Review change: the budget card is expanded, with a title: Agent budget and what it means, Edit at the right,
                a meter of the cap used, then Spent this month / Monthly cap / Left this month as HC/Stat Tiles */}
            {/* Review change: quotes waiting on you, first (ready to compare or about to expire), each opening on Projects */}
            <QuotesToReviewCard />
            <Card className="hc-c08-budget" padding="large" gap={1} aria-labelledby="hc-c08-budget-title">
              <div className="hc-c08-budget__head">
                <div className="hc-c08-budget__title">
                  <h2 className="hc-large-bold" id="hc-c08-budget-title">
                    Agent Budget
                  </h2>
                  <p className="hc-small hc-muted">What your agent can spend for you each month before it asks.</p>
                </div>
                <Button variant="tertiary" size="small" icon="edit" title="Edit" aria-label="Edit agent budget" onClick={() => flow.go('C07', '?from=home')} />
              </div>
              <div
                className="hc-c08-budget__track"
                role="meter"
                aria-label="Agent budget used this month"
                aria-valuemin={0}
                aria-valuemax={agent.spendCap}
                aria-valuenow={spent}
              >
                <span className="hc-c08-budget__fill" style={{ width: `${Math.min(100, (spent / agent.spendCap) * 100)}%` }} />
              </div>
              <div className="hc-c08-budget__stats">
                <StatTile
                  label="Spent this month"
                  value={money(spent)}
                  meta={`${Math.round((spent / agent.spendCap) * 100)}% of your cap`}
                />
                <StatTile label="Monthly cap" value={money(agent.spendCap)} meta="Set by you" />
                <StatTile label="Left this month" value={money(Math.max(0, agent.spendCap - spent))} meta={`Resets ${resetDate()}`} />
              </div>
            </Card>
            {/* Review change: no Open plan link (Plan is in the side nav) */}
            {/* Review change: Your home (rooms, systems and appliances) is second, under the budget card; then the tenant
                Home's Requests and visits card (was Due soon), same data, same UI (_tenant-home-cards.tsx), above the
                setup checklist */}
            <Card className="hc-c84-card--gap" padding="large" gap={1}>
              <h2 className="hc-large-bold">Your Home</h2>
              {homeTiles}
            </Card>
            <RequestsVisitsCard owner device="web" />
            {/* Review change: a note when a rental's projects wait for you (tenant requests, cleanings to book) */}
            <RentalsWaitingNote />
            {moneySaved}
            {checklist}
          </div>
        </div>
      </div>
    </WebShell>
  );
}
