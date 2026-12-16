import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { TimelineStep, type TimelineStepState } from '../../../components/TimelineStep/TimelineStep';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import {
  getProPlan,
  hasProPlan,
  inProSetup,
  PRO_SETUP_STEPS,
  ProBack,
  ProCard,
  ProMobilePage,
  ProStack,
  ProTable,
  ProWebPage,
  proSetupDone,
  useProFrom,
  useProNav,
} from './_pro-signup';
import './V07-go-live-checklist.css';

/** Web "Your steps" table: step, status pill, next. Review change: in the step order (as the stepper), Plan after
 * Payouts (it comes after this checklist); renewal last */
const STEPS: { step: string; status: string; tone: StatusTone; next?: string; renewal?: boolean }[] = [
  { step: 'Business details', status: 'Done', tone: 'success' },
  { step: 'License and insurance', status: 'Pending', tone: 'warning', next: 'Manual license review' },
  { step: 'Background check', status: 'Pending', tone: 'warning', next: 'You can quote, not book' },
  { step: 'Trades, area and pricing', status: 'Done', tone: 'success' },
  { step: 'Working hours', status: 'Done', tone: 'success' },
  { step: 'Payouts and tax', status: 'Done', tone: 'success' },
  { step: 'Plan', status: 'Done', tone: 'success', next: 'Free · 5%' },
  { step: 'Insurance renewal', status: 'Needs action', tone: 'danger', renewal: true },
];

/** Mobile timeline (Figma draws 7 steps; no Working hours). Review change: in the step order, Plan after Payouts; renewal last */
const TIMELINE: { state: TimelineStepState; title: string; meta: string }[] = [
  { state: 'done', title: 'Business details', meta: 'Done' },
  { state: 'current', title: 'License and insurance', meta: 'Pending: manual license review' },
  { state: 'current', title: 'Background check', meta: 'Pending: you can quote, not book, until it clears' },
  { state: 'done', title: 'Trades, area and pricing', meta: 'Done' },
  { state: 'done', title: 'Payouts and tax', meta: 'Done' },
  { state: 'done', title: 'Plan', meta: 'Free · 5%. Change anytime.' },
  { state: 'upcoming', title: 'Insurance renewal', meta: 'Needs action: upload by Dec 1' },
];

/**
 * V07 Go-live checklist — Figma J2 mobile 215:9919, web 215:11131 (B6 masters 211:17585 / 211:17586).
 * On the Account page (review change: was sign-up step 7): the hub for the account setup steps, "In review". Signed in as the Pro Demo (?from=signin) it opens from Account (V22); the pro's home is V08 Today (review change: it was the home until V08 was built).
 * Review change: a new pro reaches this checklist before choosing a plan (V53, then V46 Vetting payment, come after it).
 * Until a plan is picked the Plan row is "To do" with a "Choose a plan" button (web: in the table; phone: under the
 * timeline) that goes on to V53; signed in as the Pro Demo (?from=signin) the plan counts as picked, and every sign-up step
 * is done, Insurance renewal included ("Approved", review change).
 * Branch ?state=quote-only: "Background check pending" (B6 242:27834 / 242:28002), the caution banner on top.
 * The Plan row shows the plan picked on V53. Upload renewal opens V02 (by code; it was step 4 of the old order). Optional now → Portfolio and bio opens V22, Connect a calendar opens V40. Preview my profile and Contact support (V28)
 * have no screen yet: disabled or a plain row.
 */
