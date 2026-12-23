import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { SettingRow } from '../../../components/SettingRow/SettingRow';
import { Explainer, ExplainedTitle } from '../../shells/Explainer';
import { demoAccount, homeowner, landlord, landlordDemoAccount } from '../../data/sample';
import { useCurrentHome } from '../../prototype/HomeContext';
import { NEW_PEOPLE, newHomeowner, saveNewOwnerProfile, splitName, useNewUser, type OwnerProfile, type ThemePref } from '../../prototype/newUser';
import { useFlow } from '../../prototype/flow';
import { getActiveUser } from '../../prototype/journeys';
import { firstName, rentalLabel, useTenantInvite } from '../../prototype/tenantInvite';
import { personaTenant } from './_tenant-jobs';
import { useManagers } from './_managers';
import { setCompanyName, useCompanyName } from '../../prototype/portfolio';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { AccountSwitcherCard, useMyAccounts } from '../../shells/AccountSwitcher';
import { HelpRow } from '../../shells/HelpMenu';
import { setSignedInAs } from '../../prototype/accounts';
import { SIDE_NAV_MODES, setSideNavMode, useSideNavMode, type SideNavMode } from '../../prototype/sideNavMode';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { UsualTimesRow } from './_home-times';
import { QuoteChoiceRows } from './_quote-choices';
import { setCalendarLink, useCalendarLink } from '../../prototype/availability';
import { EditableRow, isEmail, isPhone, showPhone } from './_editable-row';
import { EXPIRY_OPTIONS, setExpiryDays, useExpiryDays } from './_task-suggestions';
import { defaultSignIn, signInSummary, SignInDialog } from './_sign-in-dialog';
import { Card } from '../../../components/Card/Card';
import { ActivityLog } from './_activity-log';
import { PageTabs } from './_page-tabs';
import { settingsSections } from '../../shells/sectionMenus';
import { useSearchParams } from 'react-router-dom';
import './C79-portfolio-dashboard.css';
import './C34-settings.css';

const themeLabels: Record<ThemePref, string> = { device: 'Match my device', light: 'Light', dark: 'Dark' };

/**
 * C34 Settings, privacy, data export (Account tab) — Figma mobile 218:21899, web 218:22717 (J1 Settings & account step 1).
 * Review change: also the landlord's Account page (/landlord/settings-and-account/1): Biff's profile and sign-in, the
 * landlord nav, a Portfolio billing card that opens C89, and without the homeowner-only rows (valuables, smart home,
 * deactivate this home).
 */
export default function Settings(props: ScreenProps) {
  // A fresh page (profile, toggles) for each account, so the landlord's details never carry over to the homeowner's
  // Review change: and for a new user (prototype/newUser.ts), whose own details show
  const newUser = useNewUser();
  return <SettingsPage key={`${getActiveUser()}-${newUser ?? 'current'}`} {...props} />;
}

