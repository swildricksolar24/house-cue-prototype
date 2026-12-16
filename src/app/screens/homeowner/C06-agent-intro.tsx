import { useState } from 'react';
import { AgentCard } from '../../../components/AgentCard/AgentCard';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsentRow } from '../../../components/ConsentRow/ConsentRow';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { openLegal } from '../../data/legal';
import { useDemoActions } from '../../prototype/DemoTools';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { OnboardingStepper, WebCard } from './_onboarding';
import { SpendCard } from './_spend-limit';
import { Card } from '../../../components/Card/Card';
import './C06-agent-intro.css';

const GREETING = 'Hi, I’m your HouseCue agent. I keep track of your home and handle the legwork with pros.';

const abilities: { title: string; description: string; icon: IconName }[] = [
  { title: 'Finds pros and asks for quotes', description: 'I email pros first, and text or call once they reply.', icon: 'search' },
  { title: 'Schedules estimates and projects', description: 'Around the times you tell me you’re free.', icon: 'calendar' },
  { title: 'Books and pays only with your OK', description: 'Up to the limit you set below.', icon: 'shield' },
];

/**
 * C06 Agent intro and permissions — Figma mobile 215:12102, web 215:14669.
 *
 * Review change (shorter onboarding, Option A; prototype Figma file "HouseCue — Prototype", page Onboarding, frame
 * "A5. Your agent"): onboarding is 3 steps (Account · Home · Agent) and this is step 3. It merges the agent intro with
 * the one decision from C07 that matters up front, the spending limit (+ auto-book), and the agent-contact consent
 * that used to be on C41. The other rules start at their defaults and live in C07 / Agent preferences (C42).
 * Finish setup goes to Home (C08). Review change: it is always on; it waited for the agent-contact consent, which
 * stays on the page (needed to request quotes) but no longer blocks finishing.
 */
export default function AgentIntro(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const mobile = device === 'mobile';

  // Same starting values as C07: mobile $0 / auto-book off, web $300 / auto-book on
  const [limit, setLimit] = useState(mobile ? 0 : 300);
  const [autoBook, setAutoBook] = useState(!mobile);
  const [contact, setContact] = useState(false);

  useDemoActions([{ label: 'Homeowner Demo', onClick: () => setContact(true) }]);

  // The abilities as cards (earlier review change; Figma draws list rows): stacked on mobile; review change: on web, a
  // row of three across the (wider) page card, icon on top
  const list = (
    <ul className={`hc-c06-cards ${mobile ? 'hc-c06-cards--stack' : 'hc-c06-cards--row'}`}>
      {abilities.map((a) => (
        <Card key={a.title} className="hc-c06-card" as="li" gap={3}>
          <span className="hc-c06-card__icon">
            <Icon name={a.icon} size={24} />
          </span>
          <span className="hc-c06-card__text">
            <span className="hc-medium-semibold">{a.title}</span>
            <span className="hc-small hc-muted">{a.description}</span>
          </span>
        </Card>
      ))}
    </ul>
  );

  // Review change: the spending limit redesigned as one card (SpendCard, shared with C07): the question with a short
  // explainer, then the amount, the quick amounts, a line that says what the amount means and Auto-book. Review change:
  // it was moved to Account (C34) and moved back here
  const spend = (
    <>
      {/* Review change: Can I contact pros for you? comes first, above the spending limit (was below it) */}
      {/* Review change: the agent-contact consent redesigned like the spending limit (now below it): a question with a short
          explainer, then the consent in a card that turns blue when ticked (review change: the Email / Text / Call tiles
          that were in the card are removed). "Needed to request quotes" moved from the link to the explainer. */}
      <section className="hc-c06-spend" aria-labelledby="hc-c06-consent-title">
        <div className="hc-c06-spend__head">
          <h2 id="hc-c06-consent-title" className="hc-h4">
            Can I contact pros for you?
          </h2>
          <p className="hc-small hc-muted">Needed to request quotes. I email pros first, and text or call once they reply.</p>
        </div>
        <Card className={`hc-c06-consent${contact ? ' is-on' : ''}`}>
          <ConsentRow
            className="hc-c06-consent__row"
            checked={contact}
            onChange={(e) => setContact(e.target.checked)}
            linkLabel="Learn more"
            onLinkClick={() => openLegal('terms')}
          >
            Let my HouseCue agent call, text and email pros for me
          </ConsentRow>
        </Card>
      </section>
      {/* Review change: no lines between the parts; the ability cards and the spend card already box them */}
      <section className="hc-c06-spend" aria-labelledby="hc-c06-spend-title">
        <div className="hc-c06-spend__head">
          <h2 id="hc-c06-spend-title" className="hc-h4">
            How much can I spend without asking?
          </h2>
          <p className="hc-small hc-muted">Per booking. Anything over it, I check with you first.</p>
        </div>
        <SpendCard value={limit} onChange={setLimit} autoBook={autoBook} onAutoBookChange={setAutoBook} />
      </section>
      <p className="hc-small hc-muted">
        Quotes per request, price negotiation, free estimates and what happens if a pro cancels start with our defaults. Change
        them any time in Agent preferences.
      </p>
    </>
  );

  if (mobile) {
    return (
      <MobileShell
        className="hc-onb-mobile"
        // Back skips the X05 location prompt (a branch of C04) and returns to the house details (review change: with the
        // address and details as they were left, not an empty address)
        header={{ title: 'Your agent', onBack: () => flow.go('C04', '?from=agent') }}
        bottom={<BottomActions primaryLabel="Finish setup" onPrimary={flow.goNext} />}
      >
        <OnboardingStepper step={4} />
        <AgentCard>{GREETING}</AgentCard>
        {list}
        {spend}
      </MobileShell>
    );
  }

  return (
    <WebShell layout="onboarding" className="hc-onb-web">
      {/* Review change: wider than the other onboarding steps (560) so the three ability cards fit side by side */}
      <WebCard width={720}>
        <OnboardingStepper step={4} />
        <AgentCard>{GREETING}</AgentCard>
        {list}
        {spend}
        <div className="hc-onb-actions">
          <Button fullWidth onClick={flow.goNext}>
            Finish setup
          </Button>
          {/* Review change: web had no way back; Back opens the house details (step 2) as they were left */}
          <Button variant="secondary" fullWidth onClick={() => flow.go('C04', '?from=agent')}>
            Back
          </Button>
        </div>
      </WebCard>
    </WebShell>
  );
}
