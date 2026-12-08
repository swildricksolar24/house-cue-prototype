import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { TimelineStep } from '../../../components/TimelineStep/TimelineStep';
import { useNavigate } from 'react-router-dom';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import type { ScreenProps } from '../registry';
import { ProCard, ProWebPage, useProFrom, useProNav } from './_pro-signup';
import './V27-vendor-landing-page.css';

/**
 * V27 Vendor landing page (web) — Figma J2 mobile 215:7546, web 215:7999 (batch B6 masters 211:17587 / 211:17588).
 * The public page that recruits pros. Get started → V01 sign-up. "Claim your profile" (phone: "Claim your business
 * profile") opens V29 Claim your profile, keeping ?from=. Web uses the marketing top bar; mobile a plain centred header ("HouseCue for pros").
 */
export default function VendorLandingPage(_: ScreenProps) {
  const { device } = usePrototype();
  const nav = useProNav();
  const getStarted = () => nav.step(2);
  const navigate = useNavigate();
  const from = useProFrom();
  const claim = () => navigate(`${screenPath('V29', 'pro')}${from ? `?from=${from}` : ''}`);

  if (device === 'mobile') {
    return (
      <MobileShell
        className="hc-pro-mobile"
        header={{ title: 'HouseCue for pros', showBack: false }}
        bottom={<BottomActions primaryLabel="Get started" onPrimary={getStarted} secondaryLabel="Claim your business profile" onSecondary={claim} />}
      >
        <h1 className="hc-h3">Get booked by homeowners who are ready to hire</h1>
        <p className="hc-medium">Quote requests arrive pre-briefed by each homeowner’s agent. No lead fees.</p>
        <ProCard>
          <p className="hc-large-bold">Free</p>
          <p className="hc-h3">$0 / month</p>
          <p className="hc-medium">5% of job value on completed jobs</p>
          <p className="hc-small hc-muted">No card needed</p>
        </ProCard>
        <ProCard title="Pro" aside={<StatusPill label="First 500: 3 months free" tone="info" />}>
          <p className="hc-h3">$25 / month</p>
          <p className="hc-medium">2.5% of job value · 3-month minimum</p>
        </ProCard>
        <p className="hc-small hc-muted">Booking now in Phoenix. Tucson pros: join now, leads start after our Phoenix beta.</p>
      </MobileShell>
    );
  }

  return (
    <ProWebPage
      topBar="marketing"
      className="hc-v27-web"
      title="Get booked by homeowners who are ready to hire"
      subtitle="Quote requests arrive pre-briefed by each homeowner’s agent. Joining is free, and there are no lead or quote fees."
      actions={
        <>
          <Button variant="secondary" onClick={claim}>
            Claim your profile
          </Button>
          <Button onClick={getStarted}>Get started</Button>
        </>
      }
    >
      <div className="hc-v27-grid">
        <ProCard className="hc-v27-stat">
          <p className="hc-small hc-muted">Lead and quote fees</p>
          <p className="hc-h3">$0</p>
          <p className="hc-small hc-muted">You pay only on completed jobs</p>
        </ProCard>
        <ProCard className="hc-v27-stat">
          <p className="hc-small hc-muted">Typical sign-up</p>
          <p className="hc-h3">18 min</p>
          <p className="hc-small hc-muted">About 10 if we already know your business</p>
        </ProCard>
        <ProCard className="hc-v27-stat">
          <p className="hc-small hc-muted">Booking metros</p>
          <p className="hc-h3">Phoenix · Tucson (after beta)</p>
          <p className="hc-small hc-muted">More metros soon</p>
        </ProCard>
      </div>
      <div className="hc-v27-grid">
        <ProCard title="Free">
          <p className="hc-h4">$0 / month</p>
          <p className="hc-medium">5% of job value on completed jobs</p>
          <p className="hc-small hc-muted">No card needed. Switch to Pro anytime.</p>
        </ProCard>
        <ProCard title="Pro" aside={<StatusPill label="First 500: 3 months free" tone="info" />}>
          <p className="hc-h4">$25 / month</p>
          <p className="hc-medium">2.5% of job value on completed jobs</p>
          <p className="hc-small hc-muted">Billed monthly, 3-month minimum.</p>
        </ProCard>
        <ProCard title="How it works">
          <ol className="hc-v27-steps">
            <TimelineStep state="done" title="Apply" meta="Business, license, insurance, background check" />
            <TimelineStep state="current" title="Get approved" meta="Usually within 1 business day" />
            <TimelineStep state="upcoming" title="Quote and get booked" meta="Requests come pre-briefed" />
          </ol>
        </ProCard>
      </div>
    </ProWebPage>
  );
}
