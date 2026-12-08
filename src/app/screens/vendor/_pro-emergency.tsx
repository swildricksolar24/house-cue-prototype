import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import './_pro-emergency.css';

/**
 * The emergency request card (Figma "emergency card" on V08 Today and V09 Requests): danger tint, title and countdown
 * pill, area and surcharge, Accept with ETA / Pass. Not a screen. Accept / Pass answer in place with a banner (the quote
 * and ETA steps aren't built). Shared-component gap: the card is drawn as a local frame on both screens.
 */
export function ProEmergencyCard() {
  const [answer, setAnswer] = useState<'accepted' | 'passed' | null>(null);
  if (answer === 'accepted') {
    return (
      <Banner tone="success" title="Accepted: burst pipe under a sink">
        The homeowner sees your ETA and your $150 surcharge.
      </Banner>
    );
  }
  if (answer === 'passed') {
    return (
      <Banner tone="info" title="Passed">
        The request goes to the next pro.
      </Banner>
    );
  }
  return (
    <section className="hc-pro-emergency" aria-label="Emergency request">
      <div className="hc-pro-emergency__row">
        <h2 className="hc-large-bold">Burst pipe under a sink</h2>
        <StatusPill label="12 min left" tone="danger" />
      </div>
      <p className="hc-small hc-muted">Phoenix 85016 · your surcharge $150, shown to the homeowner before they accept</p>
      <div className="hc-pro-emergency__actions">
        <Button onClick={() => setAnswer('accepted')}>Accept with ETA</Button>
        <Button variant="secondary" onClick={() => setAnswer('passed')}>
          Pass
        </Button>
      </div>
    </section>
  );
}