function SettingsPage(_: ScreenProps) {
  const { device, setTheme } = usePrototype();
  const flow = useFlow();
  const isLandlord = getActiveUser() === 'landlord';
  const calendarLink = useCalendarLink();
  // Review change: the landlord's business name, saved for the visit and shown everywhere the business is named
  const company = useCompanyName();
  // Review change: the tenant's Account (tenant journey): the tenant who accepted the landlord's invite, their rental and
  // access, no billing, agent outreach or home data rows (B2 C34 in tenant mode)
  const isTenant = getActiveUser() === 'tenant';
  const { persona } = useTenantInvite();
  const tenantMe = { firstName: firstName(persona.name), email: persona.email, phone: personaTenant(persona)?.phone ?? '' };
  // Review change: a new homeowner, landlord or tenant sees their own name, email and phone (prototype/newUser.ts)
  const newUser = useNewUser();
  const me =
    isLandlord && newUser === 'landlord'
      ? NEW_PEOPLE.landlord
      : isLandlord
        ? { ...landlord, phone: landlordDemoAccount.phone }
        : isTenant
          ? { ...tenantMe, phone: tenantMe.phone || (newUser === 'tenant' ? NEW_PEOPLE.tenant.phone : '') }
          : newUser === 'homeowner'
            ? newHomeowner()
            : { ...homeowner, phone: demoAccount.phone };
  const { home } = useCurrentHome();
  const role = isLandlord ? 'landlord' : isTenant ? 'tenant' : 'homeowner';
  // Review change: the homeowner's web Account and Settings are one menu item again (Account), one page in two groups:
  // You (the same in every account you switch to: profile, sign-in, connected accounts, appearance, privacy, your data)
  // and This account (changes when you switch: billing), then the Activity Log tab. An old Settings link
  // (?view=settings) opens the same page.
  const isOwner = role === 'homeowner';
  const [params] = useSearchParams();
  const openAccount = useMyAccounts().current;
  // Billing opened from the homeowner's Account says Back to account
  const billingFrom = isOwner ? '?from=account' : '?from=settings';
  const [pros, setPros] = useState(true);
  const tenantPrivacy = (
    <>
      <SettingRow title="Let pros contact me to arrange access" description="Needed for visits. Your landlord’s consent covers everything else." checked={pros} onCheckedChange={setPros} />
      <SettingRow title="Share anonymized home data" description="Optional. Never your name, email or address." checked={false} onCheckedChange={() => undefined} />
    </>
  );
  const rentalRows = (
    <>
      <DetailRow label="Rental" value={`${rentalLabel(persona)}, ${persona.city}`} />
      <DetailRow label="Landlord" value={company} />
      <DetailRow label="Access times" value={personaTenant(persona)?.windows ?? 'Not set yet'} actionLabel="Edit" onAction={() => flow.go('C85', '?from=settings')} />
      <DetailRow label="Entry notices" value="Text and email, 24 h before a visit" />
    </>
  );
  // Editable profile (prototype state only). Review change: the new homeowner's is what they gave on sign-up and Your
  // profile (C94): their full name, email, phone, language and theme, and changes here are saved back
  const ownerNew = newUser === 'homeowner' && !isLandlord && !isTenant;
  const profile = ownerNew ? newHomeowner() : null;
  const keep = (changes: Partial<OwnerProfile>) => ownerNew && saveNewOwnerProfile(changes);
  const [name, setNameState] = useState(profile ? `${profile.firstName} ${profile.lastName}`.trim() : me.firstName);
  const setName = (v: string) => {
    setNameState(v);
    keep(splitName(v));
  };
  // Review change: Manage on the Sign-in card opens the Sign-in & security dialog; its changes update the card
  // A tenant who just joined has one sign-in (the email code, this browser); so does a new user (prototype/newUser.ts)
  const [signIn, setSignIn] = useState(() => {
    const d = defaultSignIn(isLandlord);
    return isTenant || newUser ? { ...d, apple: false, sessions: d.sessions.slice(0, 1) } : d;
  });
  const [managingSignIn, setManagingSignIn] = useState(false);
  const [email, setEmailState] = useState(me.email);
  const [phone, setPhoneState] = useState(me.phone);
  const [language, setLanguageState] = useState(profile?.language ?? 'English');
  const setEmail = (v: string) => (setEmailState(v), keep({ email: v }));
  const setPhone = (v: string) => (setPhoneState(v), keep({ phone: v }));
  const setLanguage = (v: string) => (setLanguageState(v), keep({ language: v }));
  const [valuables, setValuables] = useState('Owners only');
  const [themePref, setThemePref] = useState<ThemePref>(profile?.theme ?? 'device');
  // Review change: the side menu's mode, for Settings → Appearance (web)
  const sideNavMode = useSideNavMode();
  // Theme actually switches the prototype; "Match my device" follows the OS setting
  const applyTheme = (pref: ThemePref) => {
    setThemePref(pref);
    keep({ theme: pref });
    if (pref === 'device') setTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    else setTheme(pref);
  };
  const [outreach, setOutreach] = useState(true);
  const [shareData, setShareData] = useState(false);
  const [recordCalls, setRecordCalls] = useState(false);

  const privacyRows = (
    <>
      <SettingRow
        title="Let my agent call, text and email pros"
        description="Needed to request quotes. Turning it off stops all outreach."
        checked={outreach}
        onCheckedChange={setOutreach}
      />
      <SettingRow
        title="Share anonymized home data"
        description="Optional. Never your name, email or address."
        checked={shareData}
        onCheckedChange={setShareData}
      />
      <SettingRow
        title="Record agent calls"
        description="Keep call recordings in your activity log"
        checked={recordCalls}
        onCheckedChange={setRecordCalls}
      />
    </>
  );

  // Review change: how long the agent's suggestions stay (the Suggestions button and boxes on a property), 10 days by default
  const expiry = useExpiryDays();
  const expiryRow = (
    <EditableRow
      kind="select"
      label="Suggestions expire after"
      display={EXPIRY_OPTIONS.find((o) => o.value === expiry)?.label ?? ''}
      value={expiry}
      options={EXPIRY_OPTIONS}
      onSave={setExpiryDays}
    />
  );
  const expiryNote = <p className="hc-small hc-muted">Counted from the day the agent makes a suggestion. Expired ones can be brought back from Suggestions.</p>;

  // The export arrives as a notification ("Your data export is ready", C33)
  const exportRow = (
    <DetailRow label="Export my data" value="ZIP with PDF and CSV files" actionLabel="Export" onAction={() => flow.go('C33', '?from=settings')} />
  );
  const deactivateHomeRow = (
    <DetailRow label="Deactivate this home" value={home.address} actionLabel="Deactivate" onAction={() => flow.go('C76', '?from=settings')} />
  );
  // Review change: the landlord's billing lives on its own page (C89); Settings shows a summary and opens it
  // Review change: the homeowner gets the same Billing card; Edit opens their combined Billing page (C29)
  // Review change: a new homeowner or landlord has no plan or payment method yet
  const billingRow = newUser === 'homeowner' || newUser === 'landlord' ? (
    <DetailRow
      label={isLandlord ? `${company} · Portfolio plan` : 'Free plan'}
      value="No payment method yet"
      actionLabel="Edit"
      onAction={() => flow.go(isLandlord ? 'C89' : 'C29', isLandlord ? '?from=settings' : billingFrom)}
    />
  ) : isLandlord ? (
    <DetailRow
      label={`${company} · Portfolio plan`}
      value="$27.99 / mo · next charge Dec 1 · Visa ending 4242"
      actionLabel="Edit"
      // Review change: Edit opens the Billing page (C89) with Back to settings; the Billing dialog is removed
      onAction={() => flow.go('C89', '?from=settings')}
    />
  ) : (
    <DetailRow
      label="Member · 1 of 3 homes"
      value="$49 / yr · next charge Mar 15, 2027 · Visa ending 4242"
      actionLabel="Edit"
      onAction={() => flow.go('C29', billingFrom)}
    />
  );
  // Review change: the landlord's property managers (C88), opened from Account with Back to settings
  // Review change: the summary counts the landlord's managers (was fixed text, "2 managers · 1 invite pending")
  const managers = useManagers();
  const pending = managers.filter((m) => m.status === 'Invite pending').length;
  const managersSummary =
    managers.length === 0
      ? 'Just you · invite a manager'
      : `${managers.length} ${managers.length === 1 ? 'manager' : 'managers'}${pending > 0 ? ` · ${pending} invite pending` : ''}`;
  const managersRow = isLandlord ? (
    <DetailRow label="Property managers" value={managersSummary} actionLabel="Manage" onAction={() => flow.go('C88')} />
  ) : null;
  const deleteLink = (
    <button type="button" className="hc-c34-delete hc-focus-ring" onClick={flow.goNext}>
      Delete account
    </button>
  );
  // Review change: Log out at the bottom of the Account stack; returns to the landing page (C39)
  const logOut = (
    <Button
      variant="secondary"
      fullWidth
      onClick={() => {
        setSignedInAs(null);
        flow.go('C39');
      }}
    >
      Log out
    </Button>
  );

  // Review change: the Account page has two tabs, Settings (everything that was here) and Activity Log (the last 30
  // days of activity, older on request: _activity-log.tsx), for the homeowner, the landlord and the tenant
  const withTabs = (settings: ReactNode, firstLabel = 'Settings') => (
    <PageTabs
      menu
      label="Account"
      tabs={[
        { id: 'settings', label: firstLabel, content: settings },
        { id: 'activity', label: 'Activity Log', content: <ActivityLog role={role} fresh={newUser === role} landlord={company} /> },
      ]}
    />
  );

  // Review change: the profile rows, shared by the web Profile card and the phone's Profile section (the phone had none)
  const profileRows = (
    <>
      {/* Review change: every Edit opens an inline editor (prototype only; nothing is sent) */}
      <EditableRow kind="text" label="Name" display={name} value={name} onSave={setName} />
      {/* Review change: landlord only, the business name (shown on Portfolio, billing, tenants' screens, invites) */}
      {isLandlord && <EditableRow kind="text" label="Business name" display={company} value={company} onSave={setCompanyName} />}
      <EditableRow kind="email" label="Email" display={email} value={email} validate={isEmail} onSave={setEmail} />
      <EditableRow kind="phone" label="Phone" display={phone ? showPhone(phone) : 'Not added'} value={phone} validate={isPhone} onSave={setPhone} />
      <EditableRow
        kind="select"
        label="Language"
        display={language}
        value={language}
        options={[
          { value: 'English', label: 'English' },
          { value: 'Español', label: 'Español' },
        ]}
        onSave={setLanguage}
      />
      <EditableRow
        kind="select"
        label="Theme"
        display={themeLabels[themePref]}
        value={themePref}
        options={Object.entries(themeLabels).map(([v, l]) => ({ value: v, label: l }))}
        onSave={(v) => applyTheme(v as ThemePref)}
      />
    </>
  );

  // Review change: Availability: when you're home and your calendar. Every new quote starts with these (prototype/availability.ts)
  const calendarRow = (
    <DetailRow
      label="Calendar"
      value={calendarLink ? `${calendarLink.calendar} · ${calendarLink.account}` : 'Not connected'}
      actionLabel={calendarLink ? 'Disconnect' : 'Connect'}
      onAction={() => (calendarLink ? setCalendarLink(null) : flow.go('C43', `?from=settings${isOwner ? '&section=availability' : ''}`))}
    />
  );
  const availabilityRows = (
    <>
      <UsualTimesRow />
      {calendarRow}
      <p className="hc-small hc-muted">Every new quote starts with these times. A change you make on one quote stays on that quote.</p>
    </>
  );
  // Review change: Quotes: your usual quote choices, which every new quote starts with (prototype/quoteDefaults.ts)
  const quoteRows = (
    <>
      <QuoteChoiceRows />
      <p className="hc-small hc-muted">Every new quote starts with these choices. A change you make on one quote stays on that quote.</p>
    </>
  );

  if (device === 'mobile') {
    const mobileSettings = (
      <>
        {/* Review change: Profile on the phone too (was web only), first, as on web */}
        <h2 className="hc-large-bold">Profile</h2>
        {profileRows}
        <h2 className="hc-large-bold">{isTenant ? 'Your rental' : 'Billing'}</h2>
        {isTenant ? rentalRows : billingRow}
        {managersRow}
        <h2 className="hc-large-bold">Privacy</h2>
        {isTenant ? tenantPrivacy : privacyRows}
        {isOwner && (
          <>
            <h2 className="hc-large-bold">Quotes</h2>
            {quoteRows}
            <h2 className="hc-large-bold">Availability</h2>
            {availabilityRows}
            <h2 className="hc-large-bold">Suggestions</h2>
            {expiryRow}
            {expiryNote}
          </>
        )}
        <h2 className="hc-large-bold">{isTenant ? 'Your account' : 'Your data'}</h2>
        {/* Review change: no Export my data for tenants */}
        {!isTenant && exportRow}
        {!isLandlord && !isTenant && deactivateHomeRow}
        {deleteLink}
        {logOut}
      </>
    );
    return (
      <MobileShell
        header={{ title: 'Account', showBack: false }}
        tab="account"
        role={role}
        className="hc-c34"
      >
        {/* Review change: the account switcher at the top of the Account tab (not for tenants) */}
        {role !== 'tenant' && <AccountSwitcherCard />}
        {/* Review change: Help (tours, guides, articles, support) as a sheet; the phone had no way to it */}
        <HelpRow />
        <Explainer k="settings" />
        {withTabs(<div className="hc-c34-mobile-stack">{mobileSettings}</div>)}
      </MobileShell>
    );
  }

  // Review change: the web cards as pieces, so the tenant's single column can list them in its own order
  const profileCard = (
    <Card padding="large" gap={1}>
      <h2 className="hc-large-bold">Profile</h2>
      {profileRows}
    </Card>
  );
  const signInCard = (
    <Card padding="large" gap={1}>
      <h2 className="hc-large-bold">Sign-in</h2>
      <DetailRow label="Sign-in methods" value={signInSummary(signIn)} actionLabel="Manage" onAction={() => setManagingSignIn(true)} />
      <p className="hc-small hc-muted">HouseCue doesn’t use passwords.</p>
    </Card>
  );
  const rentalCard = (
    <Card padding="large" gap={1}>
      <h2 className="hc-large-bold">Your rental</h2>
      {rentalRows}
      <p className="hc-small hc-muted">Your landlord pays for repairs. You never pay in HouseCue.</p>
    </Card>
  );
  const billingCard = (
    <Card padding="large" gap={1}>
      <h2 className="hc-large-bold">Billing</h2>
      {billingRow}
      {managersRow}
      <p className="hc-small hc-muted">
        {isLandlord ? 'Plan, doors, invoices and payment method.' : 'Plan per home, payment methods, history and credits.'} Billing is managed on the web.
      </p>
    </Card>
  );
  const privacyCard = (
    <Card padding="large" gap={1}>
      <h2 className="hc-large-bold">Privacy</h2>
      {isTenant ? tenantPrivacy : privacyRows}
      {!isLandlord && !isTenant && (
        <EditableRow
          kind="select"
          label="Who can see valuables"
          display={valuables}
          value={valuables}
          options={['Owners only', 'Owners and household', 'Everyone with access to the home'].map((v) => ({ value: v, label: v }))}
          onSave={setValuables}
        />
      )}
    </Card>
  );
  const accountCard = (
    <Card padding="large" gap={1}>
      <h2 className="hc-large-bold">{isTenant ? 'Your account' : 'Your data'}</h2>
      {/* Review change: no Export my data for tenants */}
      {!isTenant && exportRow}
      <DetailRow
        label="Deactivate account"
        value="You can reactivate any time"
        actionLabel="Deactivate"
        onAction={() => flow.go('C76', '?from=settings')}
      />
      {deleteLink}
      <p className="hc-small hc-muted">
        Deleting erases your personal data. Project, payment and dispute records are kept for legal, fraud and tax reasons.
      </p>
    </Card>
  );

  const connectedCard = (
    <Card padding="large" gap={1}>
      <h2 className="hc-large-bold">Connected accounts</h2>
      {/* Review change: a new user has nothing connected yet */}
      <DetailRow label="Email import" value={newUser ? 'Not connected' : 'Gmail · syncing'} actionLabel={newUser ? 'Connect' : 'Disconnect'} onAction={() => flow.go('C44', '?from=settings')} />
      {calendarRow}
      {!isLandlord && (
        <DetailRow label="Smart home" value={newUser ? 'Not connected' : 'Google Home'} actionLabel={newUser ? 'Connect' : 'Disconnect'} onAction={() => flow.go('C46', '?from=settings')} />
      )}
    </Card>
  );

  const dialogs = managingSignIn && (
    <SignInDialog
      landlord={isLandlord}
      email={email}
      phone={showPhone(phone)}
      state={signIn}
      onSave={(next) => {
        setSignIn(next);
        setManagingSignIn(false);
      }}
      onCancel={() => setManagingSignIn(false)}
    />
  );

  // Review change: Appearance on the web Settings page: how the side menu shows (prototype/sideNavMode.ts; the menu's
  // panel button and the [ key switch it too)
  const sideNavLabel = SIDE_NAV_MODES.find((m) => m.value === sideNavMode)?.label ?? '';
  const appearanceCard = (
    <Card padding="large" gap={1}>
      <h2 className="hc-large-bold">Appearance</h2>
      <EditableRow
        kind="select"
        label="Side menu"
        display={sideNavLabel}
        value={sideNavMode}
        options={SIDE_NAV_MODES}
        onSave={(v) => setSideNavMode(v as SideNavMode)}
      />
      <p className="hc-small hc-muted">Expand on hover shows icons only and opens the menu while your pointer is on it. Press [ to open or collapse the menu.</p>
    </Card>
  );

  // Review change: beside the Settings menu (shells/sectionMenus.tsx) the page shows one section at a time (?section=,
  // Profile first); the others are hidden only while the menu shows (wider than a phone: shells.css, C34-settings.css)
  const shownSection = params.get('section') ?? 'profile';
  const sec = (id: string, node: ReactNode) => (
    <div className={id === shownSection ? 'hc-c34-sec' : 'hc-c34-sec hc-c34-sec--off'} data-section={id}>
      {node}
    </div>
  );

  // Review change: the homeowner's web Account, in two groups: You, then This account (billing), then Log out
  const ownerAccount = (
    <>
      <section className="hc-c34-group" aria-labelledby="hc-c34-you">
        <div className="hc-c34-group__head">
          <h2 id="hc-c34-you" className="hc-h3">You</h2>
          <p className="hc-small hc-muted">The same in every account you switch to.</p>
        </div>
        <div className="hc-web__cols">
          <div className="hc-c34-web__col hc-web__col">
            {sec('profile', profileCard)}
            {sec('sign-in', signInCard)}
          </div>
          <div className="hc-c34-web__col hc-web__col">
            {sec('connected', connectedCard)}
            {sec('appearance', appearanceCard)}
          </div>
          <div className="hc-c34-web__col hc-web__col">
            {sec('privacy', privacyCard)}
            {sec('data', accountCard)}
          </div>
        </div>
      </section>
      <section className="hc-c34-group" aria-labelledby="hc-c34-this">
        <div className="hc-c34-group__head">
          <h2 id="hc-c34-this" className="hc-h3">This account</h2>
          <p className="hc-small hc-muted">
            {openAccount ? `${openAccount.name} · ${openAccount.detail}. ` : ''}Changes when you switch accounts; Activity Log shows this account’s activity.
          </p>
        </div>
        <div className="hc-web__cols">
          <div className="hc-c34-web__col hc-web__col">{sec('billing', billingCard)}</div>
          <div className="hc-c34-web__col hc-web__col">
            {sec(
              'quotes',
              <Card padding="large" gap={1}>
                <h2 className="hc-large-bold">Quotes</h2>
                {quoteRows}
              </Card>,
            )}
            {sec(
              'availability',
              <Card padding="large" gap={1}>
                <h2 className="hc-large-bold">Availability</h2>
                {availabilityRows}
              </Card>,
            )}
            {sec(
              'home',
              <Card padding="large" gap={1}>
                <h2 className="hc-large-bold">Your home</h2>
                {deactivateHomeRow}
              </Card>,
            )}
          </div>
          <div className="hc-c34-web__col hc-web__col">
            {sec(
              'suggestions',
              <Card padding="large" gap={1}>
                <h2 className="hc-large-bold">Suggestions</h2>
                {expiryRow}
                {expiryNote}
              </Card>,
            )}
          </div>
        </div>
      </section>
      {logOut}
    </>
  );

  const webSettings = isOwner ? ownerAccount : (
    <>
        {/* Review change (Figma 5. Tenant, T10): the tenant's Account is one column of cards */}
        {isTenant ? (
          // Review change: the tenant's Account in one column: Profile, Your rental, Privacy, Sign-in, Your account
          <div className="hc-web__cols hc-c34-web__cols--single">
            <div className="hc-c34-web__col hc-web__col">
              {sec('profile', profileCard)}
              {sec('rental', rentalCard)}
              {sec('privacy', privacyCard)}
              {sec('sign-in', signInCard)}
              {sec('data', accountCard)}
            </div>
          </div>
        ) : (
          <div className="hc-web__cols">
            <div className="hc-c34-web__col hc-web__col">
              {sec('profile', profileCard)}
              {sec('sign-in', signInCard)}
              {/* Review change: Connected accounts after Sign-in, above Billing and Privacy */}
              {sec('connected', connectedCard)}
              {/* Review change: both accounts have the Billing card (was landlord only) */}
              {sec('billing', billingCard)}
            </div>
            <div className="hc-c34-web__col hc-web__col">{sec('privacy', privacyCard)}</div>
            <div className="hc-c34-web__col hc-web__col">{sec('data', accountCard)}</div>
          </div>
        )}
        {logOut}
    </>
  );

  return (
    <WebShell role={role} nav="account" className="hc-c34 hc-section-tabs">
      <div className="hc-web">
        <ExplainedTitle k="settings">
          {/* Review change: beside the Settings menu the title is the section shown (C34-settings.css) */}
          <h1 className="hc-h2">
            <span className="hc-c34-title--all">Account</span>
            <span className="hc-c34-title--one">{params.get('tab') === 'activity' ? 'Activity Log' : (settingsSections(role).find((x) => x.id === shownSection)?.label ?? 'Account')}</span>
          </h1>
        </ExplainedTitle>
        {withTabs(webSettings)}
      </div>
      {dialogs}
    </WebShell>
  );
}
