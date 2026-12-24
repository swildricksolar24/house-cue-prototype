import { liveRequest, useLiveRequests } from './_pro-live';
import { LiveJobPage } from './_pro-live-pages';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { openConvoDock } from '../../messages/dockStore';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Icon } from '../../../components/Icon/Icon';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { NOT_BUILT } from '../../shells/navPaths';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProCol, ProCols, ProKeyValues, ProNotLivePage, useProFrom } from './_pro-signup';
import './V12-job-detail.css';
import { FieldPaperwork } from './_field-paperwork';

/** The two jobs V12 draws (?job=): the water heater repair (default) and the rental kitchen sink (?job=sink / ?state=rental) */
import { ProPropertyName } from './_pro-property';

export const PRO_JOBS = {
  'water-heater': {
    title: 'Water heater repair',
    when: 'Thu, Nov 20 · 9–11 AM',
    address: '3142 E Example St, Phoenix',
  },
  sink: {
    title: 'Kitchen sink · P-trap',
    when: 'Thu, Nov 13 · 8–10 AM',
    address: '1418 E Roosevelt St, Unit A',
  },
} as const;
export type ProJobId = keyof typeof PRO_JOBS;

/** ?job= → a known job id (water heater by default) */
export function proJobId(value: string | null): ProJobId {
  return value === 'sink' ? 'sink' : 'water-heater';
}

/** URL of a job page (V12 / V13 / V15 / V33 / V34 …) keeping ?from= and the job */
export function proJobPath(code: string, from: string | null | undefined, job: ProJobId, extra?: string) {
  return `${screenPath(code, 'pro')}?${[from ? `from=${from}` : '', `job=${job}`, extra ?? ''].filter(Boolean).join('&')}`;
}

const SUMMARY =
  'Water heater: Rheem 50 gal electric, 9 years old; lower element replaced 2024. Last HouseCue job: T&P valve, Mar 2026 (proof photos on file). Main shutoff: garage, north wall.';

/**
 * V12 Job detail — Figma J2 (Job) mobile 273:22972 / web 273:23540 (the rental state); B7 section 50:2642: masters
 * 211:24529 / 211:24530, "Rental contact vs payer" 270:7993 / 270:8315, "Summarize this home" 476:8810 / 476:9022.
 * P0, under Jobs: breadcrumb "Jobs / <job>" (Jobs → V11) and the phone's back go to the job list. ?job= picks the job:
 * water-heater (default, as drawn: Thu, Nov 20 · 9–11 AM, 3142 E Example St, Phoenix, $373, the V10 quote) or sink (the
 * rental job). Web: title, when and address, Message (→ V15) / Confirm job; Job (scope, price, payment, on site, approver,
 * access instructions), Item passport (photos and manual), Home record shared with you, If you can't do this job →
 * Cancel this job (V34). Phone: when + Payment held, address / on site / price, Access instructions, Item passport,
 * Service history, Your contract, Cancel this job, Confirm job / Offer new times (→ V32).
 * Confirm job answers in place ("Job confirmed"). The note's key states: ?state=slot-taken (slot no longer free → offer
 * new times), ?state=job-day (access shown on the job day only: the gate code, and Check in → V13), ?state=caregiver
 * (on-site contact and approver both shown), ?state=assistant (HouseCue assistant: Summarize this home, as drawn; the
 * other two prompts have no screen here: disabled), ?state=rental (contact vs payer, as drawn: Start job → V13, Can't
 * access → V13's can't-get-in, Change order to payer → V33, Message the payer → V15). Calls have no screen: disabled.
 * Review changes: the phone's contract "Sonoran Pipe terms.pdf" reads "Copperwick Pipe terms.pdf" (this pro's business);
 * the rental web subtitle uses the rental job's visit and address (Figma repeats the water heater's); "(#188)" dropped
 * from the completion note (a ticket reference); the phone gets a Message row (Figma has no way to V15 there).
 * Not drawn: household member booked (shown: Pat L. · household member is the default).
 */
// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of the water heater repair job page with the "Copperwick Pipe terms.pdf" contract
// Review change: a job won from a request the homeowner really sent (?job=<record id>, _pro-live.ts) opens LiveJobPage
export default function JobDetailScreen(props: ScreenProps) {
  const [params] = useSearchParams();
  useLiveRequests();
  const live = liveRequest(params.get('job'));
  return inProSetup() ? (
    <ProNotLivePage subPage active="jobs" title="Job" subtitle="Not live yet" emptyTitle="No jobs yet" body="Once you go live, the jobs homeowners book with you show up here." />
  ) : live?.state === 'won' ? (
    <LiveJobPage key={live.id} r={live} />
  ) : (
    <JobDetail {...props} />
  );
}

function JobDetail(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const rental = state === 'rental' || params.get('job') === 'sink';
  const job: ProJobId = rental ? 'sink' : 'water-heater';
  const j = PRO_JOBS[job];
  const jobDay = state === 'job-day';
  const slotTaken = state === 'slot-taken';
  const caregiver = state === 'caregiver';
  const assistant = state === 'assistant';

  const [confirmed, setConfirmed] = useState(false);
  const [summary, setSummary] = useState(assistant);

  const to = (code: string, extra?: string) => proJobPath(code, from, job, extra);
  // Review change: Message opens this job's conversation with the customer docked on the page (messages/ConvoDock.tsx)
  const message = () => (rental ? openConvoDock('corinne', 'corinne-sink', 'pro') : openConvoDock('pat', 'pat-wh', 'pro'));
  const jobs = `${screenPath('V11', 'pro')}${from ? `?from=${from}` : ''}`;
  const breadcrumb = <ConsoleBreadcrumb parent="Jobs" parentTo={jobs} current={j.title} />;

  const confirmedBanner = confirmed && (
    <Banner tone="success" title="Job confirmed">
      {j.when}. The homeowner sees it on their job tracker.
    </Banner>
  );
  const slotBanner = slotTaken && !confirmed && (
    <Banner tone="warning" title="This slot is no longer free">
      Something else is booked for {j.when}. Offer the homeowner new times.
    </Banner>
  );
  const primary = slotTaken
    ? { label: 'Offer new times', run: () => navigate(to('V32')) }
    : jobDay
      ? { label: 'Check in', run: () => navigate(to('V13')) }
      : { label: 'Confirm job', run: () => setConfirmed(true) };

  /* ---------------- Rental: contact vs payer ---------------- */
  if (rental) {
    const completion = (
      <Banner tone="info" title="Completion">
        The tenant confirms first, then the landlord signs off. 72 h auto-approve runs from the tenant’s confirmation.
      </Banner>
    );
    const person = (label: string, value: string, action: ReactNode) => (
      <div className="hc-v12-person">
        <div>
          <p className="hc-small hc-muted">{label}</p>
          <p className="hc-medium">{value}</p>
        </div>
        {action}
      </div>
    );
    const call = (
      <button type="button" className="hc-v12-action hc-focus-ring" disabled title={NOT_BUILT}>
        Call
      </button>
    );
    const messageAction = (
      <button type="button" className="hc-v12-action hc-focus-ring" onClick={message}>
        Message
      </button>
    );

    if (mobile) {
      return (
        <ProAppMobilePage
          active="jobs"
          appTitle={j.title}
          onBack={() => navigate(jobs)}
          bottom={
            <BottomActions
              primaryLabel={confirmed ? 'Start job' : 'Confirm job'}
              onPrimary={() => (confirmed ? navigate(to('V13')) : setConfirmed(true))}
              secondaryLabel="Offer new times"
              onSecondary={() => navigate(to('V32'))}
            />
          }
        >
          <h1 className="hc-visually-hidden">{j.title}</h1>
          {confirmedBanner}
          <div className="hc-v12-when">
            {/* Review change: the pro's nickname for the property, else the primary contact, under its address */}
            <ProPropertyName address={j.address} />
            <StatusPill label="Rental" tone="info" />
          </div>
          {person('Contact (tenant)', 'Marisol Ortega · 602-555-0148', call)}
          {person('Payer', 'Mesa Verde Holdings · Corinne V.', messageAction)}
          <ProKeyValues
            rows={[
              { key: 'Entry notice', value: 'Sent Nov 10 · Arizona 2 days' },
              { key: 'Entry', value: 'Allowed when out · code on visit day' },
            ]}
          />
          <p className="hc-small hc-muted">
            Tenant confirms first, then the landlord signs off. 72 h auto-approve runs from the tenant’s confirmation.
          </p>
          <FieldPaperwork job={job} by="You" />
        </ProAppMobilePage>
      );
    }

    return (
      <ProAppWebPage
        active="jobs"
        title={j.title}
        subtitle={`${j.when} · ${j.address}`}
        breadcrumb={breadcrumb}
        actions={
          <>
            <Button variant="secondary" onClick={message}>
              Message
            </Button>
            <Button disabled={confirmed} onClick={() => setConfirmed(true)}>
              {confirmed ? 'Confirmed' : 'Confirm job'}
            </Button>
          </>
        }
      >
        {confirmedBanner}
        <ProCols>
          <ProCol>
            <ProCard title="Job">
              <dl className="hc-v12-facts">
                <div><dt>Property</dt><dd><ProPropertyName address={j.address} /></dd></div>
                <div><dt>Scope</dt><dd>Replace cracked P-trap under kitchen sink</dd></div>
                <div><dt>Visit</dt><dd>Thu Nov 13, 8–10 AM</dd></div>
                <div><dt>Entry notice</dt><dd>Sent Nov 10 · Arizona 2 days</dd></div>
                <div><dt>Entry</dt><dd>Allowed when out · lockbox code shown on the visit day</dd></div>
              </dl>
            </ProCard>
            <div className="hc-pro-buttons">
              <Button onClick={() => navigate(to('V13'))}>Start job</Button>
              <Button variant="secondary" onClick={() => navigate(to('V13', 'state=cant-get-in'))}>
                Can’t access
              </Button>
              <Button variant="tertiary" onClick={() => navigate(to('V33'))}>
                Change order to payer
              </Button>
            </div>
          </ProCol>
          <ProCol>
            <ProCard title="People">
              <div className="hc-v12-people">
                {person('Contact (tenant)', 'Marisol Ortega · 602-555-0148', call)}
                {person('Payer', 'Mesa Verde Holdings · Corinne Vasquez (manager)', messageAction)}
                {person('Payment', 'Held on landlord’s card', null)}
              </div>
            </ProCard>
            {completion}
            <FieldPaperwork job={job} by="You" />
          </ProCol>
        </ProCols>
      </ProAppWebPage>
    );
  }

  /* ---------------- Water heater repair ---------------- */
  const onSite = caregiver ? 'Pat L. · caregiver (on-site contact)' : 'Pat L. · household member';
  const approver = caregiver ? 'Dana L. · account owner (approves changes and sign-off)' : 'Account owner';
  const access = jobDay ? 'Gate code 4417 · side gate, then the garage door' : 'Encrypted · shown on the job day only';

  const assistantPanel = assistant && (
    <section className="hc-v12-assistant" aria-label="HouseCue assistant">
      <div className="hc-v12-assistant__head">
        <Icon name="chat" size={20} />
        <h2 className="hc-medium-semibold">HouseCue assistant</h2>
      </div>
      <p className="hc-small hc-muted">Drafts only. You review and send.</p>
      <button type="button" className="hc-v12-prompt hc-focus-ring" disabled title={NOT_BUILT}>
        Draft my quote from the brief
      </button>
      <button type="button" className="hc-v12-prompt hc-focus-ring" disabled title={NOT_BUILT}>
        Which proof photos do I still need?
      </button>
      <button type="button" className="hc-v12-prompt hc-focus-ring" aria-expanded={summary} onClick={() => setSummary((s) => !s)}>
        Summarize this home
      </button>
      {summary && (
        <div className="hc-v12-draft" role="status">
          <p className="hc-small hc-muted">Home summary · home and items only</p>
          <p className="hc-medium">{SUMMARY}</p>
        </div>
      )}
    </section>
  );

  if (mobile) {
    const row = (title: string, description: string, link?: string) =>
      link ? (
        <Link className="hc-pro-row-link" to={link}>
          <ListRow title={title} description={description} />
        </Link>
      ) : (
        <ListRow title={title} description={description} />
      );
    return (
      <ProAppMobilePage
        active="jobs"
        appTitle={j.title}
        onBack={() => navigate(jobs)}
        bottom={
          <BottomActions
            primaryLabel={confirmed ? 'Confirmed' : primary.label}
            primaryDisabled={confirmed}
            onPrimary={primary.run}
            secondaryLabel={slotTaken ? undefined : 'Offer new times'}
            onSecondary={() => navigate(to('V32'))}
          />
        }
      >
        <h1 className="hc-visually-hidden">{j.title}</h1>
        {confirmedBanner}
        {slotBanner}
        <div className="hc-v12-when">
          <p className="hc-large-bold">{j.when}</p>
          <StatusPill label="Payment held" tone="warning" />
        </div>
        {assistantPanel}
        <ProKeyValues
          rows={[
            { key: 'Property', value: <ProPropertyName address={j.address} /> },
            { key: 'On site', value: onSite },
            ...(caregiver ? [{ key: 'Approver', value: 'Dana L. · account owner' }] : []),
            { key: 'Price as quoted', value: '$373' },
          ]}
        />
        <div>
          {row('Access instructions', jobDay ? access : 'Shown on the job day only')}
          {row('Item passport', 'Rheem 50 gal · 9 yrs · manual')}
          {row('Service history', 'Flushed Mar 2025 by you')}
          {row('Your contract', 'Copperwick Pipe terms.pdf')}
          <button type="button" className="hc-pro-row-link hc-v12-row-btn" onClick={message}>
            <ListRow title="Messages" description="Pat L. · 9:12 AM" />
          </button>
        </div>
        <FieldPaperwork job={job} by="You" />
        <Link className="hc-v12-link hc-focus-ring hc-medium-semibold" to={to('V34')}>
          Cancel this job
        </Link>
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      active="jobs"
      title={j.title}
      subtitle={`${j.when} · ${j.address}`}
      breadcrumb={breadcrumb}
      actions={
        <>
          <Button variant="secondary" onClick={message}>
            Message
          </Button>
          <Button disabled={confirmed} onClick={primary.run}>
            {confirmed ? 'Confirmed' : primary.label}
          </Button>
        </>
      }
    >
      {confirmedBanner}
      {slotBanner}
      <ProCols>
        <ProCol>
          <ProCard title="Job">
            <ProKeyValues
              rows={[
                { key: 'Property', value: <ProPropertyName address={j.address} /> },
                { key: 'Scope', value: 'Replace lower element and thermostat; flush tank' },
                { key: 'Price as quoted', value: '$373' },
                { key: 'Payment', value: 'Held by HouseCue until sign-off' },
                { key: 'On site', value: onSite },
                { key: 'Approver', value: approver },
              ]}
            />
            <ListRow title="Access instructions" description={access} icon={jobDay ? 'lock' : 'check'} />
          </ProCard>
          <ProCard title="Item passport">
            <ProKeyValues
              rows={[
                { key: 'Item', value: 'Rheem 50 gal electric' },
                { key: 'Serial', value: 'RH50-0419-8841' },
                { key: 'Age', value: '9 years' },
                { key: 'Last service', value: 'Flush, Mar 2025 (you)' },
              ]}
            />
            <ImagePlaceholder label="Photos and manual" height={110} />
          </ProCard>
        </ProCol>
        <ProCol>
          {assistantPanel}
          <FieldPaperwork job={job} by="You" />
          <ProCard title="Home record shared with you">
            <ListRow title="Garage" description="Concrete floor · shut-off on north wall" />
            <ListRow title="Materials" description="PEX supply lines (2019)" />
          </ProCard>
          <ProCard title="If you can’t do this job">
            <p className="hc-small hc-muted">
              Cancelling inside 24 hours counts as a late cancellation. The homeowner’s agent rebooks the next quote or asks
              them first, as they chose.
            </p>
            <Link className="hc-v12-link hc-focus-ring hc-medium" to={to('V34')}>
              Cancel this job
            </Link>
          </ProCard>
        </ProCol>
      </ProCols>
    </ProAppWebPage>
  );
}
