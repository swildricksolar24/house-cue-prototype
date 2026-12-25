import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { CodeEntry } from '../../../components/CodeEntry/CodeEntry';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DatePicker } from '../../../components/DatePicker/DatePicker';
import { ListRow } from '../../../components/ListRow/ListRow';
import { Switch } from '../../../components/Switch/Switch';
import { AccountSwitcherCard } from '../../shells/AccountSwitcher';
import { HelpRow } from '../../shells/HelpMenu';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import {
  getProPlan,
  inProSetup,
  PRO_SETUP_STEPS,
  ProAppMobilePage,
  ProAppWebPage,
  ProCard,
  proSetupDone,
  ProSetupCard,
  useProFrom,
} from './_pro-signup';
import './V24-settings-and-vacation-mode.css';

/** "Today" for the date pickers: the prototype's Nov 18, 2026 */
const TODAY = new Date(2026, 10, 18);

/**
 * V24 Settings and vacation mode — Figma J2 mobile 217:13528, web 217:15323 (B7 masters 211:24545 / 211:24546).
 * P0, the Account tab's main page, as drawn (Account active in the side nav / tab bar): the nav's Account opens it.
 * Web: "Settings" with Vacation mode (From / Until, Keep receiving emergencies, Keep warranty callbacks, the booked-jobs
 * warning, the 90-day note), How HouseCue agents can reach you (Email, Text messages, AI voice calls) and Account
 * (Profile and business details → V22, Notifications → V23, Deactivate account, Delete account). Phone: the Vacation mode switch,
 * the dates and toggles, the warning, Deactivate / Delete.
 * Review changes: web gets the phone's Vacation mode switch (the note: "Vacation off / on"; turning it off hides the
 * dates); "(assumption)" dropped from the 90-day note; the warning links to Jobs (V11), where the booked jobs are; the
 * phone draws a back arrow on a tab's main page: none, as on the other tabs; Account also carries the rows V22 used to
 * (Account status → V38, Compliance center → V37, Go-live checklist → V07), and on the phone Profile and business
 * details, so V22 stays reachable. Delete account opens V56; V56's Deactivate instead comes back with Deactivate account open (?deactivate=1). Review change: Notifications shows "2 unread".
 * Deactivate (the note: explainer + email code, blocked while jobs, disputes, clawbacks or payouts are open): the Pro
 * Demo has open items, so it lists them (Jobs, Chargeback J-20931, the paused payment) with links; ?state=
 * deactivate-clear has none, so it explains what happens and asks for the emailed code, then shows "Account deactivated".
 * Review change: for a pro who just joined at V01, "Finish setting up" (top; also on Today, where they land) opens the go-live checklist (V07) with
 * the setup steps that were sign-up steps 2–9.
 * States: ?state=vacation-off, ?state=deactivate-clear.
 */
