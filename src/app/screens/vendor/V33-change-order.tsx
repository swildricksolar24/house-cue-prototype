import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { screenPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProNotLivePage, ProTable, useProFrom } from './_pro-signup';
import './V33-change-order.css';

/** As drawn: the quote was $373 (V10); the thermostat adds $48, so the new total is $421 (V14 / V16) */
const QUOTED = 373;
const LINES = [
  { item: 'Thermostat (part)', amount: 28 },
  { item: 'Labor, 15 min', amount: 20 },
];
const DIFF = LINES.reduce((s, l) => s + l.amount, 0);

/**
 * V33 Change order — Figma B11 masters mobile 211:44856 / web 211:44857 (section 57:217; J2 Job instances 216:7728 /
 * 216:8556). P0, under Jobs: opened from V12 Job detail for that job (?job=, default the water heater repair in
 * progress today, V11's Active row); breadcrumb "Jobs / Water heater repair / Change order" (Jobs → V11, the job → V12)
 * and the phone's back arrow go to V12.
 * Web: "Change order · water heater repair · The homeowner approves or declines on their job tracker", Send; What
 * changed and why (Description, Photos (2)); New line items (Thermostat (part) $28, Labor, 15 min $20), Price difference
 * +$48, New total $421; Parts needed instead? (Part and expected date, the return-visit note). Phone: the job, What
 * changed, Photos (2), Thermostat (part + labor) +$48, New total $421, the hold note, Send to homeowner. Signed-in web
 * pages stack their columns.
 * The note's key states: Draft (default); Sent → waiting (after Send: a banner, the form read-only); ?state=approved
 * (total updated: $421, the hold extended); ?state=declined (original scope, $373); ?state=above-cap (above the
 * homeowner's spend cap: they must approve manually); ?state=parts-needed (a return visit instead of extra charges).
 * Not drawn: those banners' copy is written to the note. Review change: Send needs a description; the hold note (phone
 * only in Figma) shows on web too, under the totals.
 */
// Review change: a new pro who isn't live yet has no jobs, so they see this page empty (ProNotLivePage, Finish setting up) instead of a change order on the water heater job
export default function ChangeOrderScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage subPage active="jobs" title="Change order" subtitle="Not live yet" emptyTitle="No jobs yet" body="Once you go live, you can ask the homeowner to change a booked job here." />
  ) : (
    <ChangeOrder {...props} />
  );
}

