import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { setSignedInAs } from '../../prototype/accounts';
import { useDemoActions } from '../../prototype/DemoTools';
import { useFlow } from '../../prototype/flow';
import type { ScreenProps } from '../registry';
import { TextLink } from '../homeowner/_onboarding';
import { SupportGatePage } from './_console';
import { resetSupportState } from './_support-data';
import './SS19-policy-acknowledgement.css';

/** Review change: each rule's name and its detail on two lines (Figma: one line, "Name: detail") */
const RULES = [
  { name: 'Data handling', detail: 'Records are read-only; never share home records or personal data outside a case' },
  { name: 'Refunds', detail: 'Agents request; seniors approve up to $250; finance above; no self-approval' },
  { name: 'Disputes and appeals', detail: 'AI rules first; senior recommends; admin gives the final ruling' },
  { name: 'Safety', detail: 'Escalate threats, injuries and gas, electrical or refrigerant risks at once' },
];

/**
 * SS19 Policy acknowledgement — Figma web 214:100 (J3 Support, SW1). The four rules, each ticked; Accept and open my
 * queue signs in to the console and opens My queue (SS02). Figma draws three ticked: here they start unticked (forms
 * start blank) and Accept waits for all four; Support Demo on the helper menu ticks them. Signing in starts a fresh
 * queue (nothing resolved or escalated yet).
 * Review change: "Support console · Step 3 of 3" under the card, after Staff sign-in's steps 1 and 2.
 * Review change: the card is laid out as a list: a count of the rules ticked at the top, each rule's name in bold with
 * its detail under it, a hairline between rules, then the policy link and a full-width Accept. The column is 440px,
 * as on Staff sign-in (was 640px).
 */
export default function PolicyAcknowledgement(_: ScreenProps) {
  const flow = useFlow();
  const [ticked, setTicked] = useState<boolean[]>(RULES.map(() => false));
  const [policyOpen, setPolicyOpen] = useState(false);
  const all = ticked.every(Boolean);
  const count = ticked.filter(Boolean).length;

  useDemoActions([{ label: 'Support Demo', onClick: () => setTicked(RULES.map(() => true)) }]);

  const accept = () => {
    setSignedInAs(null);
    resetSupportState();
    flow.go('SS02');
  };

  return (
    <SupportGatePage
      narrow
      title="Before you start"
      subtitle="Read and accept these rules. Your queue opens after you accept."
      eyebrow="Support console · Step 3 of 3"
    >
      <Card padding="large" gap={4}>
        <div className="hc-ss19-head">
          <h2 className="hc-medium-semibold">The four rules</h2>
          <p className="hc-small hc-muted" aria-live="polite">
            {count} of {RULES.length} ticked
          </p>
        </div>
        <ul className="hc-ss19-rules">
          {RULES.map((rule, i) => (
            <li key={rule.name}>
              <Checkbox
                label={
                  <span className="hc-ss19-rule">
                    <span className="hc-medium-semibold">{rule.name}</span>
                    <span className="hc-small hc-muted">{rule.detail}</span>
                  </span>
                }
                checked={ticked[i]}
                onChange={(e) => setTicked((t) => t.map((v, j) => (j === i ? e.target.checked : v)))}
              />
            </li>
          ))}
        </ul>
        <TextLink align="left" underline={false} onClick={() => setPolicyOpen((o) => !o)}>
          Read the full policy (v3, Nov 2026)
        </TextLink>
        {policyOpen && (
          <div className="hc-ss19-policy hc-small">
            <p>
              <strong>Data handling.</strong> Open a customer’s or pro’s record only for a case you’re working. Records are
              read-only in the console; changes go through the person’s own app or an admin.
            </p>
            <p>
              <strong>Refunds and credits.</strong> Any agent can request one. Senior agents approve up to $250; finance
              approves above that. Nobody approves their own request.
            </p>
            <p>
              <strong>Disputes and appeals.</strong> The AI rules apply first. A senior agent recommends an outcome; an admin
              gives the final ruling.
            </p>
            <p>
              <strong>Safety.</strong> Threats, injuries, and gas, electrical or refrigerant risks go to the escalations
              queue at once, whatever else is open.
            </p>
          </div>
        )}
        <Button className="hc-ss19-accept" fullWidth onClick={accept} disabled={!all} title={all ? undefined : 'Tick all four rules first'}>
          Accept and open my queue
        </Button>
      </Card>
    </SupportGatePage>
  );
}
