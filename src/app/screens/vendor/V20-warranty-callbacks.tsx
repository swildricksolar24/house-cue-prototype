import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { DataTable } from '../../../components/DataTable/DataTable';
import { screenPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProJobsBreadcrumb, ProKeyValues, ProNotLivePage, useProFrom } from './_pro-signup';
import './V20-warranty-callbacks.css';

type Decision = 'covered' | 'not-covered' | 'quote';
type Claim = { id: string; title: string; job: string; jobDetail: string; open: boolean };

/** As drawn: one open claim (2 days left) and one decided */
const CLAIMS: Claim[] = [
  { id: 'water-heater', title: 'Water heater leaking again', job: 'Aug 12', jobDetail: 'Aug 12 · water heater install', open: true },
  { id: 'faucet', title: 'Faucet drip', job: 'Jul 30', jobDetail: 'Jul 30 · faucet replacement', open: false },
];

const OPTIONS: { value: Decision; title: string; web: string; mobile: string }[] = [
  { value: 'covered', title: 'Covered', web: 'Schedule the repair at no charge', mobile: 'Schedule the repair at no charge' },
  { value: 'not-covered', title: 'Not covered', web: 'Reason required; the homeowner can appeal for free', mobile: 'Give a reason. The homeowner can appeal for free.' },
  { value: 'quote', title: 'Offer a quote', web: 'If the failure is outside your warranty', mobile: 'If the failure is outside your warranty' },
];

/** The web's drawn Not covered reason (the placeholder on both, and the Pro Demo fill-in) */
const REASON_EXAMPLE = 'Damage from a dropped object, not workmanship';

/**
 * V20 Warranty callbacks — Figma J2 mobile 217:11064, web 217:12334 (B7 section 50:4339, masters 211:24539 /
 * 211:24540; Empty / Loading / Error 110:18265… / 110:18437…). P0, under Jobs as drawn (Jobs active).
 * Web: "Warranty callbacks · Respond within 3 business days or the claim goes to support", a Claim / Original job /
 * Respond by table (rows select a claim) and the claim: original job, warranty, reported, homeowner photos, the decision
 * options, Reason, Send decision. Signed-in web pages stack their columns, so the claim sits under the table.
 * Phone: "Warranty callback" with the open claim, the photo and the homeowner's words, the options, Continue.
 * Breadcrumb "Jobs / Warranty callbacks" (Jobs → V11); the phone's back arrow goes to V11.
 * The note's key states: Covered → schedule the repair, no payment (a banner with Pick a time → V32 Visit scheduling);
 * Not covered → a reason is required (Send decision / Continue stay disabled without one) and the homeowner may appeal
 * for free; Offer a quote → V10 Quote builder. Review changes: web gets the phone's third option, Offer a quote (the
 * note lists it); the phone asks for the reason under Not covered (it draws no field); the decided Faucet drip claim
 * shows its decision (invented, the same shape: covered, repaired at no charge).
 * States: ?state=escalated (not drawn, the note's "No response → escalates to support": copy written to it), empty
 * ("No callbacks"), loading, error ("Couldn't load warranty callbacks"). Not built: "Vendor left the network" is the
 * homeowner's side.
 */
// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of warranty callbacks on the demo pro’s past jobs
export default function WarrantyCallbacksScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="jobs" title="Warranty callbacks" subtitle="Not live yet" emptyTitle="No callbacks yet" body="Once you go live, warranty callbacks on jobs you’ve done show up here." />
  ) : (
    <WarrantyCallbacks {...props} />
  );
}

