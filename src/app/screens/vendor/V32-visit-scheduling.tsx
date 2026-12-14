import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProJobsBreadcrumb, ProKeyValues, ProNotLivePage, useProFrom } from './_pro-signup';
import './V32-visit-scheduling.css';

type Slot = { id: string; label: string; short: string; note?: string; tooSoon?: boolean };

/**
 * Review change: Figma proposes Thu Nov 20 / Fri Nov 21, which clash with the water heater repair and faucet
 * replacement already on Jobs (V11); Jobs shows this visit on Mon, Nov 24 · 10 AM, so that's the first proposed time.
 */
const PROPOSED: Slot[] = [
  { id: 'mon-10', label: 'Mon, Nov 24 · 10:00 AM', short: 'Mon 10:00 AM' },
  { id: 'mon-2', label: 'Mon, Nov 24 · 2:00 PM', short: 'Mon 2:00 PM' },
  { id: 'tue-9', label: 'Tue, Nov 25 · 9:00 AM', short: 'Tue 9:00 AM' },
];
/** After "Propose another time" the agent re-matches both calendars (the note) */
const REMATCHED: Slot[] = [
  { id: 'tue-1', label: 'Tue, Nov 25 · 1:00 PM', short: 'Tue 1:00 PM' },
  { id: 'wed-10', label: 'Wed, Nov 26 · 10:00 AM', short: 'Wed 10:00 AM' },
  { id: 'fri-8', label: 'Fri, Nov 28 · 8:00 AM', short: 'Fri 8:00 AM' },
];
/** The homeowner moved the visit: a new proposal (?state=rescheduled) */
const RESCHEDULED: Slot[] = [
  { id: 'wed-2', label: 'Wed, Nov 26 · 2:00 PM', short: 'Wed 2:00 PM' },
  { id: 'fri-10', label: 'Fri, Nov 28 · 10:00 AM', short: 'Fri 10:00 AM' },
];
/**
 * Rental, notice-aware (Figma 270:26513 / 270:26764). Review change: Figma's Nov 12–14 are before today (Tue, Nov 18);
 * moved a week on, so "notice goes out today" (2 days before Thu, Nov 20) and the too-soon slot (Wed, Nov 19) still hold.
 */
const RENTAL: Slot[] = [
  { id: 'thu', label: 'Thu Nov 20 · 8–10 AM', short: 'Thu 8–10 AM', note: 'Tenant window · notice goes out today' },
  { id: 'fri', label: 'Fri Nov 21 · 7–9 AM', short: 'Fri 7–9 AM', note: 'Tenant window' },
  { id: 'wed', label: 'Wed Nov 19 · 1–3 PM', short: 'Wed 1–3 PM', note: 'Too soon: needs 2 days’ notice (AZ)', tooSoon: true },
];

/**
 * V32 Visit scheduling — Figma B11 section 57:8: masters mobile 211:44854 / web 211:44855; rental, notice-aware slots
 * 270:26513 / 270:26764 (the J2 Scheduling and Rental job sections use the rental frames). P0, under Jobs (Jobs active,
 * as drawn): Jobs' "Estimate visit: repipe" row would open it; V09's "Request a site visit" opens it with ?via=requests
 * (then the breadcrumb and back are Requests'). Breadcrumb "Jobs / Estimate visit" otherwise.
 * Web: "Estimate visit · repipe" with Decline / Confirm, Proposed times (option cards) and Propose another time, After
 * you confirm (Address, On site, Access). Phone: "Repipe estimate · Oro Valley", the times, Decline the visit, the note,
 * Confirm <time> / Propose another time.
 * The note's key states: Proposed (default) · Confirmed → "Shows on Jobs and your calendar as Estimate", and the address
 * and who's on site show (invented, as the note says they're shared then) · Propose another time → the agent re-matches
 * (new times) · Declined · Homeowner reschedules (?state=rescheduled: a new proposal). ?state=rental: the notice-aware
 * rental frames (tenant windows, Arizona 2-day notice, the too-soon slot can't be picked, the $49 fee goes to the payer).
 * Review changes: the times (see PROPOSED / RENTAL); Confirm on web confirms the picked time (Figma's header button);
 * the rental phone's "Propose slots" is the confirm (it sends the picked slot and the notice); copy after a choice is
 * written to the note.
 */
// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of the demo pro’s estimate visit and its times
export default function VisitSchedulingScreen(props: ScreenProps) {
  const viaRequests = useSearchParams()[0].get('via') === 'requests';
  return inProSetup() ? (
    <ProNotLivePage subPage active={viaRequests ? 'requests' : 'jobs'} title="Estimate visit" subtitle="Not live yet" emptyTitle="No visits yet" body="Once you go live, the estimate visits homeowners book with you show up here." />
  ) : (
    <VisitScheduling {...props} />
  );
}

function VisitScheduling(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;
  const rental = state === 'rental';
  const viaRequests = params.get('via') === 'requests';

  const initial = rental ? RENTAL : state === 'rescheduled' ? RESCHEDULED : PROPOSED;
  const [slots, setSlots] = useState<Slot[]>(initial);
  const [picked, setPicked] = useState(initial[0].id);
  const [result, setResult] = useState<'confirmed' | 'declined' | 'rematched' | null>(null);
  const slot = slots.find((s) => s.id === picked) ?? slots[0];
  const done = result === 'confirmed' || result === 'declined';

  const jobs = `${screenPath('V11', 'pro')}${keep}`;
  // Opened from Requests: back to that request (V09's ?request=, carried here)
  const requestId = params.get('request');
  const requestsQuery = [from ? `from=${from}` : '', requestId ? `request=${requestId}` : ''].filter(Boolean).join('&');
  const requests = `${screenPath('V09', 'pro')}${requestsQuery ? `?${requestsQuery}` : ''}`;
  const back = () => navigate(viaRequests ? requests : jobs);

  const confirm = () => setResult('confirmed');
  const decline = () => setResult('declined');
  const proposeAnother = () => {
    setSlots(REMATCHED);
    setPicked(REMATCHED[0].id);
    setResult('rematched');
  };

  const title = rental ? 'Estimate visit · kitchen sink (rental)' : 'Estimate visit · repipe';
  const subtitle = rental
    ? 'Phoenix rental · tenant Marisol · the agent proposes times that fit both calendars'
    : 'Oro Valley · the agent proposes times that fit both calendars';

  const banner =
    result === 'confirmed' ? (
      <Banner tone="success" title={`Confirmed: ${slot.label}`}>
        {rental
          ? 'The agent sends the tenant’s entry notice and logs it. The $49 estimate fee goes to Mesa Verde Holdings to accept.'
          : 'It shows on Jobs and your calendar as Estimate. Check in on arrival, then add notes and photos.'}
      </Banner>
    ) : result === 'declined' ? (
      <Banner tone="info" title="Visit declined">
        The homeowner’s agent asks another pro. There’s no penalty for declining a visit.
      </Banner>
    ) : result === 'rematched' ? (
      <Banner tone="info" title="New times from the agent">
        It checked both calendars again. Pick one, or propose another time.
      </Banner>
    ) : state === 'rescheduled' ? (
      <Banner tone="warning" title="The homeowner asked for a new time">
        Your Mon, Nov 24 · 10:00 AM visit moved. Pick one of the new times.
      </Banner>
    ) : null;

  const options = (
    <div role="radiogroup" aria-label="Proposed times" className="hc-v32-slots">
      {slots.map((s) => (
        <OptionCard
          key={s.id}
          title={s.label}
          description={s.note}
          selected={picked === s.id}
          disabled={done || s.tooSoon}
          onClick={() => setPicked(s.id)}
        />
      ))}
    </div>
  );

  const confirmedDetails = result === 'confirmed';
  const after = rental ? (
    <ProCard title="Rental rules">
      <ProKeyValues
        rows={[
          { key: 'Tenant windows', value: 'Weekdays 7–9 AM · after 5 PM' },
          { key: 'Entry notice', value: 'Arizona: 2 days' },
          { key: 'Waiver', value: 'None on file' },
          { key: 'Estimate fee', value: '$49 · sent to payer to accept' },
        ]}
      />
    </ProCard>
  ) : (
    <ProCard title="After you confirm">
      <ProKeyValues
        rows={[
          { key: 'Address', value: confirmedDetails ? '1180 W Example Dr, Oro Valley' : 'Shared on confirmation' },
          { key: 'On site', value: confirmedDetails ? 'Homeowner' : 'Shared on confirmation' },
          { key: 'Access', value: 'Job day only' },
        ]}
      />
      <p className="hc-small hc-muted">
        Shows on Jobs and your calendar as Estimate. Check in on arrival, then add notes and photos.
      </p>
    </ProCard>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active={viaRequests ? 'requests' : 'jobs'}
        appTitle="Estimate visit"
        onBack={back}
        bottom={
          done ? undefined : rental ? (
            <BottomActions primaryLabel="Propose slots" onPrimary={confirm} />
          ) : (
            <BottomActions
              primaryLabel={`Confirm ${slot.short}`}
              onPrimary={confirm}
              secondaryLabel="Propose another time"
              onSecondary={proposeAnother}
            />
          )
        }
      >
        <h1 className="hc-visually-hidden">{title}</h1>
        {banner}
        {rental ? (
          <p className="hc-medium">Slots inside the tenant’s windows, at least 2 days out (Arizona entry notice).</p>
        ) : (
          <>
            <p className="hc-medium-semibold">Repipe estimate · Oro Valley</p>
            <p className="hc-medium">Times that fit your calendar and the homeowner’s:</p>
          </>
        )}
        {options}
        {rental ? (
          <p className="hc-small hc-muted">
            Estimate-visit fee goes to the payer (Mesa Verde Holdings) to accept. The tenant can’t accept fees.
          </p>
        ) : (
          <>
            {!done && (
              <button type="button" className="hc-v32-link hc-focus-ring" onClick={decline}>
                Decline the visit
              </button>
            )}
            <p className="hc-small hc-muted">
              {confirmedDetails
                ? 'Address: 1180 W Example Dr, Oro Valley · On site: Homeowner · Access on the job day only.'
                : 'The exact address and who will be there show once you confirm.'}
            </p>
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active={viaRequests ? 'requests' : 'jobs'}
      title={title}
      subtitle={subtitle}
      breadcrumb={
        viaRequests ? (
          <ConsoleBreadcrumb parent="Requests" parentTo={requests} current="Estimate visit" />
        ) : (
          <ProJobsBreadcrumb current="Estimate visit" />
        )
      }
      actions={
        <>
          <Button variant="secondary" disabled={done} onClick={decline}>
            Decline
          </Button>
          <Button disabled={done} onClick={confirm}>
            Confirm
          </Button>
        </>
      }
    >
      {banner}
      <div className="hc-web__cols">
        <div className="hc-web__col">
          <ProCard title={rental ? 'Proposed slots' : 'Proposed times'}>
            {options}
            {!done && (
              <div>
                <button type="button" className="hc-v32-link hc-focus-ring" onClick={rental ? confirm : proposeAnother}>
                  {rental ? 'Propose slots' : 'Propose another time'}
                </button>
              </div>
            )}
          </ProCard>
        </div>
        <div className="hc-web__col">{after}</div>
      </div>
      {result === 'confirmed' && (
        <div>
          <Button variant="secondary" onClick={() => navigate(jobs)}>
            Back to Jobs
          </Button>
        </div>
      )}
    </ProAppWebPage>
  );
}
