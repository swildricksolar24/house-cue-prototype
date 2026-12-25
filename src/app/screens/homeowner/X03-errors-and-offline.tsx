import { useEffect, useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import './X03-errors-and-offline.css';

/**
 * X03 Errors and offline — Figma mobile 210:3879, web 210:3880. Drawn as one frame of several states, shown as drawn:
 * offline banner (persistent, non-blocking) · payment declined with its reason · server error with code + Try again ·
 * (web) agent paused: the emergency shows the pro's number · (web) inline field error. Each error says what happened and
 * what to do, with colour + icon + text.
 */

const RETRY_BUSY = 1200;

/** Luhn check, so the inline error clears once a valid card number is typed */
function validCard(value: string) {
  const digits = value.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** Groups of four as you type */
function formatCard(value: string) {
  return value
    .replace(/\D/g, '')
    .slice(0, 19)
    .replace(/(.{4})(?=.)/g, '$1 ');
}

export default function ErrorsAndOffline(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [retrying, setRetrying] = useState(false);
  const [tries, setTries] = useState(0);
  const [card, setCard] = useState('4242 4242 4242 4241');

  // Try again: busy (disabled + spinner), then the request fails again in the prototype and the card comes back
  useEffect(() => {
    if (!retrying) return;
    const t = window.setTimeout(() => {
      setRetrying(false);
      setTries((n) => n + 1);
    }, RETRY_BUSY);
    return () => window.clearTimeout(t);
  }, [retrying]);

  const offline = (
    <Banner tone="warning" title="You’re offline">
      You can still view your home record. Changes sync when you reconnect.
    </Banner>
  );
  const declined = (
    <Banner tone="error" title="Payment didn’t go through">
      Your card ending 4242 was declined. Try another card or contact your bank.
    </Banner>
  );
  const serverError = (
    <Card className="hc-x03-card" padding="large" gap={3} aria-labelledby="hc-x03-server-title">
      <ImagePlaceholder label="Illustration: unplugged cable" height={device === 'mobile' ? 120 : 160} />
      <h2 id="hc-x03-server-title" className="hc-large-bold">
        Something went wrong on our end
      </h2>
      {/* key: the message is announced again after each failed retry */}
      <p key={tries} className="hc-medium hc-muted" role={tries > 0 ? 'alert' : undefined}>
        Please try again. If it keeps happening, contact support and mention code 500-1F3.
      </p>
      <Button fullWidth loading={retrying} disabled={retrying} onClick={() => setRetrying(true)}>
        Try again
      </Button>
      <Button variant="link" className="hc-x03-support" onClick={() => flow.go('C32')}>
        Contact support
      </Button>
    </Card>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header="home" tab="home">
        {offline}
        {declined}
        {serverError}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home">
      <div className="hc-web">
        <h1 className="hc-h2">Errors and offline</h1>
        {/* Figma's two columns stack into the 800px column in reading order: messages and field, then the server error */}
        <div className="hc-x03-col">
          {offline}
          {declined}
          <Banner tone="info" title="Your agent is paused">
            HouseCue isn’t contacting pros right now. For your emergency, call Saguaro Flow Plumbing at{' '}
            <a className="hc-x03-tel" href="tel:+16025550142">
              602-555-0142
            </a>
            .
          </Banner>
          <Input
            label="Card number" required
            inputMode="numeric"
            autoComplete="cc-number"
            value={card}
            onValueChange={(v) => setCard(formatCard(v))}
            error={validCard(card) ? undefined : 'Check the card number'}
          />
        </div>
        {serverError}
      </div>
    </WebShell>
  );
}
