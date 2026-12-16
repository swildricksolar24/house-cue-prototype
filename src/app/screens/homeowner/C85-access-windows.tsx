import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { SettingRow } from '../../../components/SettingRow/SettingRow';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { useCompanyName } from '../../prototype/portfolio';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { AddAccessTimeDialog } from './_add-access-time';
import { useTenantBack } from './_tenant-back';
import { personaTenant, savePersonaTenant } from './_tenant-jobs';
import { Card } from '../../../components/Card/Card';
import { OnboardingStepper, TENANT_STEPS, WebCard } from './_onboarding';
import './_onboarding.css';
import './C85-access-windows.css';

const WINDOWS = ['Weekdays 7–9 AM', 'Weekdays after 5 PM', 'Sat 9 AM–1 PM'];

const ENTRY_ALLOWED = 'Allowed · lockbox';
const ENTRY_ASK = 'Ask me first';

/**
 * C85 Access windows and entry notice — Figma mobile 272:34311, web 272:35329 (J1 Tenant step 5).
 * Review change: opens with what the tenant you're playing has set (a tenant who just joined has nothing set), Save
 * access stores it (their Home, Account and the landlord's unit page show it), and Back, Skip, Save and the Home
 * breadcrumb return to the page you came from (usually Home), not the previous or next journey step.
 */