function WarrantyCallbacks(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;
  const escalated = state === 'escalated';

  const [selected, setSelected] = useState(CLAIMS[0].id);
  // Web draws Not covered picked with its reason; the phone draws Covered picked
  const [decision, setDecision] = useState<Decision>(mobile ? 'covered' : 'not-covered');
  // Review change: the reason starts blank for everyone (the drawn reason is the placeholder); the helper menu's Pro
  // Demo fill-in picks Not covered and fills the drawn reason
  const [reason, setReason] = useState('');
  const [sent, setSent] = useState<Decision | null>(null);

  const claim = CLAIMS.find((c) => c.id === selected) ?? CLAIMS[0];
  // The decision form shows with the claims (no empty / loading / error state) on the open claim, until it's decided
  const deciding = !['empty', 'error', 'loading'].includes(state) && !escalated && !sent && (mobile || claim.open);
  useDemoActions(
    deciding
      ? [
          {
            label: 'Pro Demo',
            onClick: () => {
              setDecision('not-covered');
              setReason(REASON_EXAMPLE);
            },
          },
        ]
      : [],
  );
  const jobs = `${screenPath('V11', 'pro')}${keep}`;
  const quote = `${screenPath('V10', 'pro')}?${from ? `from=${from}&` : ''}request=water-heater`;
  const visit = `${screenPath('V32', 'pro')}${keep}`;
  const canSend = !escalated && (decision !== 'not-covered' || reason.trim() !== '');

  const send = () => {
    if (decision === 'quote') {
      navigate(quote);
      return;
    }
    setSent(decision);
  };

  // A claim's Respond by pill: the open one counts down until it's decided or goes to support
  const respondBy = (c: Claim): { label: string; tone: StatusTone } =>
    c.open && escalated
      ? { label: 'With support', tone: 'danger' }
      : !c.open || sent
        ? { label: 'Decided', tone: 'success' }
        : { label: '2 days', tone: 'warning' };

  const stateContent =
    state === 'empty' ? (
      <StateBlock title="No callbacks" body="Warranty callbacks for your past jobs show up here." />
    ) : state === 'error' ? (
      <StateBlock
        kind="error"
        title="Couldn’t load warranty callbacks"
        body="Check your connection and try again. Nothing was lost."
        actionLabel="Try again"
        onAction={() => setScreenState('default')}
      />
    ) : state === 'loading' ? (
      <>
        <SkeletonCard label="Loading warranty callbacks" />
        <SkeletonCard label="Loading warranty callbacks" />
      </>
    ) : null;

  const escalatedBanner = escalated && (
    <Banner tone="error" title="Sent to support">
      No decision within 3 business days, so support now handles the water heater claim. They may contact you.
    </Banner>
  );

  const sentBanner =
    sent === 'covered' ? (
      <Banner tone="success" title="Decision sent: covered">
        The homeowner pays nothing for the repair.{' '}
        <Link className="hc-v20-link hc-focus-ring" to={visit}>
          Pick a time
        </Link>
      </Banner>
    ) : sent === 'not-covered' ? (
      <Banner tone="info" title="Decision sent: not covered">
        The homeowner sees your reason and can appeal for free.
      </Banner>
    ) : null;

  const options = (
    <>
    <span className="hc-input__label">
      Your decision
      <RequiredMark />
    </span>
    <div className="hc-v20-options" role="radiogroup" aria-label="Your decision">
      {OPTIONS.map((o) => (
        <OptionCard
          key={o.value}
          title={o.title}
          description={mobile ? o.mobile : o.web}
          selected={decision === o.value}
          disabled={!!sent || escalated}
          onClick={() => setDecision(o.value)}
        />
      ))}
    </div>
    </>
  );
  const reasonField = decision === 'not-covered' && (
    <Input
      label="Reason" required
      placeholder={`e.g. ${REASON_EXAMPLE}`}
      value={reason}
      onValueChange={setReason}
      disabled={!!sent || escalated}
    />
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    const open = CLAIMS[0];
    return (
      <ProAppMobilePage
        active="jobs"
        appTitle="Warranty callback"
        onBack={() => navigate(jobs)}
        bottom={
          stateContent || sent ? undefined : (
            <BottomActions primaryLabel="Continue" primaryDisabled={!canSend} onPrimary={send} />
          )
        }
      >
        <h1 className="hc-visually-hidden">Warranty callback</h1>
        {stateContent ?? (
          <>
            {escalatedBanner}
            {sentBanner}
            <ProCard title={open.title} aside={<StatusPill label="2 days left" tone="warning" />}>
              <p className="hc-small hc-muted">Original job Aug 12 · 1-year workmanship warranty</p>
              <ImagePlaceholder label="Homeowner photo" height={110} />
              <p className="hc-medium">Leak at the drain valve since Sunday.</p>
            </ProCard>
            {options}
            {reasonField}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="jobs"
      title="Warranty callbacks"
      subtitle="Respond within 3 business days or the claim goes to support"
      breadcrumb={<ProJobsBreadcrumb current="Warranty callbacks" />}
    >
      {stateContent ?? (
        <>
          {escalatedBanner}
          {sentBanner}
          {/* Review change: the claims go through the shared DataTable: search, sort by a column, filter by Respond by
              (its status) and drag the columns into another order. The claim names still select a claim. */}
          <DataTable<Claim>
            id="pro-warranty-callbacks"
            label="claims"
            rows={CLAIMS}
            rowKey={(c) => c.id}
            rowClassName={(c) => (c.id === selected ? 'is-selected' : undefined)}
            searchText={(c) => c.jobDetail}
            wrapClassName="hc-pro-table hc-v20-table"
            columns={[
              {
                key: 'claim',
                label: 'Claim',
                className: 'hc-medium-semibold',
                value: (c) => c.title,
                render: (c) => (
                  <button type="button" className="hc-v20-pick hc-focus-ring" aria-pressed={c.id === selected} onClick={() => setSelected(c.id)}>
                    {c.title}
                  </button>
                ),
              },
              // The original jobs are this year's (Aug 12): sorted as dates
              { key: 'job', label: 'Original job', value: (c) => Date.parse(`${c.job}, 2026`), render: (c) => c.job },
              {
                key: 'respond',
                label: 'Respond by',
                filter: true,
                value: (c) => respondBy(c).label,
                render: (c) => <StatusPill {...respondBy(c)} />,
              },
            ]}
          />
          <ProCard title={claim.title}>
            <ProKeyValues
              rows={[
                { key: 'Original job', value: claim.jobDetail },
                { key: 'Your warranty', value: '1 year, parts and labor' },
                { key: 'Reported', value: claim.open ? 'Sun, Nov 16' : 'Aug 1' },
              ]}
            />
            {claim.open ? (
              <>
                <ImagePlaceholder label="Homeowner photos (2)" height={110} />
                {options}
                {reasonField}
                {!sent && (
                  <div>
                    <Button disabled={!canSend} onClick={send}>
                      {decision === 'quote' ? 'Offer a quote' : 'Send decision'}
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <ProKeyValues
                rows={[
                  { key: 'Decision', value: 'Covered' },
                  { key: 'Repaired', value: 'Aug 4 · no charge' },
                ]}
              />
            )}
          </ProCard>
        </>
      )}
    </ProAppWebPage>
  );
}