function ChangeOrder(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = useProFrom();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const jobId = params.get('job') ?? 'water-heater';

  // Review change: the description and the part start blank for everyone, the drawn answers as placeholders (the
  // approved / declined states keep them: that change order was already sent); the drawn answers are the helper menu's
  // Pro Demo fill-in
  const alreadySent = state === 'approved' || state === 'declined';
  const drawnDescription = mobile ? 'Thermostat also failed' : 'Thermostat also failed during testing';
  const drawnParts = 'Thermostat · Fri, Nov 21';
  const [description, setDescription] = useState(alreadySent ? drawnDescription : '');
  const [parts, setParts] = useState(alreadySent ? drawnParts : '');
  const [sent, setSent] = useState(false);
  // A new ?state= from the prototype bar starts the screen fresh.
  useEffect(() => setSent(false), [screenState]);
  useDemoActions(
    alreadySent || sent
      ? []
      : [
          {
            label: 'Pro Demo',
            onClick: () => {
              setDescription(drawnDescription);
              setParts(drawnParts);
            },
          },
        ],
  );

  const q = [from ? `from=${from}` : '', `job=${jobId}`].filter(Boolean).join('&');
  const jobDetail = `${screenPath('V12', 'pro')}?${q}`;
  const jobs = `${screenPath('V11', 'pro')}${from ? `?from=${from}` : ''}`;

  const partsNeeded = state === 'parts-needed';
  const answered = state === 'approved' || state === 'declined';
  const locked = sent || answered;
  const canSend = description.trim() !== '' && !locked;

  const statusBanner =
    state === 'approved' ? (
      <Banner tone="success" title="Approved · new total $421">
        The homeowner approved the thermostat. The payment hold is extended to $421; you’re paid the full total after
        sign-off.
      </Banner>
    ) : state === 'declined' ? (
      <Banner tone="warning" title="Declined · original scope">
        The homeowner declined the thermostat. Finish the quoted work for $373, or{' '}
        <Link className="hc-v33-link hc-focus-ring" to={jobDetail}>
          talk it through from the job
        </Link>
        .
      </Banner>
    ) : state === 'above-cap' ? (
      <Banner tone="warning" title="Above the homeowner’s spend cap">
        Their agent can’t approve this on its own. The homeowner must approve it manually on their job tracker.
      </Banner>
    ) : partsNeeded ? (
      <Banner tone="info" title="Parts needed · return visit">
        Send the part and expected date instead of extra charges. A return visit is scheduled like an estimate visit.
      </Banner>
    ) : null;

  const sentBanner = sent && (
    <Banner tone="success" title={partsNeeded ? 'Return visit requested' : 'Sent · waiting for the homeowner'}>
      {partsNeeded
        ? `${parts}. The homeowner picks a time for the return visit on their job tracker.`
        : 'They approve or decline on their job tracker. You can’t charge the extra until they approve.'}{' '}
      <Link className="hc-v33-link hc-focus-ring" to={jobDetail}>
        Back to the job
      </Link>
    </Banner>
  );

  const total = state === 'declined' ? QUOTED : QUOTED + DIFF;
  const holdNote = 'You can’t charge the extra until the homeowner approves. Approval extends the payment hold.';

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active="jobs"
        appTitle="Change order"
        onBack={() => navigate(jobDetail)}
        bottom={
          locked ? undefined : (
            <BottomActions
              primaryLabel={partsNeeded ? 'Send return visit' : 'Send to homeowner'}
              primaryDisabled={!canSend}
              onPrimary={() => setSent(true)}
            />
          )
        }
      >
        <h1 className="hc-visually-hidden">Change order · water heater repair</h1>
        {sentBanner}
        {statusBanner}
        <p className="hc-medium-semibold">Water heater repair · in progress</p>
        <Input
          label="What changed" required
          placeholder={`e.g. ${drawnDescription}`}
          value={description}
          onValueChange={setDescription}
          disabled={locked}
        />
        <ImagePlaceholder label="Photos (2)" height={110} />
        {partsNeeded ? (
          <Input
            label="Part and expected date"
            placeholder={`e.g. ${drawnParts}`}
            value={parts}
            onValueChange={setParts}
            disabled={locked}
          />
        ) : (
          <ProKeyValues
            rows={[
              { key: 'Thermostat (part + labor)', value: state === 'declined' ? 'Declined' : `+$${DIFF}` },
              { key: 'New total', value: `$${total}` },
            ]}
          />
        )}
        {!partsNeeded && !answered && <p className="hc-small hc-muted">{holdNote}</p>}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="jobs"
      title="Change order · water heater repair"
      subtitle="The homeowner approves or declines on their job tracker"
      breadcrumb={
        <ConsoleBreadcrumb parent="Jobs" parentTo={jobs} trail={[{ label: 'Water heater repair', to: jobDetail }]} current="Change order" />
      }
      actions={
        locked ? undefined : (
          <Button disabled={!canSend} onClick={() => setSent(true)}>
            Send
          </Button>
        )
      }
    >
      {sentBanner}
      {statusBanner}
      <div className="hc-v33-web__cols hc-web__cols">
        <div className="hc-web__col">
          <ProCard title="What changed and why">
            <Input
              label="Description" required
              placeholder={`e.g. ${drawnDescription}`}
              value={description}
              onValueChange={setDescription}
              disabled={locked}
            />
            <ImagePlaceholder label="Photos (2)" height={106} />
          </ProCard>
        </div>
        <div className="hc-web__col">
          <ProCard title="New line items">
            <ProTable head={['Item', 'Amount']} rows={LINES.map((l) => [l.item, `$${l.amount}`])} />
            <ProKeyValues
              rows={[
                { key: 'Price difference', value: state === 'declined' ? 'Declined' : `+$${DIFF}` },
                { key: 'New total', value: `$${total}` },
              ]}
            />
            {!answered && <p className="hc-small hc-muted">{holdNote}</p>}
          </ProCard>
          <ProCard title="Parts needed instead?">
            <Input
              label="Part and expected date"
              placeholder={`e.g. ${drawnParts}`}
              value={parts}
              onValueChange={setParts}
              disabled={locked}
            />
            <p className="hc-small hc-muted">A return visit is scheduled like an estimate visit.</p>
          </ProCard>
        </div>
      </div>
    </ProAppWebPage>
  );
}