export default function GoLiveChecklist(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const nav = useProNav();
  const from = useProFrom();
  const planPicked = hasProPlan() || from === 'signin';
  const quoteOnly = (screenState as string) === 'quote-only';
  // Review change: a current pro (signed in as the Pro Demo, ?from=signin) sees every sign-up step done; a new pro sees
  // the Figma "In review" state. The quote-only branch keeps its pending background check.
  // A pro who just joined (V01) is setting up: the checklist lists the setup steps to do (review change)
  const setup = inProSetup();
  const approved = from === 'signin' && !quoteOnly && !setup;
  // The plan picked on V53 (Free until picked)
  const plan = getProPlan() === 'pro' ? 'Pro · 2.5%' : 'Free · 5%';
  const steps = STEPS.map((s) =>
    approved && s.renewal
      ? { ...s, status: 'Done', tone: 'success' as StatusTone, renewal: false }
      : approved && s.status === 'Pending'
      ? { ...s, status: 'Done', tone: 'success' as StatusTone, next: s.step === 'Background check' ? 'Cleared' : 'Verified' }
      : s.step !== 'Plan' ? s : planPicked ? { ...s, next: plan } : { ...s, status: 'To do', tone: 'neutral' as StatusTone, next: undefined },
  );
  const timeline = TIMELINE.map((t) =>
    approved && (t.state === 'current' || t.title === 'Insurance renewal')
      ? { ...t, state: 'done' as TimelineStepState, meta: 'Done' }
      : t.title !== 'Plan'
      ? t
      : planPicked
        ? { ...t, meta: `${plan}. Change anytime.` }
        : { ...t, state: 'upcoming' as TimelineStepState, meta: 'To do: choose Free or Pro' },
  );

  // Review change: signed in as the approved pro, a "Your
  // app" card (in place of "When you are approved") opens the pro app's sections: Today (V08), Requests (V09), Earnings (V16), Account
  // (V22) and Jobs (V11, which opens V52 Report a homeowner and V49 Open a dispute).
  const appRow = (code: string, title: string, description: string) => (
    <Link key={code} className="hc-pro-row-link" to={`${screenPath(code, 'pro')}${nav.keep}`}>
      <ListRow title={title} description={description} />
    </Link>
  );
  const yourApp = (
    <ProCard title="Your app">
      {appRow('V08', 'Today', 'Today’s route, new requests and earnings')}
      {appRow('V09', 'Requests', 'New quote requests from the agent')}
      {appRow('V16', 'Earnings', 'Released, held and next payout')}
      {appRow('V24', 'Account', 'Settings, profile, account status and compliance')}
      {appRow('V11', 'Jobs', 'Upcoming, active and completed jobs')}
    </ProCard>
  );

  /* ---------------- New pro: the setup steps (review change: were sign-up steps 2–9) ---------------- */
  if (setup) {
    const done = proSetupDone();
    const rows = PRO_SETUP_STEPS.map((st) => ({ ...st, done: done.includes(st.code) }));
    const count = rows.filter((r) => r.done).length;
    const allDone = count === rows.length;
    const status = allDone ? 'All steps done · in review, usually within 1 business day' : `${count} of ${rows.length} steps done`;
    const intro = allDone ? (
      <Banner tone="info" title="In review">
        Most reviews finish within 1 business day. You can finish your profile while you wait.
      </Banner>
    ) : (
      <Banner tone="info" title="Finish setting up to go live">
        Do the steps in any order. Each one comes back here when you’re done.
      </Banner>
    );
    const approvedNote = (
      <ProCard title="When you are approved">
        <p className="hc-medium">The app unlocks Today, Requests, Jobs and Earnings.</p>
        <p className="hc-small hc-muted">
          If the background check is still pending, you go live as quote-only and see a banner on Today and on quotes.
        </p>
      </ProCard>
    );
    if (device === 'mobile') {
      return (
        <ProMobilePage appTitle="Go-live checklist" bottom={<BottomActions backLabel="Back" onBack={nav.back} primaryLabel="Preview my profile" primaryDisabled />}>
          <h1 className="hc-visually-hidden">Go-live checklist</h1>
          {intro}
          <ProCard title="Your steps">
            <p className="hc-small hc-muted">{status}</p>
            {rows.map((r) => (
              <Link key={r.code} className="hc-pro-row-link" to={`${screenPath(r.code, 'pro')}${nav.keep}`}>
                <ListRow icon={r.done ? 'success' : 'tasks'} title={r.title} description={r.done ? 'Done' : 'To do'} />
              </Link>
            ))}
          </ProCard>
          {approvedNote}
        </ProMobilePage>
      );
    }
    return (
      <ProWebPage title="Go-live checklist" subtitle={status}>
        <ProStack actions={<ProBack />}>
          {intro}
          <ProCard title="Your steps">
            <ProTable
              head={['Step', 'Status', '']}
              rows={rows.map((r) => [
                r.title,
                <StatusPill key="s" label={r.done ? 'Done' : 'To do'} tone={r.done ? 'success' : 'neutral'} />,
                r.done ? (
                  <Button key="b" variant="tertiary" size="small" icon="edit" title="Edit" aria-label={`Edit ${r.title}`} onClick={() => nav.screen(r.code)} />
                ) : (
                  <Button key="b" variant="secondary" size="tiny" onClick={() => nav.screen(r.code)}>
                    Start
                    <span className="hc-visually-hidden"> {r.title}</span>
                  </Button>
                ),
              ])}
            />
          </ProCard>
          {approvedNote}
        </ProStack>
      </ProWebPage>
    );
  }

  const pending = quoteOnly && (
    <Banner tone="warning" title="Approved to quote. Booking after verification.">
      Your background check is in progress. You can receive requests and send quotes; homeowners can book you once it clears.
    </Banner>
  );

  if (device === 'mobile') {
    return (
      <ProMobilePage
        appTitle="Go-live checklist"
       
        bottom={<BottomActions backLabel="Back" onBack={nav.back} primaryLabel="Preview my profile" primaryDisabled secondaryLabel="Contact support" />}
      >
        <h1 className="hc-visually-hidden">Go-live checklist</h1>
        {approved ? (
          <Banner tone="success" title="Approved">
            All steps are done. You can finish your profile anytime.
          </Banner>
        ) : (
          <Banner tone="info" title="In review">
            Most reviews finish within 1 business day. You can finish your profile while you wait.
          </Banner>
        )}
        <ol className="hc-v07-timeline">
          {timeline.map((t) => (
            <TimelineStep key={t.title} state={t.state} title={t.title} meta={t.meta} />
          ))}
        </ol>
        {approved && yourApp}
        {!planPicked && (
          <div className="hc-pro-buttons">
            <Button variant="secondary" onClick={nav.next}>
              Choose a plan
            </Button>
          </div>
        )}
      </ProMobilePage>
    );
  }

  return (
    <ProWebPage
      title="Go-live checklist"
      subtitle={approved ? 'Approved · all steps done' : 'In review · usually within 1 business day'}
    >
      {/* Review change: Back (to V06) and Contact support sit under the cards (Contact support was in the header row) */}
      <ProStack
        actions={
          <>
            <ProBack />
            <Button variant="secondary">Contact support</Button>
          </>
        }
      >
        {pending}
        <ProCard title="Your steps">
          <ProTable
            head={['Step', 'Status', 'Next']}
            rows={steps.map((s) => [
              s.step,
              <StatusPill key="s" label={s.status} tone={s.tone} />,
              s.renewal ? (
                <Button key="n" variant="secondary" onClick={() => nav.screen('V02')}>
                  Upload renewal
                </Button>
              ) : s.step === 'Plan' && !planPicked ? (
                <Button key="n" variant="secondary" onClick={nav.next}>
                  Choose a plan
                </Button>
              ) : (
                s.next ?? ''
              ),
            ])}
          />
        </ProCard>
        {approved ? (
          yourApp
        ) : (
          <ProCard title="When you are approved">
            <p className="hc-medium">The app unlocks Today, Requests, Jobs, Earnings and Account.</p>
            <p className="hc-small hc-muted">
              If the background check is still pending, you go live as quote-only and see a banner on Today and on quotes.
            </p>
          </ProCard>
        )}
        <Banner tone="success" title="You are in the first 500">
          Pro is free for 3 months from go-live. You can switch to Free anytime.
        </Banner>
        <ProCard title="Optional now">
          {/* Review change: opens V22 Portfolio and credentials */}
          <Link className="hc-pro-row-link" to={`${screenPath('V22', 'pro')}${nav.keep}`}>
            <ListRow title="Portfolio and bio" description="Photos and certifications" />
          </Link>
          {/* Review change: opens V40 Vendor calendar connect */}
          <Link className="hc-pro-row-link" to={`${screenPath('V40', 'pro')}${nav.keep}`}>
            <ListRow title="Connect a calendar" description="Google, Microsoft or Apple" />
          </Link>
        </ProCard>
      </ProStack>
    </ProWebPage>
  );
}