export default function AccessWindows(_: ScreenProps) {
  const { device } = usePrototype();
  const back = useTenantBack();
  // Review change: opened from Account (Settings, ?from=settings) it sits under Account
  const [params] = useSearchParams();
  const fromSettings = params.get('from') === 'settings';
  // Review change: after the tenant agreements (C41) it's the tenant's onboarding step 3 of 3; Save and Skip go to Home
  const onboarding = params.get('from') === 'onboarding';
  const flow = useFlow();
  const toHome = () => flow.go('C84');
  const { persona } = useTenantInvite();
  const me = personaTenant(persona);
  const isSample = persona.tenantId === 'clara';
  const [windows, setWindows] = useState(() => {
    const extra = me?.windows && me.windows !== 'Not set yet' ? me.windows.split(', ').filter((w) => !WINDOWS.includes(w)) : [];
    return [...WINDOWS, ...extra];
  });
  const [selected, setSelected] = useState<string[]>(() =>
    me?.windows && me.windows !== 'Not set yet' ? me.windows.split(', ') : [],
  );
  const [entryWhenOut, setEntryWhenOut] = useState(() => (me?.entry ?? (isSample ? ENTRY_ALLOWED : ENTRY_ASK)) === ENTRY_ALLOWED);
  // Review change: a note for every pro booked for a job at the home (shown with their visit details and on each job page)
  const [proNote, setProNote] = useState(me?.proNote ?? '');
  const company = useCompanyName();
  const save = () => {
    savePersonaTenant(persona, {
      windows: selected.length ? windows.filter((w) => selected.includes(w)).join(', ') : 'Not set yet',
      entry: entryWhenOut ? ENTRY_ALLOWED : ENTRY_ASK,
      proNote: proNote.trim() || undefined,
    });
    if (onboarding) toHome();
    else back();
  };
  // Review change: the new tenant (prototype/newUser.ts) hasn't described how to get in yet
  const [entryDetails, setEntryDetails] = useState(persona.tenantId === 'new-tenant' ? '' : 'Lockbox on side gate · code 4 digits');

  const toggle = (w: string) => setSelected((s) => (s.includes(w) ? s.filter((x) => x !== w) : [...s, w]));
  // Review change: "+ Add a time" opens a dialog asking which days and times (it was a fixed "Sun 10 AM–2 PM")
  const [adding, setAdding] = useState(false);
  const addWindow = (w: string) => {
    setWindows((all) => (all.includes(w) ? all : [...all, w]));
    setSelected((s) => (s.includes(w) ? s : [...s, w]));
    setAdding(false);
  };
  const addDialog = adding && <AddAccessTimeDialog onAdd={addWindow} onCancel={() => setAdding(false)} />;

  // Review change: no proposed-visit card (visits are on each job's page)

  const chips = () => (
    <div className="hc-c85-chips" role="group" aria-label="Usual times you’re home">
      {windows.map((w) => {
        const on = selected.includes(w);
        return (
          <button key={w} type="button" className="hc-c85-chip" aria-pressed={on} onClick={() => toggle(w)}>
            <StatusPill label={w} tone={on ? 'info' : 'neutral'} />
          </button>
        );
      })}
      <button type="button" className="hc-c85-chip" onClick={() => setAdding(true)}>
        <StatusPill label="+ Add a time" tone="neutral" />
      </button>
    </div>
  );

  // Review change: a note that goes to every pro approved for a job at the home (phone and web)
  const proNoteCard = (
    <Card>
      <h2 className="hc-large-bold">Note for pros</h2>
      <p className="hc-small hc-muted">
        Shared with every pro {company} books for a project at your home, with the visit details. Don’t include door codes
        here: put those in Entry details.
      </p>
      <Input
        type="multiline"
        rows={3}
        label="Your note"
        placeholder="e.g. Dog in the backyard, please knock first. Park on the street, not the driveway."
        value={proNote}
        onValueChange={setProNote}
      />
    </Card>
  );
  if (device === 'mobile') {
    return (
      <MobileShell
        role="tenant"
        className={onboarding ? 'hc-onb-mobile' : undefined}
        header={
          onboarding
            ? { title: 'Access & entry', onBack: () => flow.go('C41') }
            : { title: 'Access & entry', onBack: back }
        }
        bottom={
          <BottomActions
            primaryLabel={onboarding ? 'Save and continue' : 'Save access'}
            onPrimary={save}
            secondaryLabel="Skip for now"
            onSecondary={onboarding ? toHome : back}
          />
        }
      >
        {/* Review change: the tenant's labelled stepper (was the app bar's "3 of 3" and progress) */}
        {onboarding && <OnboardingStepper step={3} steps={TENANT_STEPS} />}
        <h2 className="hc-c85-label">Usual times you’re home</h2>
        {chips()}
        <SettingRow
          title="Allow entry when I’m out"
          description="Code shared with the pro on the visit day only"
          checked={entryWhenOut}
          onCheckedChange={setEntryWhenOut}
        />
        {proNoteCard}
        {addDialog}
      </MobileShell>
    );
  }

  if (onboarding)
    return (
      <WebShell layout="onboarding" className="hc-onb-web">
        <WebCard>
          <OnboardingStepper step={3} steps={TENANT_STEPS} />
          <h1 className="hc-h2">When can pros visit?</h1>
          <p className="hc-medium hc-muted">
            Pros visit during these times. Entry needs 2 days’ notice in Arizona unless you waive it or it is an emergency.
            You can change this any time from your Home.
          </p>
          <h2 className="hc-large-bold">Usual times you’re home</h2>
          {chips()}
          <SettingRow
            title="Allow entry when I’m out"
            description="Lockbox or code, shared with the pro on the visit day only"
            checked={entryWhenOut}
            onCheckedChange={setEntryWhenOut}
          />
          {entryWhenOut && <Input label="Entry details (encrypted)" value={entryDetails} onValueChange={setEntryDetails} />}
          <div className="hc-onb-actions">
            <Button fullWidth onClick={save}>
              Save and continue
            </Button>
            <Button variant="secondary" fullWidth onClick={toHome}>
              Skip for now
            </Button>
          </div>
        </WebCard>
        {addDialog}
      </WebShell>
    );

  return (
    <WebShell role="tenant" nav="home">
      <div className="hc-web">
        <header className="hc-c85-web__head">
          <div className="hc-c85-web__title">
            {/* Review change: Home / Access & entry ("Your home" went back a journey step, to Report an issue) */}
            <ConsoleBreadcrumb
              parent={fromSettings ? 'Account' : 'Dashboard'}
              parentTo={screenPath(fromSettings ? 'C34' : 'C84')}
              current="Access & entry"
            />
            {/* Review change: "time", not "windows" (could be read as the home's windows) */}
            <h1 className="hc-h2">Access time and entry notice</h1>
            <p className="hc-medium hc-muted">
              Pros visit during these times. Entry needs 2 days’ notice in Arizona unless you waive it or it is an emergency.
            </p>
          </div>
        </header>
        <div className="hc-web__cols">
          <div className="hc-c85-web__main">
            <Card>
              <h2 className="hc-large-bold">Usual times you’re home</h2>
              {chips()}
            </Card>
            <Card>
              <h2 className="hc-large-bold">Entry permission</h2>
              <SettingRow
                title="Allow entry when I’m out"
                description="Lockbox or code, shared with the pro on the visit day only"
                checked={entryWhenOut}
                onCheckedChange={setEntryWhenOut}
              />
              {entryWhenOut && <Input label="Entry details (encrypted)" value={entryDetails} onValueChange={setEntryDetails} />}
            </Card>
            {proNoteCard}
          </div>
          {/* Review change: no Notices received card */}
        </div>
        {/* Review change: Cancel and Save access at the bottom of the page, at the right (were at the top right) */}
        <div className="hc-c85-web__actions">
          {/* Review change: Cancel next to Save access (leaves without saving, back to where you came from) */}
          <Button variant="secondary" onClick={back}>
            Cancel
          </Button>
          <Button onClick={save}>Save access</Button>
        </div>
        {addDialog}
      </div>
    </WebShell>
  );
}
