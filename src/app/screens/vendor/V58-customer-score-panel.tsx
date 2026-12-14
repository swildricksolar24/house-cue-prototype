import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProChip, ProNotLivePage } from './_pro-signup';
import { ProCustomerScore, useProLink } from './_pro-standing';
import './V58-customer-score-panel.css';

const REASONS = ['Too busy', 'Out of scope', 'Too far', 'Other'];

/**
 * V58 Customer score panel (on V09) — Figma B11 section 122:4178: masters mobile 211:44894 / web 211:44895; New customer
 * 122:4384; Decline to quote 230:48471; Hidden (flag off) 126:11974 / 126:12100. P0 (#162), Requests: the water heater
 * request's detail with the customer score panel. Web: "Water heater not heating · Pre-briefed request…", the request
 * card (Item, HouseCue jobs, Availability, 2 photos, 1 video), Customer score (82 out of 100), Respond: Quote (→ V10) /
 * Ask (→ V31 Request thread) / Decline to quote. Phone: app bar "Request", the request, the score, the buttons.
 * Breadcrumb "Requests / Water heater not heating" and back go to V09 with the request selected.
 * Decline to quote (as drawn on the phone; web uses the same): "Decline this request?", optional reason chips (never
 * shared), Decline / Back; then a banner (copy from the note: the homeowner just gets fewer quotes) and Back to requests.
 * States: ?state=new-customer (fewer than 3 rated jobs), ?state=hidden (flag off: no panel; the note says the flag is
 * OFF at launch), ?state=decline (opens Decline to quote). Open question in Figma (a "What is this?" link): left off.
 */
// Review change: a new pro who isn't live yet has no requests, so they see this page empty (ProNotLivePage, Finish setting up) instead of a water heater lead "you serviced this home in 2025" for a home they never serviced
export default function CustomerScorePanelScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="requests" title="Request" subtitle="Not live yet" emptyTitle="No requests yet" body="Once you go live, quote requests from homeowners’ agents show up here with the homeowner’s brief." />
  ) : (
    <CustomerScorePanel {...props} />
  );
}

function CustomerScorePanel(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const link = useProLink();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const requests = link('V09', 'request=water-heater');

  const [declining, setDeclining] = useState(state === 'decline');
  const [reason, setReason] = useState<string | null>(null);
  const [declined, setDeclined] = useState(false);

  const score = state === 'hidden' ? null : <ProCustomerScore newCustomer={state === 'new-customer'} />;

  const facts = (
    <dl className="hc-v58-facts">
      <div>
        <dt className="hc-small hc-muted">Item</dt>
        <dd className="hc-medium">Rheem 50 gal · 9 yrs · error F28</dd>
      </div>
      <div>
        <dt className="hc-small hc-muted">HouseCue jobs</dt>
        <dd className="hc-medium">7 completed · you serviced this home in 2025</dd>
      </div>
      {!mobile && (
        <div>
          <dt className="hc-small hc-muted">Availability</dt>
          <dd className="hc-medium">Thu 13 · 8–10 AM, Fri 14 · 1–3 PM</dd>
        </div>
      )}
    </dl>
  );

  const respond = (
    <>
      <div className="hc-pro-buttons">
        <Button onClick={() => navigate(link('V10', 'request=water-heater'))}>Quote</Button>
        <Button variant="secondary" onClick={() => navigate(link('V31', 'request=water-heater'))}>
          Ask
        </Button>
        <Button variant="secondary" onClick={() => setDeclining(true)}>
          Decline to quote
        </Button>
      </div>
      <p className="hc-small hc-muted">Declining needs no reason. The homeowner just gets fewer quotes.</p>
    </>
  );

  const decline = (
    <div className="hc-v58-decline">
      <p className="hc-medium-semibold">Decline this request?</p>
      <p className="hc-small hc-muted">A reason is optional and never shared with the homeowner.</p>
      <div className="hc-pro-chips" role="group" aria-label="Reason (optional)">
        {REASONS.map((r) => (
          <ProChip key={r} label={r} selected={reason === r} onClick={() => setReason(reason === r ? null : r)} />
        ))}
      </div>
      <div className="hc-pro-buttons">
        <Button onClick={() => setDeclined(true)}>Decline</Button>
        <Button variant="secondary" onClick={() => setDeclining(false)}>
          Back
        </Button>
      </div>
    </div>
  );

  const done = declined && (
    <Banner tone="info" title="Declined: water heater not heating">
      {reason ? `Reason: ${reason.toLowerCase()}, kept private. ` : ''}The homeowner just gets fewer quotes.{' '}
      <button type="button" className="hc-v58-link hc-focus-ring" onClick={() => navigate(requests)}>
        Back to requests
      </button>
    </Banner>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active="requests" appTitle={declining && !declined ? 'Decline to quote' : 'Request'} onBack={() => navigate(requests)}>
        <h1 className="hc-visually-hidden">Water heater not heating</h1>
        {done}
        {declining && !declined ? (
          <>
            <p className="hc-medium hc-muted">Water heater not heating · Phoenix 85016</p>
            {decline}
          </>
        ) : (
          !declined && (
            <>
              <div>
                <p className="hc-large-bold">Water heater not heating</p>
                <p className="hc-small hc-muted">Water heaters · Phoenix 85016 · values quality · 11 h left to quote</p>
              </div>
              {facts}
              {score}
              {respond}
            </>
          )
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="requests"
      title="Water heater not heating"
      subtitle="Pre-briefed request · Water heaters · Phoenix 85016 · 11 h left to quote"
      breadcrumb={<ConsoleBreadcrumb parent="Requests" parentTo={requests} current="Water heater not heating" />}
    >
      {done}
      <div className="hc-v58-cols">
        <div className="hc-v58-main">
          <ProCard title="Water heater not heating">
            <p className="hc-small hc-muted">Water heaters · Phoenix 85016 · values quality · 11 h left to quote</p>
            {facts}
            <ImagePlaceholder label="2 photos, 1 video" height={150} />
          </ProCard>
        </div>
        {!declined && (
          <div className="hc-v58-side">
            {score}
            <ProCard title={declining ? undefined : 'Respond'}>{declining ? decline : respond}</ProCard>
          </div>
        )}
      </div>
    </ProAppWebPage>
  );
}