export default function SettingsAndVacationMode(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;
  // Review change: a new pro (still setting up) has no sample data: vacation off, nothing open to block deactivating,
  // no unread notifications, no plan, area, service plans, score or reviews yet
  const setup = inProSetup();
  const setupDone = proSetupDone();
  const clear = state === 'deactivate-clear' || setup;

  const [vacation, setVacation] = useState(state !== 'vacation-off' && !setup);
  const [start, setStart] = useState('2026-12-22');
  const [end, setEnd] = useState('2027-01-02');
  const [emergencies, setEmergencies] = useState(false);
  const [callbacks, setCallbacks] = useState(true);
  const [email, setEmail] = useState(true);
  const [texts, setTexts] = useState(true);
  const [voice, setVoice] = useState(false);
  // V56's "Deactivate instead" opens this page with Deactivate account open (?deactivate=1)
  const [params] = useSearchParams();
  const [deactivating, setDeactivating] = useState(params.get('deactivate') === '1');
  const [code, setCode] = useState('');
  const [deactivated, setDeactivated] = useState(false);

  const to = (code: string) => `${screenPath(code, 'pro')}${keep}`;

  /* ---------------- Vacation mode ---------------- */
  // Phone: a labelled row with the switch at the end, as drawn; web: the card title says Vacation mode, so a plain switch
  const vacationSwitch = !mobile ? (
    <Switch label="Pause new requests for set dates" checked={vacation} onCheckedChange={setVacation} />
  ) : (
    <div className="hc-v24-switch-row">
      <div>
        <p className="hc-medium">Vacation mode</p>
        <p className="hc-small hc-muted">Pause new requests for set dates</p>
      </div>
      <Switch aria-label="Vacation mode" checked={vacation} onCheckedChange={setVacation} />
    </div>
  );
  const vacationBody = vacation && (
    <>
      <div className="hc-v24-dates">
        <DatePicker label="From" required value={start} onValueChange={setStart} today={TODAY} />
        <DatePicker label="Until" required value={end} onValueChange={setEnd} today={TODAY} />
      </div>
      <Switch label={mobile ? 'Keep emergencies' : 'Keep receiving emergencies'} checked={emergencies} onCheckedChange={setEmergencies} />
      <Switch label="Keep warranty callbacks" checked={callbacks} onCheckedChange={setCallbacks} />
      {!clear && (
        <Banner tone="warning" title="2 booked jobs fall in your pause">
          {mobile ? 'Keep them or reschedule.' : 'Keep them or reschedule each one.'}{' '}
          <Link className="hc-v24-link hc-focus-ring" to={to('V11')}>
            See them in Jobs
          </Link>
        </Banner>
      )}
      {!mobile && <p className="hc-small hc-muted">Pauses longer than 90 days lower your stability score.</p>}
    </>
  );

  /* ---------------- Contact ---------------- */
  const contact = (
    <ProCard title="How HouseCue agents can reach you">
      <Switch label="Email" checked={email} onCheckedChange={setEmail} />
      <Switch label="Text messages" checked={texts} onCheckedChange={setTexts} />
      <Switch label="AI voice calls" checked={voice} onCheckedChange={setVoice} />
      <p className="hc-small hc-muted">Texts and AI calls only after you opt in.</p>
    </ProCard>
  );

  /* ---------------- Account rows ---------------- */
  const rowLink = (
    code: string,
    title: string,
    description: string,
    icon: Parameters<typeof ListRow>[0]['icon'],
    href = to(code),
  ) => (
    <Link className="hc-pro-row-link" to={href}>
      <ListRow icon={icon} title={title} description={description} />
    </Link>
  );
  const deactivateRow = (
    <button
      type="button"
      className="hc-pro-row-link hc-v24-row-button"
      aria-expanded={deactivating}
      disabled={deactivated}
      onClick={() => setDeactivating((d) => !d)}
    >
      <ListRow
        icon="visibility"
        title="Deactivate account"
        description={mobile ? 'Hide your profile and stop new leads' : 'Hide your profile, stop new leads; pending payouts still paid'}
      />
    </button>
  );

  const close = () => {
    setDeactivating(false);
    setCode('');
  };
  const deactivatePanel = deactivating && !deactivated && (
    <ProCard title="Deactivate account">
      {clear ? (
        <>
          <ul className="hc-v24-list hc-medium">
            <li>Your profile is hidden from homeowners and new requests stop.</li>
            <li>Pending payouts are still paid on the standard schedule.</li>
            <li>Sign in any time to reactivate.</li>
          </ul>
          <CodeEntry
            label="Enter the 6-digit code we emailed you" required
            value={code}
            onValueChange={setCode}
            helper={setup ? 'Sent to the email you joined with.' : 'Sent to the email on file for Copperwick Pipe Co.'}
          />
          <div className="hc-pro-buttons">
            <Button disabled={code.length < 6} onClick={() => setDeactivated(true)}>
              Deactivate account
            </Button>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
          </div>
        </>
      ) : (
        <>
          <Banner tone="warning" title="You can’t deactivate yet">
            Finish or close what’s still open first. Pending payouts are still paid after you deactivate.
          </Banner>
          <div>
            {rowLink('V11', '2 booked jobs', 'Thu, Nov 20 and Fri, Nov 21', 'calendar')}
            {rowLink('V50', 'Open chargeback · J-20931', 'Send evidence by Dec 2', 'error')}
            {rowLink('V16', '1 payment paused · $240', 'Proof photos in review', 'clock')}
          </div>
          <div className="hc-pro-buttons">
            <Button variant="secondary" onClick={close}>
              Close
            </Button>
          </div>
        </>
      )}
    </ProCard>
  );

  const deactivatedBanner = deactivated && (
    <Banner tone="success" title="Account deactivated">
      Your profile is hidden and new requests have stopped. Pending payouts are still paid. Sign in any time to reactivate.
    </Banner>
  );

  const profileRow = rowLink('V22', 'Profile and business details', 'Bio, photos, certifications and tags', 'account');
  const notificationsRow = (
    <Link className="hc-pro-row-link" to={`${screenPath('V23', 'pro')}?${from ? `from=${from}&` : ''}via=settings`}>
      <ListRow icon="notification" title="Notifications" description={setup ? 'Nothing new' : '2 unread'} />
    </Link>
  );
  // Review change: a pro who just joined (V01) finishes the sign-up here: "Finish setting up" on top opens the go-live
  // checklist, which lists the setup steps (they were sign-up steps 2–9)
  const doneCount = setupDone.length;
  const setupStatus = `${doneCount} of ${PRO_SETUP_STEPS.length} steps done`;
  const setupCard = <ProSetupCard />;
  const standing = (
    <>
      {rowLink('V38', 'Account status', setup ? 'Setting up · not live yet' : 'Active · in good standing', 'success')}
      {rowLink('V37', 'Compliance center', 'Licenses, insurance and background checks', 'shield')}
      {rowLink('V07', 'Go-live checklist', setup ? setupStatus : 'Approved · all steps done', 'tasks')}
    </>
  );
  // Review change: Business, Reviews and score, and Help rows added so every Account page has a way in
  const business = (
    <>
      {rowLink('V54', 'Subscription', setup && !setupDone.includes('V53') ? 'No plan yet · choose one in setup' : getProPlan() === 'pro' ? 'Pro · 2.5% fee' : 'Free · 5% fee', 'dollar-sign')}
      {rowLink('V42', 'Service plans', setup ? 'None yet · sell visits by the month or per visit' : 'Plumbing care plan · sell visits by the month or per visit', 'orders')}
      {rowLink('V41', 'Service metros', setup && !setupDone.includes('V04') ? 'Not set yet · add your area in setup' : 'Phoenix and Tucson', 'location')}
      {rowLink('V25', 'Crew', 'Office staff and technicians', 'users')}
    </>
  );
  const reputation = (
    <>
      {rowLink('V36', 'My score and tier', setup ? 'Your score starts with your first jobs' : 'How your score is built and what each tier unlocks', 'star')}
      {rowLink('V19', 'Reviews', setup ? 'No reviews yet' : 'What homeowners said and how you’re doing', 'review')}
      {rowLink('V62', 'My contributions', 'Recommendations and guide suggestions', 'data')}
    </>
  );
  // ?via=account: Help's breadcrumb reads Account / Help and support
  const helpRow = rowLink('V28', 'Help and support', 'Contact support or report a safety issue', 'help', `${screenPath('V28', 'pro')}?${[from ? `from=${from}` : '', 'via=account'].filter(Boolean).join('&')}`);

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage appTitle="Settings">
        <h1 className="hc-visually-hidden">Settings</h1>
        {/* Review change: the account switcher at the top of the Account tab */}
        <AccountSwitcherCard />
        {/* Review change: Help opens the Help menu as a sheet (was a Help card at the bottom, to V28; Help Center in the
            menu opens it) */}
        <HelpRow />
        {setupCard}
        {deactivatedBanner}
        {vacationSwitch}
        <hr className="hc-v24-rule" />
        {vacationBody}
        <div>
          {deactivateRow}
          {rowLink('V56', 'Delete account', 'Erase your personal data', 'delete')}
        </div>
        {deactivatePanel}
        <ProCard title="Account">
          {profileRow}
          {notificationsRow}
          {standing}
        </ProCard>
        <ProCard title="Business">{business}</ProCard>
        <ProCard title="Reviews and score">{reputation}</ProCard>
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      title="Settings"
      subtitle="Profile, contact preferences, vacation mode and account"
      breadcrumb={<ConsoleBreadcrumb parent="Account" current={null} />}
    >
      {deactivatedBanner}
      <div className="hc-web__cols">
        <div className="hc-web__col">
          {setupCard}
          <ProCard title="Vacation mode">
            {vacationSwitch}
            {vacationBody}
          </ProCard>
          <ProCard title="Business">{business}</ProCard>
          <ProCard title="Reviews and score">{reputation}</ProCard>
        </div>
        <div className="hc-web__col">
          {contact}
          <ProCard title="Account">
            {profileRow}
            {notificationsRow}
            {helpRow}
            {deactivateRow}
            {rowLink('V56', 'Delete account', 'Erase personal data; records we must keep are listed first', 'delete')}
          </ProCard>
          {deactivatePanel}
          <ProCard title="Standing">{standing}</ProCard>
        </div>
      </div>
    </ProAppWebPage>
  );
}
